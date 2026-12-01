import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db";
import {
  appSettings,
  auditLogs,
  billNumberCounters,
  bills,
  customerCategories,
  customers,
  notifications,
  regions,
  tariffs,
} from "@/db/schema";
import { getDueDate, getMonthlyPeriod } from "@/lib/business-dates";
import { billDocumentPrefix } from "@/lib/code-prefixes";
import { assertCanAccess, type AccessActor } from "@/lib/access-control";
import type { BillDto } from "@/lib/bill-schemas";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type BillRow = Pick<
  typeof bills.$inferSelect,
  | "id"
  | "documentNumber"
  | "customerId"
  | "customerCode"
  | "customerName"
  | "customerAddress"
  | "regionId"
  | "regionName"
  | "categoryName"
  | "period"
  | "dueDate"
  | "amountRupiah"
  | "lateFeeRupiah"
  | "paidRupiah"
  | "status"
  | "issuedAt"
>;

interface RegionRow {
  id: string;
  parentId: string | null;
}

interface CustomerCandidate {
  id: string;
  code: string;
  name: string;
  address: string;
  regionId: string;
  regionName: string;
  categoryId: string;
  categoryName: string;
  serviceStartDate: string;
  serviceStoppedOn: string | null;
  residentUserId: string | null;
}

interface ResolvedBillCandidate {
  customer: CustomerCandidate;
  tariff: {
    id: string;
    amountRupiah: number;
  };
}

interface BillGenerationSummary {
  status:
    | "ready"
    | "generated"
    | "invalid_period"
    | "invalid_region"
    | "missing_tariff"
    | "number_exhausted";
  period: string;
  newBillsCount: number;
  totalRupiah: number;
  alreadyGeneratedCount: number;
  missingTariffCustomerCodes: string[];
  bills: BillDto[];
}

const billSelection = {
  id: bills.id,
  documentNumber: bills.documentNumber,
  customerId: bills.customerId,
  customerCode: bills.customerCode,
  customerName: bills.customerName,
  customerAddress: bills.customerAddress,
  regionId: bills.regionId,
  regionName: bills.regionName,
  categoryName: bills.categoryName,
  period: bills.period,
  dueDate: bills.dueDate,
  amountRupiah: bills.amountRupiah,
  lateFeeRupiah: bills.lateFeeRupiah,
  paidRupiah: bills.paidRupiah,
  status: bills.status,
  issuedAt: bills.issuedAt,
};

function toBillDto(row: BillRow): BillDto {
  if (!row.documentNumber) {
    throw new Error("Tagihan yang diterbitkan tidak memiliki nomor dokumen.");
  }

  return {
    ...row,
    documentNumber: row.documentNumber,
    period: row.period.slice(0, 7),
    remainingRupiah: row.amountRupiah + row.lateFeeRupiah - row.paidRupiah,
    issuedAt: row.issuedAt?.toISOString() ?? null,
  };
}

function isWithinRegion(
  candidateId: string,
  ancestorId: string,
  regionsById: Map<string, RegionRow>,
): boolean {
  let current = regionsById.get(candidateId);
  while (current) {
    if (current.id === ancestorId) {
      return true;
    }

    current = current.parentId ? regionsById.get(current.parentId) : undefined;
  }

  return false;
}

function regionIdsWithin(regionId: string, regionsList: RegionRow[]): string[] {
  const regionsById = new Map(regionsList.map((region) => [region.id, region]));
  return regionsList
    .filter((region) => isWithinRegion(region.id, regionId, regionsById))
    .map((region) => region.id);
}

function latestTariff(
  entries: (typeof tariffs.$inferSelect)[],
): (typeof tariffs.$inferSelect)[] {
  return entries.sort((left, right) =>
    right.effectiveFrom.localeCompare(left.effectiveFrom),
  );
}

