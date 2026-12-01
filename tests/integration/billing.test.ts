import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import { and, eq, inArray } from "drizzle-orm";
import { GET as getBillPdf } from "../../src/app/api/bills/pdf/route";
import { POST as cancelBillRequest } from "../../src/app/api/bills/cancel/route";
import {
  GET as getBills,
  POST as postBills,
} from "../../src/app/api/bills/route";
import { POST as postScheduledBills } from "../../src/app/api/cron/generate-bills/route";
import { closeDatabase, db, postgresClient } from "../../src/db";
import {
  appSettings,
  auditLogs,
  authSession,
  billNumberCounters,
  bills,
  customerCategories,
  customers,
  notifications,
  regions,
  tariffs,
} from "../../src/db/schema";
import { auth } from "../../src/lib/auth";
import {
  billGenerationSummarySchema,
  type BillGenerationInput,
} from "../../src/lib/bill-schemas";
import { getEnvironment } from "../../src/env";
import { issueBillsAutomatically } from "../../src/server/services/billing";
import { createAuthTestUser } from "../support/create-auth-user";

const environment = getEnvironment();
const signInUrl = new URL(
  "/api/auth/sign-in/email",
  environment.BETTER_AUTH_URL,
);
const fixture = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
const rootRegionId = randomUUID();
const childRegionId = randomUUID();
const outsideRegionId = randomUUID();
const categoryId = randomUUID();
const regionCode = `BR${fixture}`;
let collector: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let outsideCollector:
  Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let secretary: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let treasurer: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let chair: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let resident: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let collectorCookie: string | undefined;
let outsideCollectorCookie: string | undefined;
let secretaryCookie: string | undefined;
const customerIds: string[] = [];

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

