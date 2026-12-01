import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { DELETE as deleteCategory } from "../../src/app/api/categories/route";
import { PATCH as patchCategory } from "../../src/app/api/categories/route";
import { POST as postCategory } from "../../src/app/api/categories/route";
import { DELETE as deleteRegion } from "../../src/app/api/regions/route";
import { PATCH as patchRegion } from "../../src/app/api/regions/route";
import { POST as postRegion } from "../../src/app/api/regions/route";
import { closeDatabase, db } from "../../src/db";
import {
  auditLogs,
  authSession,
  customerCategories,
  regions,
} from "../../src/db/schema";
import { auth } from "../../src/lib/auth";
import { getEnvironment } from "../../src/env";
import {
  categoryDtoSchema,
  regionDtoSchema,
} from "../../src/lib/master-data-schemas";
import { createAuthTestUser } from "../support/create-auth-user";

const environment = getEnvironment();
const signInUrl = new URL(
  "/api/auth/sign-in/email",
  environment.BETTER_AUTH_URL,
);
const codePrefix = `MD${randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`;
let secretary: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let resident: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let assignedStaff: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let secretaryCookie: string | undefined;
const regionIds: string[] = [];
let categoryId: string | undefined;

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

beforeAll(async () => {
  secretary = await createAuthTestUser({ role: "sekretaris" });
  resident = await createAuthTestUser();
  secretaryCookie = await signIn(secretary);
});

afterAll(async () => {
  try {
    if (assignedStaff) {
      await assignedStaff.cleanup();
    }
    if (resident) {
      await resident.cleanup();
    }
    if (secretary) {
      await db.delete(authSession).where(eq(authSession.userId, secretary.id));
    }
    if (categoryId) {
      await db
        .delete(customerCategories)
        .where(eq(customerCategories.id, categoryId));
    }
    for (const id of [...regionIds].reverse()) {
      await db.delete(regions).where(eq(regions.id, id));
    }
  } finally {
    await closeDatabase();
  }
});

it("denies anonymous, non-secretary, and cross-origin master-data changes", async () => {
  if (!resident || !secretaryCookie) {
    throw new Error("Master-data test users were not created");
  }
  const residentCookie = await signIn(resident);

  const region = {
    code: `${codePrefix}X`,
    name: "Rejected Region",
    level: "rw",
    parentId: null,
  };
  const anonymousRegion = await postRegion(
    apiRequest("/api/regions", "POST", region),
  );
  const residentRegion = await postRegion(
    apiRequest("/api/regions", "POST", region, residentCookie),
  );
  const residentRegionUpdate = await patchRegion(
    apiRequest(
      "/api/regions",
      "PATCH",
      { id: randomUUID(), name: "Rejected update" },
      residentCookie,
    ),
  );
  const residentRegionDelete = await deleteRegion(
    apiRequest("/api/regions", "DELETE", { id: randomUUID() }, residentCookie),
  );
  const residentCategory = await postCategory(
    apiRequest(
      "/api/categories",
      "POST",
      { name: "Rejected Category" },
      residentCookie,
    ),
  );
  const residentCategoryUpdate = await patchCategory(
    apiRequest(
      "/api/categories",
      "PATCH",
      { id: randomUUID(), name: "Rejected Category" },
      residentCookie,
    ),
  );
  const residentCategoryDelete = await deleteCategory(
    apiRequest(
      "/api/categories",
      "DELETE",
      { id: randomUUID() },
      residentCookie,
    ),
  );
  const crossOriginCategory = await postCategory(
    apiRequest(
      "/api/categories",
      "POST",
      { name: "Rejected Category" },
      secretaryCookie,
      "https://untrusted.example",
    ),
  );

  expect(anonymousRegion.status).toBe(401);
  expect([
    residentRegion.status,
    residentRegionUpdate.status,
    residentRegionDelete.status,
    residentCategory.status,
    residentCategoryUpdate.status,
    residentCategoryDelete.status,
  ]).toEqual([403, 403, 403, 403, 403, 403]);
  expect(crossOriginCategory.status).toBe(403);

  const rejectedRows = await db
    .select({ id: regions.id })
    .from(regions)
    .where(eq(regions.code, region.code));
  expect(rejectedRows).toHaveLength(0);
});

