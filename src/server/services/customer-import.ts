import { randomUUID } from "node:crypto";
import { inArray, sql } from "drizzle-orm";
import { PostgresError } from "postgres";
import { db } from "@/db";
import {
  auditLogs,
  authUser,
  customerCategories,
  customers,
  regions,
} from "@/db/schema";
import {
  type CustomerImportCandidate,
  type CustomerImportError,
} from "@/lib/customer-import-schemas";
import { customerCodePrefix } from "@/lib/code-prefixes";
import { assertCanAccess, type AccessActor } from "@/lib/access-control";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

type ResolvedCandidate = {
  candidate: CustomerImportCandidate;
  region: { id: string; code: string };
  category: { id: string };
  residentUserId: string | null;
};

function toErrorsByRow(
  candidates: CustomerImportCandidate[],
): Map<number, Set<string>> {
  const errors = new Map<number, Set<string>>();
  const rowsByEmail = new Map<string, number[]>();

  for (const candidate of candidates) {
    const email = candidate.values.residentEmail;
    if (!email) {
      continue;
    }

    const rows = rowsByEmail.get(email) ?? [];
    rows.push(candidate.row);
    rowsByEmail.set(email, rows);
  }

  for (const rows of rowsByEmail.values()) {
    if (rows.length > 1) {
      for (const row of rows) {
        const messages = errors.get(row) ?? new Set<string>();
        messages.add("Email warga dipakai lebih dari satu baris.");
        errors.set(row, messages);
      }
    }
  }

  return errors;
}

async function resolveCandidates(
  transaction: Transaction,
  candidates: CustomerImportCandidate[],
): Promise<{ rows: ResolvedCandidate[]; errors: CustomerImportError[] }> {
  const errorsByRow = toErrorsByRow(candidates);
  const regionCodes = [
    ...new Set(candidates.map(({ values }) => values.regionCode)),
  ];
  const categoryNames = [
    ...new Set(
      candidates.map(({ values }) => values.categoryName.toLowerCase()),
    ),
  ];
  const residentEmails = [
    ...new Set(
      candidates.flatMap(({ values }) =>
        values.residentEmail ? [values.residentEmail] : [],
      ),
    ),
  ];

  const regionRows =
    regionCodes.length > 0
      ? await transaction
          .select({ id: regions.id, code: regions.code })
          .from(regions)
          .where(inArray(regions.code, regionCodes))
          .for("key share")
      : [];
  const regionByCode = new Map(
    regionRows.map((region) => [region.code, region]),
  );

  const categoryRows =
    categoryNames.length > 0
      ? await transaction
          .select({ id: customerCategories.id, name: customerCategories.name })
          .from(customerCategories)
          .where(
            inArray(
              sql<string>`lower(${customerCategories.name})`,
              categoryNames,
            ),
          )
          .for("key share")
      : [];
  const categoryByName = new Map(
    categoryRows.map((category) => [category.name.toLowerCase(), category]),
  );

  const residentRows =
    residentEmails.length > 0
      ? await transaction
          .select({
            id: authUser.id,
            email: authUser.email,
            role: authUser.role,
            isActive: authUser.isActive,
          })
          .from(authUser)
          .where(inArray(sql<string>`lower(${authUser.email})`, residentEmails))
          .for("update")
      : [];
  const residentsByEmail = new Map<string, typeof residentRows>();
  for (const resident of residentRows) {
    const email = resident.email.toLowerCase();
    const matches = residentsByEmail.get(email) ?? [];
    matches.push(resident);
    residentsByEmail.set(email, matches);
  }
  const residentIds = residentRows.map(({ id }) => id);
  const linkedRows =
    residentIds.length > 0
      ? await transaction
          .select({ residentUserId: customers.residentUserId })
          .from(customers)
          .where(inArray(customers.residentUserId, residentIds))
      : [];
  const linkedResidentIds = new Set(
    linkedRows.flatMap(({ residentUserId }) =>
      residentUserId ? [residentUserId] : [],
    ),
  );

  const resolvedRows: ResolvedCandidate[] = [];
  for (const candidate of candidates) {
    const messages = errorsByRow.get(candidate.row) ?? new Set<string>();
    const region = regionByCode.get(candidate.values.regionCode);
    const category = categoryByName.get(
      candidate.values.categoryName.toLowerCase(),
    );
    if (!region) {
      messages.add(
        `Kode wilayah ${candidate.values.regionCode} tidak ditemukan.`,
      );
    }
    if (!category) {
      messages.add(
        `Kategori ${candidate.values.categoryName} tidak ditemukan.`,
      );
    }

    let residentUserId: string | null = null;
    const residentEmail = candidate.values.residentEmail;
    if (residentEmail) {
      const matches = residentsByEmail.get(residentEmail) ?? [];
      const resident = matches.length === 1 ? matches[0] : undefined;
      if (!resident || resident.role !== "warga" || !resident.isActive) {
        messages.add(
          `Akun warga ${residentEmail} tidak ditemukan atau tidak aktif.`,
        );
      } else if (linkedResidentIds.has(resident.id)) {
        messages.add(`Akun warga ${residentEmail} sudah tertaut.`);
      } else {
        residentUserId = resident.id;
      }
    }

    if (messages.size > 0) {
      errorsByRow.set(candidate.row, messages);
      continue;
    }
    if (!region || !category) {
      throw new Error("Referensi impor pelanggan tidak lengkap.");
    }

    resolvedRows.push({
      candidate,
      region,
      category,
      residentUserId,
    });
  }

  const errors = [...errorsByRow.entries()]
    .sort(([left], [right]) => left - right)
    .map(([row, messages]) => ({ row, messages: [...messages] }));

  return { rows: resolvedRows, errors };
}