function chooseTariff(
  customer: CustomerCandidate,
  tariffsByScope: Map<string, (typeof tariffs.$inferSelect)[]>,
  regionsById: Map<string, RegionRow>,
): ResolvedBillCandidate["tariff"] | undefined {
  let region = regionsById.get(customer.regionId);
  while (region) {
    const regionTariff = tariffsByScope.get(
      `${customer.categoryId}:${region.id}`,
    )?.[0];
    if (regionTariff) {
      return {
        id: regionTariff.id,
        amountRupiah: regionTariff.amountRupiah,
      };
    }

    region = region.parentId ? regionsById.get(region.parentId) : undefined;
  }

  const generalTariff = tariffsByScope.get(
    `${customer.categoryId}:general`,
  )?.[0];
  return generalTariff
    ? {
        id: generalTariff.id,
        amountRupiah: generalTariff.amountRupiah,
      }
    : undefined;
}

async function getEligibleCustomers(
  transaction: Transaction,
  period: { start: string; end: string },
  regionIds?: string[],
): Promise<CustomerCandidate[]> {
  if (regionIds && regionIds.length === 0) {
    return [];
  }

  return transaction
    .select({
      id: customers.id,
      code: customers.code,
      name: customers.name,
      address: customers.address,
      regionId: customers.regionId,
      regionName: regions.name,
      categoryId: customers.categoryId,
      categoryName: customerCategories.name,
      serviceStartDate: customers.serviceStartDate,
      serviceStoppedOn: customers.serviceStoppedOn,
      residentUserId: customers.residentUserId,
    })
    .from(customers)
    .innerJoin(regions, eq(customers.regionId, regions.id))
    .innerJoin(
      customerCategories,
      eq(customers.categoryId, customerCategories.id),
    )
    .where(
      and(
        lte(customers.serviceStartDate, period.end),
        or(
          isNull(customers.serviceStoppedOn),
          gte(customers.serviceStoppedOn, period.start),
        ),
        regionIds ? inArray(customers.regionId, regionIds) : undefined,
      ),
    )
    .orderBy(asc(customers.code));
}

async function resolveBillCandidates(
  transaction: Transaction,
  period: { start: string; end: string },
  regionId?: string,
): Promise<
  | {
      status: "resolved";
      candidates: ResolvedBillCandidate[];
      alreadyGeneratedCount: number;
      missingTariffCustomerCodes: string[];
    }
  | { status: "invalid_region" }
> {
  const allRegions = await transaction
    .select({ id: regions.id, parentId: regions.parentId })
    .from(regions);
  const regionsById = new Map(allRegions.map((region) => [region.id, region]));

  let regionIds: string[] | undefined;
  if (regionId) {
    if (!regionsById.has(regionId)) {
      return { status: "invalid_region" };
    }
    regionIds = regionIdsWithin(regionId, allRegions);
  }

  const customersToBill = await getEligibleCustomers(
    transaction,
    period,
    regionIds,
  );
  const existingBills =
    customersToBill.length === 0
      ? []
      : await transaction
          .select({ customerId: bills.customerId })
          .from(bills)
          .where(
            and(
              eq(bills.period, period.start),
              inArray(
                bills.customerId,
                customersToBill.map((customer) => customer.id),
              ),
            ),
          );
  const existingCustomerIds = new Set(
    existingBills.map((bill) => bill.customerId),
  );
  const newCustomers = customersToBill.filter(
    (customer) => !existingCustomerIds.has(customer.id),
  );

  if (newCustomers.length === 0) {
    return {
      status: "resolved",
      candidates: [],
      alreadyGeneratedCount: existingBills.length,
      missingTariffCustomerCodes: [],
    };
  }

  const categoryIds = [
    ...new Set(newCustomers.map((customer) => customer.categoryId)),
  ];
  const approvedTariffs = await transaction
    .select()
    .from(tariffs)
    .where(
      and(
        eq(tariffs.status, "disetujui"),
        lte(tariffs.effectiveFrom, period.start),
        inArray(tariffs.categoryId, categoryIds),
      ),
    )
    .orderBy(desc(tariffs.effectiveFrom));
  const tariffsByScope = new Map<string, (typeof tariffs.$inferSelect)[]>();

  for (const tariff of approvedTariffs) {
    const key = `${tariff.categoryId}:${tariff.regionId ?? "general"}`;
    const matching = tariffsByScope.get(key) ?? [];
    matching.push(tariff);
    tariffsByScope.set(key, matching);
  }
  for (const entries of tariffsByScope.values()) {
    latestTariff(entries);
  }

  const candidates: ResolvedBillCandidate[] = [];
  const missingTariffCustomerCodes: string[] = [];

  for (const customer of newCustomers) {
    const tariff = chooseTariff(customer, tariffsByScope, regionsById);
    if (!tariff) {
      missingTariffCustomerCodes.push(customer.code);
      continue;
    }
    candidates.push({ customer, tariff });
  }

  return {
    status: "resolved",
    candidates,
    alreadyGeneratedCount: existingBills.length,
    missingTariffCustomerCodes,
  };
}