function request(
  path: string,
  method: "GET" | "POST",
  input?: unknown,
  cookie?: string,
): Request {
  const headers = new Headers({ origin: environment.APP_URL });
  if (input !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (cookie) {
    headers.set("cookie", cookie);
  }

  return new Request(new URL(path, environment.APP_URL), {
    method,
    headers,
    body: input === undefined ? undefined : JSON.stringify(input),
  });
}

function generationInput(
  period: string,
  regionId = rootRegionId,
  mode: BillGenerationInput["mode"] = "generate",
): BillGenerationInput {
  return { period, regionId, mode };
}

async function createCustomer(input: {
  regionId: string;
  regionCode: string;
  categoryId: string;
  serial: number;
  serviceStartDate: string;
  serviceStoppedOn?: string | null;
  status?: "aktif" | "nonaktif" | "pindah";
  residentUserId?: string | null;
}) {
  const id = randomUUID();
  customerIds.push(id);
  await db.insert(customers).values({
    id,
    code: `PLG-${input.regionCode}-${input.serial.toString().padStart(6, "0")}`,
    name: `Pelanggan Uji ${input.serial}`,
    nationalId: null,
    phone: "081234567890",
    address: `Alamat Uji ${input.serial}`,
    regionId: input.regionId,
    categoryId: input.categoryId,
    serviceStartDate: input.serviceStartDate,
    status: input.status ?? "aktif",
    serviceStoppedOn: input.serviceStoppedOn ?? null,
    residentUserId: input.residentUserId ?? null,
  });
  return id;
}

beforeAll(async () => {
  await db.insert(regions).values([
    {
      id: rootRegionId,
      code: `${regionCode}RW`,
      name: "Wilayah Uji RW",
      level: "rw",
      parentId: null,
    },
    {
      id: childRegionId,
      code: `${regionCode}RT`,
      name: "Wilayah Uji RT",
      level: "rt",
      parentId: rootRegionId,
    },
    {
      id: outsideRegionId,
      code: `${regionCode}OUT`,
      name: "Wilayah Uji Lain",
      level: "rw",
      parentId: null,
    },
  ]);
  await db.insert(customerCategories).values({
    id: categoryId,
    name: `Kategori Tagihan ${fixture}`,
  });

  collector = await createAuthTestUser({
    role: "seksi_iuran",
    regionId: rootRegionId,
  });
  outsideCollector = await createAuthTestUser({
    role: "seksi_iuran",
    regionId: outsideRegionId,
  });
  secretary = await createAuthTestUser({ role: "sekretaris" });
  treasurer = await createAuthTestUser({ role: "bendahara" });
  chair = await createAuthTestUser({ role: "ketua" });
  resident = await createAuthTestUser({ role: "warga" });
  collectorCookie = await signIn(collector);
  outsideCollectorCookie = await signIn(outsideCollector);
  secretaryCookie = await signIn(secretary);

  await db.insert(tariffs).values([
    {
      id: randomUUID(),
      categoryId,
      regionId: null,
      amountRupiah: 18_000,
      effectiveFrom: "2018-01-01",
      legalBasis: "Peraturan Umum Uji 2018",
      status: "disetujui",
      proposedBy: treasurer.id,
      decidedBy: chair.id,
      decisionReason: "Tarif dasar untuk uji otomatis.",
      decidedAt: new Date(),
    },
    {
      id: randomUUID(),
      categoryId,
      regionId: null,
      amountRupiah: 15_000,
      effectiveFrom: "2020-02-01",
      legalBasis: "Peraturan Umum Uji",
      status: "disetujui",
      proposedBy: treasurer.id,
      decidedBy: chair.id,
      decisionReason: "Tarif dasar uji.",
      decidedAt: new Date(),
    },
    {
      id: randomUUID(),
      categoryId,
      regionId: rootRegionId,
      amountRupiah: 22_000,
      effectiveFrom: "2020-02-01",
      legalBasis: "Peraturan RW Uji",
      status: "disetujui",
      proposedBy: treasurer.id,
      decidedBy: chair.id,
      decisionReason: "Tarif RW uji.",
      decidedAt: new Date(),
    },
    {
      id: randomUUID(),
      categoryId,
      regionId: childRegionId,
      amountRupiah: 27_000,
      effectiveFrom: "2020-02-01",
      legalBasis: "Peraturan RT Uji",
      status: "disetujui",
      proposedBy: treasurer.id,
      decidedBy: chair.id,
      decisionReason: "Tarif RT uji.",
      decidedAt: new Date(),
    },
    {
      id: randomUUID(),
      categoryId,
      regionId: childRegionId,
      amountRupiah: 31_000,
      effectiveFrom: "2020-02-15",
      legalBasis: "Peraturan RT Uji Tengah Bulan",
      status: "disetujui",
      proposedBy: treasurer.id,
      decidedBy: chair.id,
      decisionReason: "Tarif baru setelah awal periode.",
      decidedAt: new Date(),
    },
  ]);

  await createCustomer({
    regionId: childRegionId,
    regionCode: `${regionCode}RT`,
    categoryId,
    serial: 1,
    serviceStartDate: "2019-01-01",
    residentUserId: resident.id,
  });
  await createCustomer({
    regionId: childRegionId,
    regionCode: `${regionCode}RT`,
    categoryId,
    serial: 2,
    serviceStartDate: "2020-02-18",
  });
  await createCustomer({
    regionId: childRegionId,
    regionCode: `${regionCode}RT`,
    categoryId,
    serial: 3,
    serviceStartDate: "2019-01-01",
    status: "pindah",
    serviceStoppedOn: "2020-02-20",
  });
  await createCustomer({
    regionId: childRegionId,
    regionCode: `${regionCode}RT`,
    categoryId,
    serial: 4,
    serviceStartDate: "2019-01-01",
    status: "nonaktif",
    serviceStoppedOn: "2020-01-31",
  });
});

afterAll(async () => {
  try {
    const userIds = [
      collector,
      outsideCollector,
      secretary,
      treasurer,
      chair,
      resident,
    ].flatMap((user) => (user ? [user.id] : []));
    if (userIds.length > 0) {
      await db.delete(authSession).where(inArray(authSession.userId, userIds));
    }
  } finally {
    await closeDatabase();
  }
});

it("checks session, role, and assigned region before billing actions", async () => {
  const input = generationInput("2020-02");
  const anonymous = await postBills(request("/api/bills", "POST", input));
  if (!secretaryCookie || !collectorCookie) {
    throw new Error("Billing test sessions were not created");
  }
  const secretaryResult = await postBills(
    request("/api/bills", "POST", input, secretaryCookie),
  );
  const crossRegionResult = await postBills(
    request(
      "/api/bills",
      "POST",
      generationInput("2020-02", outsideRegionId),
      collectorCookie,
    ),
  );
  const missingCronSecret = await postScheduledBills(
    request("/api/cron/generate-bills", "POST"),
  );
  const wrongCronSecret = await postScheduledBills(
    new Request(new URL("/api/cron/generate-bills", environment.APP_URL), {
      method: "POST",
      headers: { authorization: "Bearer wrong-secret" },
    }),
  );

  expect(anonymous.status).toBe(401);
  expect(secretaryResult.status).toBe(403);
  expect(crossRegionResult.status).toBe(403);
  expect(missingCronSecret.status).toBe(401);
  expect(wrongCronSecret.status).toBe(401);
});

it("previews and issues one gapless, correctly priced bill per eligible customer", async () => {
  if (!collectorCookie) {
    throw new Error("Billing test collector session was not created");
  }

  const previewResponse = await postBills(
    request(
      "/api/bills",
      "POST",
      generationInput("2020-02", rootRegionId, "preview"),
      collectorCookie,
    ),
  );
  expect(previewResponse.status).toBe(200);
  const preview = billGenerationSummarySchema.parse(
    await previewResponse.json(),
  );
  expect(preview).toMatchObject({
    status: "ready",
    newBillsCount: 3,
    totalRupiah: 81_000,
  });

  const generationResponse = await postBills(
    request("/api/bills", "POST", generationInput("2020-02"), collectorCookie),
  );
  expect(generationResponse.status).toBe(201);
  const generated = billGenerationSummarySchema.parse(
    await generationResponse.json(),
  );
  expect(generated.bills).toHaveLength(3);
  expect(
    generated.bills.every(
      (bill) =>
        bill.amountRupiah === 27_000 &&
        bill.dueDate === "2020-02-10" &&
        bill.status === "terbit",
    ),
  ).toBe(true);

  const numbers = generated.bills
    .map((bill) => Number(bill.documentNumber.slice(-6)))
    .sort((left, right) => left - right);
  expect(numbers[1]).toBe(numbers[0]! + 1);
  expect(numbers[2]).toBe(numbers[1]! + 1);

  const repeatedGeneration = await postBills(
    request("/api/bills", "POST", generationInput("2020-02"), collectorCookie),
  );
  expect(repeatedGeneration.status).toBe(200);
  expect(
    billGenerationSummarySchema.parse(await repeatedGeneration.json()),
  ).toMatchObject({
    status: "generated",
    newBillsCount: 0,
    alreadyGeneratedCount: 3,
  });

  const listed = await getBills(
    request("/api/bills?period=2020-02", "GET", undefined, collectorCookie),
  );
  expect(listed.status).toBe(200);
  expect(await listed.json()).toHaveLength(3);

  const residentNotifications = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(eq(notifications.recipientId, resident?.id ?? ""));
  expect(residentNotifications).toHaveLength(1);

  const issuedBills = await db
    .select({ id: bills.id, tariffId: bills.tariffId })
    .from(bills)
    .where(
      and(eq(bills.period, "2020-02-01"), eq(bills.regionId, childRegionId)),
    );
  const expectedCustomerIds = new Set(customerIds.slice(0, 3));
  expect(issuedBills).toHaveLength(3);
  expect(new Set(generated.bills.map((bill) => bill.customerId))).toEqual(
    expectedCustomerIds,
  );
});

it("generates automatic bills idempotently and refuses partial issuance without tariffs", async () => {
  await createCustomer({
    regionId: childRegionId,
    regionCode: `${regionCode}RT`,
    categoryId,
    serial: 6,
    serviceStartDate: "2017-01-01",
  });
  const automatic = await issueBillsAutomatically("2018-04", rootRegionId);
  expect(automatic.status).toBe("generated");
  expect(automatic.newBillsCount).toBe(1);

  const automaticRepeat = await issueBillsAutomatically(
    "2018-04",
    rootRegionId,
  );
  expect(automaticRepeat.status).toBe("generated");
  expect(automaticRepeat.newBillsCount).toBe(0);
  expect(automaticRepeat.alreadyGeneratedCount).toBe(1);

  const missingCategoryId = randomUUID();
  await db.insert(customerCategories).values({
    id: missingCategoryId,
    name: `Kategori Tanpa Tarif ${fixture}`,
  });
  const missingCustomerId = await createCustomer({
    regionId: childRegionId,
    regionCode: `${regionCode}RT`,
    categoryId: missingCategoryId,
    serial: 5,
    serviceStartDate: "2019-01-01",
  });

  if (!collectorCookie) {
    throw new Error("Billing test collector session was not created");
  }
  const response = await postBills(
    request("/api/bills", "POST", generationInput("2020-05"), collectorCookie),
  );
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({
    customerCodes: [`PLG-${regionCode}RT-000005`],
  });

  const partialBills = await db
    .select({ id: bills.id })
    .from(bills)
    .where(
      and(
        eq(bills.period, "2020-05-01"),
        eq(bills.customerId, missingCustomerId),
      ),
    );
  expect(partialBills).toHaveLength(0);
});

it("creates accessible PDFs and prevents cancelling paid or changing issued bills", async () => {
  if (!collectorCookie) {
    throw new Error("Billing test collector session was not created");
  }

  const periodBills = await db
    .select({ id: bills.id, customerId: bills.customerId })
    .from(bills)
    .where(
      and(eq(bills.period, "2020-02-01"), eq(bills.regionId, childRegionId)),
    )
    .orderBy(bills.customerCode);
  const paidBill = periodBills[0];
  const cancelledBill = periodBills[1];
  if (!paidBill || !cancelledBill) {
    throw new Error("Expected generated billing fixtures");
  }

  await db
    .update(bills)
    .set({ paidRupiah: 1_000, status: "sebagian" })
    .where(eq(bills.id, paidBill.id));
  const paidCancellation = await cancelBillRequest(
    request("/api/bills/cancel", "POST", { id: paidBill.id }, collectorCookie),
  );
  expect(paidCancellation.status).toBe(409);

  await expect(
    postgresClient`UPDATE bills SET status = 'dibatalkan' WHERE id = ${paidBill.id}`,
  ).rejects.toThrow("A bill with payments cannot be cancelled");
  await expect(
    postgresClient`DELETE FROM bills WHERE id = ${paidBill.id}`,
  ).rejects.toThrow("Issued bills cannot be deleted");
  await expect(
    postgresClient`UPDATE bills SET amount_rupiah = 100 WHERE id = ${paidBill.id}`,
  ).rejects.toThrow("Issued bill history cannot be changed");

  const cancellation = await cancelBillRequest(
    request(
      "/api/bills/cancel",
      "POST",
      { id: cancelledBill.id },
      collectorCookie,
    ),
  );
  expect(cancellation.status).toBe(204);

  const pdfResponse = await getBillPdf(
    new Request(
      new URL(`/api/bills/pdf?billId=${paidBill.id}`, environment.APP_URL),
      { headers: { cookie: collectorCookie } },
    ),
  );
  expect(pdfResponse.status).toBe(200);
  expect(pdfResponse.headers.get("content-type")).toBe("application/pdf");
  expect(new TextDecoder().decode(await pdfResponse.arrayBuffer())).toContain(
    "%PDF",
  );
  if (!outsideCollectorCookie) {
    throw new Error("Outside billing test collector session was not created");
  }
  const crossRegionPdf = await getBillPdf(
    new Request(
      new URL(`/api/bills/pdf?billId=${paidBill.id}`, environment.APP_URL),
      { headers: { cookie: outsideCollectorCookie } },
    ),
  );
  expect(crossRegionPdf.status).toBe(404);

  const massPdfResponse = await getBillPdf(
    new Request(new URL("/api/bills/pdf?period=2020-02", environment.APP_URL), {
      headers: { cookie: collectorCookie },
    }),
  );
  expect(massPdfResponse.status).toBe(200);
  expect(massPdfResponse.headers.get("content-type")).toBe("application/pdf");

  const actionAudit = await db
    .select({ id: auditLogs.id })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.entityType, "bill"),
        inArray(auditLogs.action, ["bill.issue", "bill.cancel"]),
      ),
    );
  expect(actionAudit.length).toBeGreaterThanOrEqual(5);

  const [counter] = await db
    .select({ year: billNumberCounters.year })
    .from(billNumberCounters)
    .where(eq(billNumberCounters.year, 2020))
    .limit(1);
  expect(counter?.year).toBe(2020);

  const [settings] = await db
    .select({ dueDay: appSettings.dueDay })
    .from(appSettings)
    .limit(1);
  expect(settings?.dueDay).toBe(10);
});
