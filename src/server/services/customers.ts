import { randomUUID } from "node:crypto";
import { and, asc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { PostgresError } from "postgres";
import { db } from "@/db";
import {
  auditLogs,
  authUser,
  customerCategories,
  customers,
  regions,
} from "@/db/schema";
import { customerCodePrefix } from "@/lib/code-prefixes";
import { assertCanAccess, type AccessActor } from "@/lib/access-control";
import type {
  CreateCustomerInput,
  CustomerDto,
  ResidentAccountOption,
  UpdateCustomerInput,
} from "@/lib/customer-schemas";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type CreateCustomerResult =
  | { status: "created"; customer: CustomerDto }
  | { status: "invalid_region" }
  | { status: "invalid_category" }
  | { status: "invalid_resident" }
  | { status: "resident_already_linked" }
  | { status: "code_exhausted" };

export type UpdateCustomerResult =
  | { status: "updated"; customer: CustomerDto }
  | { status: "unchanged"; customer: CustomerDto }
  | { status: "not_found" }
  | { status: "invalid_region" }
  | { status: "invalid_category" }
  | { status: "invalid_resident" }
  | { status: "resident_already_linked" };

const customerSelection = {
  id: customers.id,
  code: customers.code,
  name: customers.name,
  nationalId: customers.nationalId,
  phone: customers.phone,
  address: customers.address,
  regionId: customers.regionId,
  regionName: regions.name,
  regionCode: regions.code,
  categoryId: customers.categoryId,
  categoryName: customerCategories.name,
  serviceStartDate: customers.serviceStartDate,
  status: customers.status,
  serviceStoppedOn: customers.serviceStoppedOn,
  residentUserId: customers.residentUserId,
  residentName: authUser.name,
  residentEmail: authUser.email,
};

function customerQuery(source: typeof db | Transaction) {
  return source
    .select(customerSelection)
    .from(customers)
    .innerJoin(regions, eq(customers.regionId, regions.id))
    .innerJoin(
      customerCategories,
      eq(customers.categoryId, customerCategories.id),
    )
    .leftJoin(authUser, eq(customers.residentUserId, authUser.id));
}

async function getCustomerById(
  transaction: Transaction,
  id: string,
): Promise<CustomerDto | undefined> {
  const [customer] = await customerQuery(transaction)
    .where(eq(customers.id, id))
    .limit(1);
  return customer;
}

export async function listCustomers(
  actor: AccessActor,
  searchTerm: string,
): Promise<CustomerDto[]> {
  assertCanAccess(actor, "customers.manage");

  const search = searchTerm.trim();
  const searchCondition = search
    ? or(
        ilike(customers.name, `%${search}%`),
        ilike(customers.code, `%${search}%`),
        ilike(customers.address, `%${search}%`),
        ilike(customers.nationalId, `%${search}%`),
      )
    : undefined;

  return customerQuery(db)
    .where(searchCondition)
    .orderBy(asc(customers.name), asc(customers.code));
}

export async function listLinkableResidentAccounts(
  actor: AccessActor,
  currentCustomerId?: string,
): Promise<ResidentAccountOption[]> {
  assertCanAccess(actor, "customers.manage");

  const canLinkToCustomer = currentCustomerId
    ? or(isNull(customers.id), eq(customers.id, currentCustomerId))
    : isNull(customers.id);
  const activeOrCurrentResident = currentCustomerId
    ? or(eq(authUser.isActive, true), eq(customers.id, currentCustomerId))
    : eq(authUser.isActive, true);

  return db
    .select({
      id: authUser.id,
      name: authUser.name,
      email: authUser.email,
    })
    .from(authUser)
    .leftJoin(customers, eq(customers.residentUserId, authUser.id))
    .where(
      and(
        eq(authUser.role, "warga"),
        canLinkToCustomer,
        activeOrCurrentResident,
      ),
    )
    .orderBy(asc(authUser.name), asc(authUser.email));
}

async function selectReferences(
  transaction: Transaction,
  regionId: string,
  categoryId: string,
): Promise<
  | {
      status: "valid";
      region: { id: string; code: string };
      category: { id: string };
    }
  | { status: "invalid_region" }
  | { status: "invalid_category" }
> {
  const [region] = await transaction
    .select({ id: regions.id, code: regions.code })
    .from(regions)
    .where(eq(regions.id, regionId))
    .for("key share")
    .limit(1);
  if (!region) {
    return { status: "invalid_region" };
  }

  const [category] = await transaction
    .select({ id: customerCategories.id })
    .from(customerCategories)
    .where(eq(customerCategories.id, categoryId))
    .for("key share")
    .limit(1);
  if (!category) {
    return { status: "invalid_category" };
  }

  return { status: "valid", region, category };
}

async function validateResidentLink(
  transaction: Transaction,
  residentUserId: string,
  customerId?: string,
): Promise<
  | { status: "valid"; resident: { id: string; name: string; email: string } }
  | { status: "invalid_resident" }
  | { status: "resident_already_linked" }
> {
  const [resident] = await transaction
    .select({
      id: authUser.id,
      name: authUser.name,
      email: authUser.email,
      role: authUser.role,
      isActive: authUser.isActive,
    })
    .from(authUser)
    .where(eq(authUser.id, residentUserId))
    .for("update")
    .limit(1);
  if (!resident || resident.role !== "warga" || !resident.isActive) {
    return { status: "invalid_resident" };
  }

  const [existingLink] = await transaction
    .select({ id: customers.id })
    .from(customers)
    .where(
      and(
        eq(customers.residentUserId, residentUserId),
        customerId ? sql`${customers.id} <> ${customerId}` : undefined,
      ),
    )
    .limit(1);
  if (existingLink) {
    return { status: "resident_already_linked" };
  }

  return {
    status: "valid",
    resident: {
      id: resident.id,
      name: resident.name,
      email: resident.email,
    },
  };
}

function toCustomerAuditState(customer: CustomerDto) {
  return {
    code: customer.code,
    regionId: customer.regionId,
    categoryId: customer.categoryId,
    serviceStartDate: customer.serviceStartDate,
    status: customer.status,
    serviceStoppedOn: customer.serviceStoppedOn,
    residentUserId: customer.residentUserId,
  };
}

export async function createCustomer(
  actor: AccessActor,
  input: CreateCustomerInput,
): Promise<CreateCustomerResult> {
  assertCanAccess(actor, "customers.manage");

  try {
    return await db.transaction(async (transaction) => {
      const references = await selectReferences(
        transaction,
        input.regionId,
        input.categoryId,
      );
      if (references.status !== "valid") {
        return references;
      }

      let resident: { id: string; name: string; email: string } | undefined;
      if (input.residentUserId) {
        const link = await validateResidentLink(
          transaction,
          input.residentUserId,
        );
        if (link.status !== "valid") {
          return link;
        }
        resident = link.resident;
      }

      const [sequenceRow] = await transaction.execute(
        sql`select nextval('customer_code_sequence') as serial`,
      );
      const serial = Number(sequenceRow?.serial);
      if (!Number.isSafeInteger(serial)) {
        throw new Error("Nomor urut kode pelanggan tidak valid.");
      }
      if (serial > 999999) {
        return { status: "code_exhausted" };
      }

      const id = randomUUID();
      const code = `${customerCodePrefix}${references.region.code}-${serial.toString().padStart(6, "0")}`;
      await transaction.insert(customers).values({
        id,
        code,
        name: input.name,
        nationalId: input.nationalId,
        phone: input.phone,
        address: input.address,
        regionId: references.region.id,
        categoryId: references.category.id,
        serviceStartDate: input.serviceStartDate,
        status: input.status,
        serviceStoppedOn: input.serviceStoppedOn,
        residentUserId: resident?.id ?? null,
      });

      const [customer] = await customerQuery(transaction)
        .where(eq(customers.id, id))
        .limit(1);
      if (!customer) {
        throw new Error("Pelanggan yang baru dibuat tidak ditemukan.");
      }

      await transaction.insert(auditLogs).values({
        actorId: actor.id,
        action: "customer.create",
        entityType: "customer",
        entityId: customer.id,
        after: toCustomerAuditState(customer),
      });

      return { status: "created", customer };
    });
  } catch (error) {
    if (error instanceof PostgresError && error.code === "2200H") {
      return { status: "code_exhausted" };
    }
    throw error;
  }
}

export async function updateCustomer(
  actor: AccessActor,
  input: UpdateCustomerInput,
): Promise<UpdateCustomerResult> {
  assertCanAccess(actor, "customers.manage");

  return db.transaction(async (transaction) => {
    const [current] = await transaction
      .select({
        id: customers.id,
        code: customers.code,
        name: customers.name,
        nationalId: customers.nationalId,
        phone: customers.phone,
        address: customers.address,
        regionId: customers.regionId,
        categoryId: customers.categoryId,
        serviceStartDate: customers.serviceStartDate,
        status: customers.status,
        serviceStoppedOn: customers.serviceStoppedOn,
        residentUserId: customers.residentUserId,
      })
      .from(customers)
      .where(eq(customers.id, input.id))
      .for("update")
      .limit(1);

    if (!current) {
      return { status: "not_found" };
    }

    const references = await selectReferences(
      transaction,
      input.regionId,
      input.categoryId,
    );
    if (references.status !== "valid") {
      return references;
    }

    let resident: { id: string; name: string; email: string } | undefined;
    if (input.residentUserId) {
      if (input.residentUserId !== current.residentUserId) {
        const link = await validateResidentLink(
          transaction,
          input.residentUserId,
          current.id,
        );
        if (link.status !== "valid") {
          return link;
        }
        resident = link.resident;
      } else {
        const [currentResident] = await transaction
          .select({
            id: authUser.id,
            name: authUser.name,
            email: authUser.email,
          })
          .from(authUser)
          .where(eq(authUser.id, input.residentUserId))
          .limit(1);
        resident = currentResident;
      }
    }

    const changed =
      current.name !== input.name ||
      current.nationalId !== input.nationalId ||
      current.phone !== input.phone ||
      current.address !== input.address ||
      current.regionId !== input.regionId ||
      current.categoryId !== input.categoryId ||
      current.serviceStartDate !== input.serviceStartDate ||
      current.status !== input.status ||
      current.serviceStoppedOn !== input.serviceStoppedOn ||
      current.residentUserId !== input.residentUserId;

    if (!changed) {
      const customer = await getCustomerById(transaction, current.id);
      if (!customer) {
        throw new Error("Pelanggan yang sedang diperbarui tidak ditemukan.");
      }
      return { status: "unchanged", customer };
    }

    await transaction
      .update(customers)
      .set({
        name: input.name,
        nationalId: input.nationalId,
        phone: input.phone,
        address: input.address,
        regionId: input.regionId,
        categoryId: input.categoryId,
        serviceStartDate: input.serviceStartDate,
        status: input.status,
        serviceStoppedOn: input.serviceStoppedOn,
        residentUserId: resident?.id ?? null,
        updatedAt: new Date(),
      })
      .where(eq(customers.id, current.id));

    const [customer] = await customerQuery(transaction)
      .where(eq(customers.id, current.id))
      .limit(1);
    if (!customer) {
      throw new Error("Pelanggan yang diperbarui tidak ditemukan.");
    }

    await transaction.insert(auditLogs).values({
      actorId: actor.id,
      action: "customer.update",
      entityType: "customer",
      entityId: current.id,
      before: {
        code: current.code,
        regionId: current.regionId,
        categoryId: current.categoryId,
        serviceStartDate: current.serviceStartDate,
        status: current.status,
        serviceStoppedOn: current.serviceStoppedOn,
        residentUserId: current.residentUserId,
      },
      after: toCustomerAuditState(customer),
    });

    return { status: "updated", customer };
  });
}