function emptySummary(
  status: BillGenerationSummary["status"],
  period: string,
  alreadyGeneratedCount = 0,
  missingTariffCustomerCodes: string[] = [],
): BillGenerationSummary {
  return {
    status,
    period,
    newBillsCount: 0,
    totalRupiah: 0,
    alreadyGeneratedCount,
    missingTariffCustomerCodes,
    bills: [],
  };
}

function assertCanManageBills(actor: AccessActor, regionId: string): void {
  assertCanAccess(actor, "bills.manage", { regionId: actor.regionId });
  if (actor.regionId !== regionId) {
    assertCanAccess(actor, "bills.manage", { regionId });
  }
}

export async function previewBills(
  actor: AccessActor,
  input: { period: string; regionId: string },
): Promise<BillGenerationSummary> {
  assertCanManageBills(actor, input.regionId);
  const period = getMonthlyPeriod(input.period);
  if (!period) {
    return emptySummary("invalid_period", input.period);
  }

  return db.transaction(async (transaction) => {
    const resolved = await resolveBillCandidates(
      transaction,
      period,
      input.regionId,
    );
    if (resolved.status === "invalid_region") {
      return emptySummary("invalid_region", input.period);
    }
    if (resolved.missingTariffCustomerCodes.length > 0) {
      return emptySummary(
        "missing_tariff",
        input.period,
        resolved.alreadyGeneratedCount,
        resolved.missingTariffCustomerCodes,
      );
    }

    return {
      status: "ready",
      period: input.period,
      newBillsCount: resolved.candidates.length,
      totalRupiah: resolved.candidates.reduce(
        (total, candidate) => total + candidate.tariff.amountRupiah,
        0,
      ),
      alreadyGeneratedCount: resolved.alreadyGeneratedCount,
      missingTariffCustomerCodes: [],
      bills: [],
    };
  });
}

