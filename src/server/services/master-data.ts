import { randomUUID } from "node:crypto";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { PostgresError } from "postgres";
import { db } from "@/db";
import {
  auditLogs,
  authUser,
  customerCategories,
  customers,
  regions,
} from "@/db/schema";
import { assertCanAccess, type AccessActor } from "@/lib/access-control";
import type {
  CategoryDto,
  CreateCategoryInput,
  CreateRegionInput,
  RegionDto,
  UpdateCategoryInput,
  UpdateRegionInput,
} from "@/lib/master-data-schemas";

type CreateRegionResult =
  | { status: "saved"; region: RegionDto }
  | { status: "conflict" }
  | { status: "invalid_parent" };

type UpdateRegionResult =
  | { status: "saved"; region: RegionDto }
  | { status: "unchanged"; region: RegionDto }
  | { status: "invalid_parent" }
  | { status: "not_found" };

type RegionDeleteResult =
  | { status: "deleted" }
  | { status: "not_found" }
  | { status: "has_children" }
  | { status: "assigned_to_user" }
  | { status: "assigned_to_customer" };

type CreateCategoryResult =
  { status: "saved"; category: CategoryDto } | { status: "conflict" };

type UpdateCategoryResult =
  | { status: "saved"; category: CategoryDto }
  | { status: "unchanged"; category: CategoryDto }
  | { status: "conflict" }
  | { status: "not_found" };

type CategoryDeleteResult =
  | { status: "deleted" }
  | { status: "not_found" }
  | { status: "assigned_to_customer" };

export async function listRegions(actor: AccessActor): Promise<RegionDto[]> {
  assertCanAccess(actor, "regions.manage");

  return db
    .select({
      id: regions.id,
      code: regions.code,
      name: regions.name,
      level: regions.level,
      parentId: regions.parentId,
    })
    .from(regions)
    .orderBy(asc(regions.level), asc(regions.code));
}

export async function listCategories(
  actor: AccessActor,
): Promise<CategoryDto[]> {
  assertCanAccess(actor, "categories.manage");

  return db
    .select({
      id: customerCategories.id,
      name: customerCategories.name,
    })
    .from(customerCategories)
    .orderBy(asc(customerCategories.name));
}

export async function createRegion(
  actor: AccessActor,
  input: CreateRegionInput,
): Promise<CreateRegionResult> {
  assertCanAccess(actor, "regions.manage");

  return db.transaction(async (transaction) => {
    if (!(await hasValidParent(transaction, input.level, input.parentId))) {
      return { status: "invalid_parent" };
    }

    const id = randomUUID();
    const [region] = await transaction
      .insert(regions)
      .values({
        id,
        code: input.code,
        name: input.name,
        level: input.level,
        parentId: input.parentId,
      })
      .onConflictDoNothing()
      .returning({
        id: regions.id,
        code: regions.code,
        name: regions.name,
        level: regions.level,
        parentId: regions.parentId,
      });

    if (!region) {
      return { status: "conflict" };
    }

    await transaction.insert(auditLogs).values({
      actorId: actor.id,
      action: "region.create",
      entityType: "region",
      entityId: id,
      after: region,
    });

    return { status: "saved", region };
  });
}

export async function updateRegion(
  actor: AccessActor,
  input: UpdateRegionInput,
): Promise<UpdateRegionResult> {
  assertCanAccess(actor, "regions.manage");

  return db.transaction(async (transaction) => {
    const [current] = await transaction
      .select({
        id: regions.id,
        code: regions.code,
        name: regions.name,
        level: regions.level,
        parentId: regions.parentId,
      })
      .from(regions)
      .where(eq(regions.id, input.id))
      .for("update")
      .limit(1);

    if (!current) {
      return { status: "not_found" };
    }

    const nextParentId =
      input.parentId === undefined ? current.parentId : input.parentId;
    const nextName = input.name ?? current.name;

    if (
      !(await hasValidParent(
        transaction,
        current.level,
        nextParentId,
        current.id,
      ))
    ) {
      return { status: "invalid_parent" };
    }

    if (nextParentId === current.parentId && nextName === current.name) {
      return { status: "unchanged", region: current };
    }

    const [region] = await transaction
      .update(regions)
      .set({
        name: nextName,
        parentId: nextParentId,
        updatedAt: new Date(),
      })
      .where(eq(regions.id, current.id))
      .returning({
        id: regions.id,
        code: regions.code,
        name: regions.name,
        level: regions.level,
        parentId: regions.parentId,
      });

    if (!region) {
      return { status: "not_found" };
    }

    await transaction.insert(auditLogs).values({
      actorId: actor.id,
      action: "region.update",
      entityType: "region",
      entityId: current.id,
      before: current,
      after: region,
    });

    return { status: "saved", region };
  });
}