it("enforces region hierarchy, stable codes, reference protection, and audit", async () => {
  if (!secretaryCookie || !secretary) {
    throw new Error("Secretary test account was not created");
  }
  const secretaryId = secretary.id;

  const rootResponse = await postRegion(
    apiRequest(
      "/api/regions",
      "POST",
      {
        code: `${codePrefix}rw`.toLowerCase(),
        name: "RW Integration",
        level: "rw",
        parentId: null,
      },
      secretaryCookie,
    ),
  );
  expect(rootResponse.status).toBe(201);
  const root = regionDtoSchema.parse(await rootResponse.json());
  regionIds.push(root.id);
  expect(root.code).toBe(`${codePrefix}RW`);

  const missingParent = await postRegion(
    apiRequest(
      "/api/regions",
      "POST",
      {
        code: `${codePrefix}RT0`,
        name: "RT Without Parent",
        level: "rt",
        parentId: null,
      },
      secretaryCookie,
    ),
  );
  expect(missingParent.status).toBe(400);

  const childResponse = await postRegion(
    apiRequest(
      "/api/regions",
      "POST",
      {
        code: `${codePrefix}RT1`,
        name: "RT Integration",
        level: "rt",
        parentId: root.id,
      },
      secretaryCookie,
    ),
  );
  expect(childResponse.status).toBe(201);
  const child = regionDtoSchema.parse(await childResponse.json());
  regionIds.push(child.id);

  const duplicateCode = await postRegion(
    apiRequest(
      "/api/regions",
      "POST",
      {
        code: `${codePrefix}rw`,
        name: "Duplicate Code",
        level: "rw",
        parentId: null,
      },
      secretaryCookie,
    ),
  );
  expect(duplicateCode.status).toBe(409);

  const updateResponse = await patchRegion(
    apiRequest(
      "/api/regions",
      "PATCH",
      { id: child.id, name: "RT Updated" },
      secretaryCookie,
    ),
  );
  expect(updateResponse.status).toBe(200);
  expect(await updateResponse.json()).toMatchObject({
    id: child.id,
    name: "RT Updated",
  });

  assignedStaff = await createAuthTestUser({
    role: "seksi_iuran",
    regionId: child.id,
  });
  const assignedRegionDelete = await deleteRegion(
    apiRequest("/api/regions", "DELETE", { id: child.id }, secretaryCookie),
  );
  const parentRegionDelete = await deleteRegion(
    apiRequest("/api/regions", "DELETE", { id: root.id }, secretaryCookie),
  );
  expect(assignedRegionDelete.status).toBe(409);
  expect(parentRegionDelete.status).toBe(409);

  const regionAudits = await db
    .select({ action: auditLogs.action, actorId: auditLogs.actorId })
    .from(auditLogs)
    .where(
      and(eq(auditLogs.entityType, "region"), eq(auditLogs.entityId, child.id)),
    );
  expect(regionAudits.map((entry) => entry.action)).toEqual([
    "region.create",
    "region.update",
  ]);
  expect(regionAudits.every((entry) => entry.actorId === secretaryId)).toBe(
    true,
  );
});

it("creates, renames, and deletes case-insensitively unique categories", async () => {
  if (!secretaryCookie || !secretary) {
    throw new Error("Secretary session was not created");
  }
  const secretaryId = secretary.id;

  const createResponse = await postCategory(
    apiRequest(
      "/api/categories",
      "POST",
      { name: "Rumah Tangga" },
      secretaryCookie,
    ),
  );
  expect(createResponse.status).toBe(201);
  const category = categoryDtoSchema.parse(await createResponse.json());
  categoryId = category.id;

  const duplicateResponse = await postCategory(
    apiRequest(
      "/api/categories",
      "POST",
      { name: "rumah tangga" },
      secretaryCookie,
    ),
  );
  expect(duplicateResponse.status).toBe(409);

  const updateResponse = await patchCategory(
    apiRequest(
      "/api/categories",
      "PATCH",
      { id: category.id, name: "Hunian" },
      secretaryCookie,
    ),
  );
  expect(updateResponse.status).toBe(200);
  expect(await updateResponse.json()).toMatchObject({
    id: category.id,
    name: "Hunian",
  });

  const deleteResponse = await deleteCategory(
    apiRequest(
      "/api/categories",
      "DELETE",
      { id: category.id },
      secretaryCookie,
    ),
  );
  expect(deleteResponse.status).toBe(204);
  categoryId = undefined;

  const deletedCategory = await db
    .select({ id: customerCategories.id })
    .from(customerCategories)
    .where(eq(customerCategories.id, category.id));
  expect(deletedCategory).toHaveLength(0);

  const categoryAudits = await db
    .select({ action: auditLogs.action, actorId: auditLogs.actorId })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.entityType, "customer_category"),
        eq(auditLogs.entityId, category.id),
      ),
    );
  expect(categoryAudits.map((entry) => entry.action)).toEqual([
    "category.create",
    "category.update",
    "category.delete",
  ]);
  expect(categoryAudits.every((entry) => entry.actorId === secretaryId)).toBe(
    true,
  );
});