async function generateBills(
  actorId: string | null,
  input: { period: string; regionId?: string },
): Promise<BillGenerationSummary> {
  const period = getMonthlyPeriod(input.period);
  if (!period) {
    return emptySummary("invalid_period", input.period);
  }

  return db.transaction(async (transaction) => {
    await transaction
      .insert(billNumberCounters)
      .values({ year: period.year, lastNumber: 0 })
      .onConflictDoNothing();
    const [counter] = await transaction
      .select()
      .from(billNumberCounters)
      .where(eq(billNumberCounters.year, period.year))
      .for("update")
      .limit(1);
    if (!counter) {
      throw new Error("Pencacah nomor tagihan tidak dapat dikunci.");
    }

    const resolved = await resolveBillCandidates(
      transaction,
      period,
      input.regionId,
    );
    if (resolved.status === "invalid_region") {
      return emptySummary("invalid_region", input.period);
    }
    if (resolved.missingTariffCustomerCodes.length > 0) {
      return emptySummary(
        "missing_tariff",
        input.period,
        resolved.alreadyGeneratedCount,
        resolved.missingTariffCustomerCodes,
      );
    }

    if (resolved.candidates.length === 0) {
      return {
        ...emptySummary(
          "generated",
          input.period,
          resolved.alreadyGeneratedCount,
        ),
      };
    }

    if (counter.lastNumber + resolved.candidates.length > 999999) {
      return emptySummary(
        "number_exhausted",
        input.period,
        resolved.alreadyGeneratedCount,
      );
    }

    const [settings] = await transaction
      .select({ dueDay: appSettings.dueDay })
      .from(appSettings)
      .where(eq(appSettings.id, 1))
      .limit(1);
    if (!settings) {
      throw new Error("Pengaturan aplikasi belum tersedia.");
    }

    const dueDate = getDueDate(period, settings.dueDay);
    const issuedAt = new Date();
    await transaction
      .update(billNumberCounters)
      .set({ lastNumber: counter.lastNumber + resolved.candidates.length })
      .where(eq(billNumberCounters.year, period.year));

    const newBills = resolved.candidates.map(({ customer, tariff }, index) => {
      const number = counter.lastNumber + index + 1;
      return {
        id: randomUUID(),
        documentNumber: `${billDocumentPrefix}${period.year}-${number.toString().padStart(6, "0")}`,
        customerId: customer.id,
        tariffId: tariff.id,
        regionId: customer.regionId,
        categoryId: customer.categoryId,
        customerCode: customer.code,
        customerName: customer.name,
        customerAddress: customer.address,
        regionName: customer.regionName,
        categoryName: customer.categoryName,
        period: period.start,
        dueDate,
        amountRupiah: tariff.amountRupiah,
        lateFeeRupiah: 0,
        paidRupiah: 0,
        status: "terbit" as const,
        issuedAt,
        createdBy: actorId,
      };
    });

    const inserted = await transaction
      .insert(bills)
      .values(newBills)
      .onConflictDoNothing()
      .returning(billSelection);
    if (inserted.length !== newBills.length) {
      throw new Error(
        "Tagihan berubah bersamaan dengan proses penerbitan; transaksi dibatalkan.",
      );
    }

    await transaction.insert(auditLogs).values(
      inserted.map((bill) => ({
        actorId,
        action: "bill.issue",
        entityType: "bill",
        entityId: bill.id,
        after: {
          documentNumber: bill.documentNumber,
          customerId: bill.customerId,
          period: bill.period,
          amountRupiah: bill.amountRupiah,
          dueDate: bill.dueDate,
          status: bill.status,
        },
      })),
    );

    const insertedByCustomerId = new Map(
      inserted.map((bill) => [bill.customerId, bill]),
    );
    const notificationsToCreate: (typeof notifications.$inferInsert)[] = [];
    for (const { customer } of resolved.candidates) {
      if (!customer.residentUserId) {
        continue;
      }

      const bill = insertedByCustomerId.get(customer.id);
      if (!bill?.documentNumber) {
        throw new Error("Tagihan warga tidak tersedia untuk notifikasi.");
      }
      notificationsToCreate.push({
        recipientId: customer.residentUserId,
        title: "Tagihan baru",
        message: `Tagihan ${bill.documentNumber} untuk periode ${input.period} telah terbit.`,
        entityType: "bill",
        entityId: bill.id,
      });
    }
    if (notificationsToCreate.length > 0) {
      await transaction.insert(notifications).values(notificationsToCreate);
    }

    return {
      status: "generated",
      period: input.period,
      newBillsCount: inserted.length,
      totalRupiah: inserted.reduce(
        (total, bill) => total + bill.amountRupiah,
        0,
      ),
      alreadyGeneratedCount: resolved.alreadyGeneratedCount,
      missingTariffCustomerCodes: [],
      bills: inserted.map((bill) => toBillDto(bill)),
    };
  });
}

export async function issueBillsManually(
  actor: AccessActor,
  input: { period: string; regionId: string },
): Promise<BillGenerationSummary> {
  assertCanManageBills(actor, input.regionId);
  return generateBills(actor.id, input);
}

export async function issueBillsAutomatically(
  period: string,
  regionId?: string,
): Promise<BillGenerationSummary> {
  return generateBills(null, { period, regionId });
}

export async function listBills(
  actor: AccessActor,
  input: { period: string; regionId: string },
): Promise<BillDto[]> {
  assertCanManageBills(actor, input.regionId);
  const period = getMonthlyPeriod(input.period);
  if (!period) {
    throw new RangeError("Periode tagihan tidak valid.");
  }

  const allRegions = await db
    .select({ id: regions.id, parentId: regions.parentId })
    .from(regions);
  const regionsById = new Map(allRegions.map((region) => [region.id, region]));
  if (!regionsById.has(input.regionId)) {
    return [];
  }
  const regionIds = regionIdsWithin(input.regionId, allRegions);
  const rows = await db
    .select(billSelection)
    .from(bills)
    .where(
      and(eq(bills.period, period.start), inArray(bills.regionId, regionIds)),
    )
    .orderBy(asc(bills.customerCode));

  return rows.map((row) => toBillDto(row));
}