export async function deleteRegion(
  actor: AccessActor,
  id: string,
): Promise<RegionDeleteResult> {
  assertCanAccess(actor, "regions.manage");

  return db.transaction(async (transaction) => {
    const [current] = await transaction
      .select({
        id: regions.id,
        code: regions.code,
        name: regions.name,
        level: regions.level,
        parentId: regions.parentId,
      })
      .from(regions)
      .where(eq(regions.id, id))
      .for("update")
      .limit(1);

    if (!current) {
      return { status: "not_found" };
    }

    const [child] = await transaction
      .select({ id: regions.id })
      .from(regions)
      .where(eq(regions.parentId, id))
      .limit(1);
    if (child) {
      return { status: "has_children" };
    }

    const [assignedUser] = await transaction
      .select({ id: authUser.id })
      .from(authUser)
      .where(eq(authUser.regionId, id))
      .limit(1);
    if (assignedUser) {
      return { status: "assigned_to_user" };
    }

    const [assignedCustomer] = await transaction
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.regionId, id))
      .limit(1);
    if (assignedCustomer) {
      return { status: "assigned_to_customer" };
    }

    await transaction.delete(regions).where(eq(regions.id, id));
    await transaction.insert(auditLogs).values({
      actorId: actor.id,
      action: "region.delete",
      entityType: "region",
      entityId: current.id,
      before: current,
    });

    return { status: "deleted" };
  });
}

export async function createCategory(
  actor: AccessActor,
  input: CreateCategoryInput,
): Promise<CreateCategoryResult> {
  assertCanAccess(actor, "categories.manage");

  return db.transaction(async (transaction) => {
    const id = randomUUID();
    const [category] = await transaction
      .insert(customerCategories)
      .values({ id, name: input.name })
      .onConflictDoNothing()
      .returning({
        id: customerCategories.id,
        name: customerCategories.name,
      });

    if (!category) {
      return { status: "conflict" };
    }

    await transaction.insert(auditLogs).values({
      actorId: actor.id,
      action: "category.create",
      entityType: "customer_category",
      entityId: id,
      after: category,
    });

    return { status: "saved", category };
  });
}

export async function updateCategory(
  actor: AccessActor,
  input: UpdateCategoryInput,
): Promise<UpdateCategoryResult> {
  assertCanAccess(actor, "categories.manage");

  try {
    return await db.transaction(async (transaction) => {
      const [current] = await transaction
        .select({
          id: customerCategories.id,
          name: customerCategories.name,
        })
        .from(customerCategories)
        .where(eq(customerCategories.id, input.id))
        .for("update")
        .limit(1);

      if (!current) {
        return { status: "not_found" };
      }

      if (current.name === input.name) {
        return { status: "unchanged", category: current };
      }

      const [duplicate] = await transaction
        .select({ id: customerCategories.id })
        .from(customerCategories)
        .where(
          and(
            sql`lower(${customerCategories.name}) = lower(${input.name})`,
            ne(customerCategories.id, current.id),
          ),
        )
        .limit(1);
      if (duplicate) {
        return { status: "conflict" };
      }

      const [category] = await transaction
        .update(customerCategories)
        .set({ name: input.name, updatedAt: new Date() })
        .where(eq(customerCategories.id, current.id))
        .returning({
          id: customerCategories.id,
          name: customerCategories.name,
        });

      if (!category) {
        return { status: "not_found" };
      }

      await transaction.insert(auditLogs).values({
        actorId: actor.id,
        action: "category.update",
        entityType: "customer_category",
        entityId: current.id,
        before: current,
        after: category,
      });

      return { status: "saved", category };
    });
  } catch (error) {
    if (error instanceof PostgresError && error.code === "23505") {
      return { status: "conflict" };
    }
    throw error;
  }
}

export async function deleteCategory(
  actor: AccessActor,
  id: string,
): Promise<CategoryDeleteResult> {
  assertCanAccess(actor, "categories.manage");

  return db.transaction(async (transaction) => {
    const [current] = await transaction
      .select({
        id: customerCategories.id,
        name: customerCategories.name,
      })
      .from(customerCategories)
      .where(eq(customerCategories.id, id))
      .for("update")
      .limit(1);

    if (!current) {
      return { status: "not_found" };
    }

    const [assignedCustomer] = await transaction
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.categoryId, id))
      .limit(1);
    if (assignedCustomer) {
      return { status: "assigned_to_customer" };
    }

    await transaction
      .delete(customerCategories)
      .where(eq(customerCategories.id, id));

    await transaction.insert(auditLogs).values({
      actorId: actor.id,
      action: "category.delete",
      entityType: "customer_category",
      entityId: current.id,
      before: current,
    });

    return { status: "deleted" };
  });
}

async function hasValidParent(
  transaction: Parameters<Parameters<typeof db.transaction>[0]>[0],
  level: "rw" | "rt" | "blok",
  parentId: string | null,
  childId?: string,
): Promise<boolean> {
  if (level === "rw") {
    return parentId === null;
  }
  if (!parentId || parentId === childId) {
    return false;
  }

  const expectedLevel = level === "rt" ? "rw" : "rt";
  const [parent] = await transaction
    .select({ level: regions.level })
    .from(regions)
    .where(eq(regions.id, parentId))
    .limit(1);

  return parent?.level === expectedLevel;
}
