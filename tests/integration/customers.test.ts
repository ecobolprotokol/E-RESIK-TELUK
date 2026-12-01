import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import { and, eq, inArray, like } from "drizzle-orm";
import { PATCH as updateManagedUser } from "../../src/app/api/users/route";
import { DELETE as deleteCategory } from "../../src/app/api/categories/route";
import { DELETE as deleteRegion } from "../../src/app/api/regions/route";
import { POST as importCustomersCsv } from "../../src/app/api/customers/import/route";
import {
  PATCH as patchCustomer,
  POST as postCustomer,
} from "../../src/app/api/customers/route";
import { closeDatabase, db } from "../../src/db";
import {
  auditLogs,
  authSession,
  customerCategories,
  customers,
  regions,
} from "../../src/db/schema";
import { auth } from "../../src/lib/auth";
import { getEnvironment } from "../../src/env";
import { customerImportHeaders } from "../../src/lib/customer-import-schemas";
import { customerDtoSchema } from "../../src/lib/customer-schemas";
import { listCustomers } from "../../src/server/services/customers";
import { createAuthTestUser } from "../support/create-auth-user";

const environment = getEnvironment();
const signInUrl = new URL(
  "/api/auth/sign-in/email",
  environment.BETTER_AUTH_URL,
);
const regionCodePrefix = `CT${randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`;
const regionIds = [randomUUID(), randomUUID()];
const categoryId = randomUUID();
const categoryName = `Customer Integration Category ${randomUUID()}`;
const nationalId = "3210123456789012";
let secretary: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let resident: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let importResident: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let secretaryCookie: string | undefined;

async function signIn(user: {
  email: string;
  password: string;
}): Promise<string> {
  const response = await auth.handler(
    new Request(signInUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: environment.BETTER_AUTH_URL,
      },
      body: JSON.stringify({
        email: user.email,
        password: user.password,
      }),
    }),
  );
  const setCookie = response.headers.get("set-cookie");

  expect(response.status).toBe(200);
  if (!setCookie) {
    throw new Error("Authentication response did not set a session cookie");
  }

  return setCookie.split(";")[0] ?? "";
}

function apiRequest(
  path: string,
  method: "POST" | "PATCH" | "DELETE",
  body: unknown,
  cookie?: string,
  origin = environment.APP_URL,
): Request {
  const headers = new Headers({
    "content-type": "application/json",
    origin,
  });
  if (cookie) {
    headers.set("cookie", cookie);
  }

  return new Request(new URL(path, environment.APP_URL), {
    method,
    headers,
    body: JSON.stringify(body),
  });
}

function customerImportRequest(
  action: "preview" | "import",
  csv: string,
  cookie?: string,
): Request {
  const formData = new FormData();
  formData.set("action", action);
  formData.set("file", new File([csv], "customers.csv", { type: "text/csv" }));
  const headers = new Headers({ origin: environment.APP_URL });
  if (cookie) {
    headers.set("cookie", cookie);
  }

  return new Request(new URL("/api/customers/import", environment.APP_URL), {
    method: "POST",
    headers,
    body: formData,
  });
}

function csvRow(values: string[]): string {
  return values.map((value) => `"${value.replaceAll('"', '""')}"`).join(",");
}

function customerInput(overrides: Record<string, unknown> = {}) {
  return {
    name: "Warga Uji",
    nationalId,
    phone: "081234567890",
    address: "Jalan Uji Nomor 12",
    regionId: regionIds[0],
    categoryId,
    serviceStartDate: "2026-01-15",
    status: "aktif",
    serviceStoppedOn: null,
    residentUserId: null,
    ...overrides,
  };
}

beforeAll(async () => {
  await db.insert(regions).values(
    regionIds.map((id, index) => ({
      id,
      code: `${regionCodePrefix}${index}`,
      name: `Customer Integration Region ${index}`,
      level: "rw" as const,
      parentId: null,
    })),
  );
  await db.insert(customerCategories).values({
    id: categoryId,
    name: categoryName,
  });
  secretary = await createAuthTestUser({ role: "sekretaris" });
  resident = await createAuthTestUser();
  importResident = await createAuthTestUser();
  secretaryCookie = await signIn(secretary);
});

afterAll(async () => {
  try {
    await db
      .delete(customers)
      .where(like(customers.code, `PLG-${regionCodePrefix}%`));
    if (resident) {
      await resident.cleanup();
    }
    if (importResident) {
      await importResident.cleanup();
    }
    if (secretary) {
      await db.delete(authSession).where(eq(authSession.userId, secretary.id));
    }
    await db
      .delete(customerCategories)
      .where(eq(customerCategories.id, categoryId));
    await db.delete(regions).where(inArray(regions.id, regionIds));
  } finally {
    await closeDatabase();
  }
});