export async function getBillingRegion(
  actor: AccessActor,
): Promise<{ id: string; name: string } | null> {
  assertCanAccess(actor, "bills.manage", { regionId: actor.regionId });
  if (!actor.regionId) {
    return null;
  }

  const [region] = await db
    .select({ id: regions.id, name: regions.name })
    .from(regions)
    .where(eq(regions.id, actor.regionId))
    .limit(1);

  return region ?? null;
}

export async function findBillForPdf(
  actor: AccessActor,
  billId: string,
): Promise<BillDto | null> {
  assertCanAccess(actor, "bills.manage", { regionId: actor.regionId });
  const [row] = await db
    .select(billSelection)
    .from(bills)
    .where(eq(bills.id, billId))
    .limit(1);
  if (!row || !actor.regionId) {
    return null;
  }

  const allRegions = await db
    .select({ id: regions.id, parentId: regions.parentId })
    .from(regions);
  const regionsById = new Map(allRegions.map((region) => [region.id, region]));
  if (!isWithinRegion(row.regionId, actor.regionId, regionsById)) {
    return null;
  }

  if (row.status === "draf" || row.status === "dibatalkan") {
    return null;
  }

  return toBillDto(row);
}

export async function findBillsForPdf(
  actor: AccessActor,
  input: { period: string; regionId: string },
): Promise<BillDto[]> {
  return (await listBills(actor, input)).filter(
    (bill) => bill.status !== "draf" && bill.status !== "dibatalkan",
  );
}

export async function cancelBill(
  actor: AccessActor,
  billId: string,
): Promise<"cancelled" | "not_found" | "already_cancelled" | "has_payment"> {
  assertCanAccess(actor, "bills.manage", { regionId: actor.regionId });

  return db.transaction(async (transaction) => {
    const [current] = await transaction
      .select({
        id: bills.id,
        status: bills.status,
        paidRupiah: bills.paidRupiah,
        regionId: bills.regionId,
        documentNumber: bills.documentNumber,
        period: bills.period,
        amountRupiah: bills.amountRupiah,
        customerId: bills.customerId,
      })
      .from(bills)
      .where(eq(bills.id, billId))
      .for("update")
      .limit(1);
    if (!current || !actor.regionId) {
      return "not_found";
    }

    const allRegions = await transaction
      .select({ id: regions.id, parentId: regions.parentId })
      .from(regions);
    const regionsById = new Map(
      allRegions.map((region) => [region.id, region]),
    );
    if (!isWithinRegion(current.regionId, actor.regionId, regionsById)) {
      return "not_found";
    }
    if (current.status === "dibatalkan") {
      return "already_cancelled";
    }
    if (current.paidRupiah > 0) {
      return "has_payment";
    }

    await transaction
      .update(bills)
      .set({ status: "dibatalkan" })
      .where(eq(bills.id, current.id));
    await transaction.insert(auditLogs).values({
      actorId: actor.id,
      action: "bill.cancel",
      entityType: "bill",
      entityId: current.id,
      before: {
        documentNumber: current.documentNumber,
        period: current.period,
        amountRupiah: current.amountRupiah,
        status: current.status,
      },
      after: { status: "dibatalkan" },
    });

    const [customer] = await transaction
      .select({ residentUserId: customers.residentUserId })
      .from(customers)
      .where(eq(customers.id, current.customerId))
      .limit(1);
    if (customer?.residentUserId) {
      await transaction.insert(notifications).values({
        recipientId: customer.residentUserId,
        title: "Tagihan dibatalkan",
        message: `Tagihan ${current.documentNumber ?? ""} telah dibatalkan.`,
        entityType: "bill",
        entityId: current.id,
      });
    }

    return "cancelled";
  });
}