export async function validateCustomerImport(
  actor: AccessActor,
  candidates: CustomerImportCandidate[],
): Promise<CustomerImportError[]> {
  assertCanAccess(actor, "customers.manage");
  if (candidates.length === 0) {
    return [];
  }

  return db.transaction(async (transaction) => {
    const result = await resolveCandidates(transaction, candidates);
    return result.errors;
  });
}

export type ImportCustomersResult =
  | { status: "created"; createdCount: number }
  | { status: "invalid"; errors: CustomerImportError[] }
  | { status: "code_exhausted" };

export async function importCustomers(
  actor: AccessActor,
  candidates: CustomerImportCandidate[],
): Promise<ImportCustomersResult> {
  assertCanAccess(actor, "customers.manage");

  try {
    return await db.transaction(async (transaction) => {
      const validation = await resolveCandidates(transaction, candidates);
      if (validation.errors.length > 0) {
        return { status: "invalid", errors: validation.errors };
      }
      if (validation.rows.length === 0) {
        return { status: "invalid", errors: [] };
      }

      const sequenceRows = await transaction.execute(
        sql`select nextval('customer_code_sequence') as serial from generate_series(1, ${validation.rows.length})`,
      );
      const serials = sequenceRows.map((row) => Number(row.serial));
      if (
        serials.length !== validation.rows.length ||
        serials.some(
          (serial) => !Number.isSafeInteger(serial) || serial > 999999,
        )
      ) {
        return { status: "code_exhausted" };
      }

      const customerRows = validation.rows.map((resolved, index) => {
        const { candidate, region, category, residentUserId } = resolved;
        const serial = serials[index];
        if (serial === undefined) {
          throw new Error("Nomor urut kode pelanggan tidak tersedia.");
        }

        return {
          id: randomUUID(),
          code: `${customerCodePrefix}${region.code}-${serial.toString().padStart(6, "0")}`,
          name: candidate.values.name,
          nationalId: candidate.values.nationalId,
          phone: candidate.values.phone,
          address: candidate.values.address,
          regionId: region.id,
          categoryId: category.id,
          serviceStartDate: candidate.values.serviceStartDate,
          status: candidate.values.status,
          serviceStoppedOn: candidate.values.serviceStoppedOn,
          residentUserId,
        };
      });

      for (let offset = 0; offset < customerRows.length; offset += 500) {
        await transaction
          .insert(customers)
          .values(customerRows.slice(offset, offset + 500));
      }

      const auditRows = customerRows.map((customer) => ({
        actorId: actor.id,
        action: "customer.create",
        entityType: "customer",
        entityId: customer.id,
        after: {
          code: customer.code,
          regionId: customer.regionId,
          categoryId: customer.categoryId,
          serviceStartDate: customer.serviceStartDate,
          status: customer.status,
          serviceStoppedOn: customer.serviceStoppedOn,
          residentUserId: customer.residentUserId,
        },
      }));
      for (let offset = 0; offset < auditRows.length; offset += 500) {
        await transaction
          .insert(auditLogs)
          .values(auditRows.slice(offset, offset + 500));
      }

      return { status: "created", createdCount: customerRows.length };
    });
  } catch (error) {
    if (error instanceof PostgresError && error.code === "2200H") {
      return { status: "code_exhausted" };
    }
    throw error;
  }
}