it("denies anonymous, non-secretary, and cross-origin customer changes", async () => {
  if (!secretaryCookie || !resident) {
    throw new Error("Customer test accounts were not created");
  }

  const residentCookie = await signIn(resident);
  const body = customerInput();
  const anonymousCreate = await postCustomer(
    apiRequest("/api/customers", "POST", body),
  );
  const residentCreate = await postCustomer(
    apiRequest("/api/customers", "POST", body, residentCookie),
  );
  const residentUpdate = await patchCustomer(
    apiRequest(
      "/api/customers",
      "PATCH",
      { id: randomUUID(), ...body },
      residentCookie,
    ),
  );
  const crossOriginCreate = await postCustomer(
    apiRequest(
      "/api/customers",
      "POST",
      body,
      secretaryCookie,
      "https://untrusted.example",
    ),
  );

  expect(anonymousCreate.status).toBe(401);
  expect(residentCreate.status).toBe(403);
  expect(residentUpdate.status).toBe(403);
  expect(crossOriginCreate.status).toBe(403);

  const savedCustomers = await db
    .select({ id: customers.id })
    .from(customers)
    .where(eq(customers.name, "Warga Uji"));
  expect(savedCustomers).toHaveLength(0);
});

it("validates customer data, generates stable codes, searches records, and protects links", async () => {
  if (!secretaryCookie || !secretary || !resident) {
    throw new Error("Secretary test account was not created");
  }
  const secretaryId = secretary.id;
  const residentId = resident.id;
  const actor = {
    id: secretaryId,
    role: "sekretaris" as const,
    regionId: null,
  };

  const invalidNationalId = await postCustomer(
    apiRequest(
      "/api/customers",
      "POST",
      customerInput({ nationalId: "123456789012345" }),
      secretaryCookie,
    ),
  );
  const missingStopDate = await postCustomer(
    apiRequest(
      "/api/customers",
      "POST",
      customerInput({ status: "nonaktif" }),
      secretaryCookie,
    ),
  );
  expect(invalidNationalId.status).toBe(400);
  expect(missingStopDate.status).toBe(400);

  const createResponse = await postCustomer(
    apiRequest(
      "/api/customers",
      "POST",
      customerInput({ residentUserId: residentId }),
      secretaryCookie,
    ),
  );
  expect(createResponse.status).toBe(201);
  const customer = customerDtoSchema.parse(await createResponse.json());
  expect(customer.code).toMatch(
    new RegExp(`^PLG-${regionCodePrefix}0-[0-9]{6}$`),
  );
  expect(customer).toMatchObject({
    nationalId,
    residentUserId: resident?.id,
    residentName: resident?.name,
  });

  const duplicateLink = await postCustomer(
    apiRequest(
      "/api/customers",
      "POST",
      customerInput({
        name: "Second Customer",
        nationalId: null,
        residentUserId: residentId,
      }),
      secretaryCookie,
    ),
  );
  expect(duplicateLink.status).toBe(409);

  const linkedRoleChange = await updateManagedUser(
    apiRequest(
      "/api/users",
      "PATCH",
      { userId: residentId, role: "bendahara" },
      secretaryCookie,
    ),
  );
  expect(linkedRoleChange.status).toBe(409);

  const searchedByNationalId = await listCustomers(actor, nationalId.slice(-4));
  expect(searchedByNationalId.map((entry) => entry.id)).toEqual([customer.id]);

  const updateResponse = await patchCustomer(
    apiRequest(
      "/api/customers",
      "PATCH",
      {
        ...customerInput({
          regionId: regionIds[1],
          status: "pindah",
          serviceStoppedOn: "2026-02-01",
          residentUserId: residentId,
        }),
        id: customer.id,
      },
      secretaryCookie,
    ),
  );
  expect(updateResponse.status).toBe(200);
  const updatedCustomer = customerDtoSchema.parse(await updateResponse.json());
  expect(updatedCustomer).toMatchObject({
    code: customer.code,
    regionId: regionIds[1],
    status: "pindah",
    serviceStoppedOn: "2026-02-01",
  });

  const dateBeforeStart = await patchCustomer(
    apiRequest(
      "/api/customers",
      "PATCH",
      {
        ...customerInput({
          regionId: regionIds[1],
          status: "nonaktif",
          serviceStoppedOn: "2026-01-14",
          residentUserId: residentId,
        }),
        id: customer.id,
      },
      secretaryCookie,
    ),
  );
  expect(dateBeforeStart.status).toBe(400);

  const regionDelete = await deleteRegion(
    apiRequest("/api/regions", "DELETE", { id: regionIds[1] }, secretaryCookie),
  );
  const categoryDelete = await deleteCategory(
    apiRequest(
      "/api/categories",
      "DELETE",
      { id: categoryId },
      secretaryCookie,
    ),
  );
  expect(regionDelete.status).toBe(409);
  expect(categoryDelete.status).toBe(409);

  const customerAudits = await db
    .select({ action: auditLogs.action, actorId: auditLogs.actorId })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.entityType, "customer"),
        eq(auditLogs.entityId, customer.id),
      ),
    );
  expect(customerAudits.map((entry) => entry.action)).toEqual([
    "customer.create",
    "customer.update",
  ]);
  expect(customerAudits.every((entry) => entry.actorId === secretaryId)).toBe(
    true,
  );
});

it("previews CSV without writes and imports all valid rows with audit", async () => {
  if (!secretaryCookie || !resident || !importResident) {
    throw new Error("Customer import test accounts were not created");
  }

  const residentCookie = await signIn(resident);
  const firstName = `CSV Import ${randomUUID()}`;
  const secondName = `CSV Import ${randomUUID()}`;
  const header = customerImportHeaders.join(",");
  const row = (name: string, regionCode: string, residentEmail = ""): string =>
    csvRow([
      name,
      "",
      "081234567890",
      "Jalan Uji, Nomor 8",
      regionCode,
      categoryName,
      "2026-03-01",
      "aktif",
      "",
      residentEmail,
    ]);
  const invalidCsv = [
    header,
    row(firstName, `${regionCodePrefix}0`),
    row(secondName, "UNKNOWN"),
  ].join("\n");

  const unauthorized = await importCustomersCsv(
    customerImportRequest("preview", invalidCsv),
  );
  const forbidden = await importCustomersCsv(
    customerImportRequest("preview", invalidCsv, residentCookie),
  );
  expect(unauthorized.status).toBe(401);
  expect(forbidden.status).toBe(403);

  const previewResponse = await importCustomersCsv(
    customerImportRequest("preview", invalidCsv, secretaryCookie),
  );
  expect(previewResponse.status).toBe(200);
  expect(await previewResponse.json()).toMatchObject({
    preview: {
      totalRows: 2,
      validRows: 1,
      errors: [
        {
          row: 3,
          messages: [`Kode wilayah UNKNOWN tidak ditemukan.`],
        },
      ],
    },
  });

  const rejectedImport = await importCustomersCsv(
    customerImportRequest("import", invalidCsv, secretaryCookie),
  );
  expect(rejectedImport.status).toBe(422);
  const missingCustomers = await db
    .select({ id: customers.id })
    .from(customers)
    .where(inArray(customers.name, [firstName, secondName]));
  expect(missingCustomers).toHaveLength(0);

  const duplicateEmailCsv = [
    header,
    row(firstName, `${regionCodePrefix}0`, importResident.email),
    row(secondName, `${regionCodePrefix}1`, importResident.email),
  ].join("\n");
  const duplicateEmailPreview = await importCustomersCsv(
    customerImportRequest("preview", duplicateEmailCsv, secretaryCookie),
  );
  expect(await duplicateEmailPreview.json()).toMatchObject({
    preview: {
      totalRows: 2,
      validRows: 0,
      errors: [
        {
          row: 2,
          messages: ["Email warga dipakai lebih dari satu baris."],
        },
        {
          row: 3,
          messages: ["Email warga dipakai lebih dari satu baris."],
        },
      ],
    },
  });
  const rejectedDuplicateImport = await importCustomersCsv(
    customerImportRequest("import", duplicateEmailCsv, secretaryCookie),
  );
  expect(rejectedDuplicateImport.status).toBe(422);
  const duplicateCustomers = await db
    .select({ id: customers.id })
    .from(customers)
    .where(inArray(customers.name, [firstName, secondName]));
  expect(duplicateCustomers).toHaveLength(0);

  const validCsv = [
    header,
    row(firstName, `${regionCodePrefix}0`),
    row(secondName, `${regionCodePrefix}1`, importResident.email),
  ].join("\n");
  const validPreview = await importCustomersCsv(
    customerImportRequest("preview", validCsv, secretaryCookie),
  );
  expect(validPreview.status).toBe(200);
  expect(await validPreview.json()).toMatchObject({
    preview: { totalRows: 2, validRows: 2, errors: [] },
  });
  const beforeConfirmation = await db
    .select({ id: customers.id })
    .from(customers)
    .where(inArray(customers.name, [firstName, secondName]));
  expect(beforeConfirmation).toHaveLength(0);

  const importResponse = await importCustomersCsv(
    customerImportRequest("import", validCsv, secretaryCookie),
  );
  expect(importResponse.status).toBe(201);
  expect(await importResponse.json()).toEqual({ createdCount: 2 });
  const importedCustomers = await db
    .select({
      id: customers.id,
      code: customers.code,
      residentUserId: customers.residentUserId,
    })
    .from(customers)
    .where(inArray(customers.name, [firstName, secondName]));
  expect(importedCustomers).toHaveLength(2);
  expect(importedCustomers.map(({ code }) => code)).toEqual(
    expect.arrayContaining([
      expect.stringMatching(new RegExp(`^PLG-${regionCodePrefix}0-[0-9]{6}$`)),
      expect.stringMatching(new RegExp(`^PLG-${regionCodePrefix}1-[0-9]{6}$`)),
    ]),
  );
  expect(
    importedCustomers.find(({ residentUserId }) => residentUserId !== null)
      ?.residentUserId,
  ).toBe(importResident.id);
  const importAudits = await db
    .select({ id: auditLogs.id })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.entityType, "customer"),
        inArray(
          auditLogs.entityId,
          importedCustomers.map(({ id }) => id),
        ),
      ),
    );
  expect(importAudits).toHaveLength(2);
});
