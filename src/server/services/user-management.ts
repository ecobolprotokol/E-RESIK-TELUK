import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLogs,
  authAccount,
  authSession,
  authUser,
  customers,
  regions,
} from "@/db/schema";
import {
  assertCanAccess,
  roleRequiresRegion,
  type AccessActor,
} from "@/lib/access-control";
import type {
  CreateManagedUserInput,
  ManagedUserDto,
  UpdateManagedUserInput,
} from "@/lib/user-management-schemas";

export type CreateManagedUserResult =
  | { status: "created"; user: ManagedUserDto }
  | { status: "conflict" }
  | { status: "invalid_region" };

export type UpdateManagedUserResult =
  | { status: "updated"; user: ManagedUserDto }
  | { status: "unchanged"; user: ManagedUserDto }
  | { status: "not_found" }
  | { status: "invalid_region" }
  | { status: "self_role_change" }
  | { status: "linked_to_customer" }
  | { status: "region_required" };

export async function listManagedUsers(
  actor: AccessActor,
): Promise<ManagedUserDto[]> {
  assertCanAccess(actor, "users.manage");

  return db
    .select({
      id: authUser.id,
      name: authUser.name,
      email: authUser.email,
      role: authUser.role,
      regionId: authUser.regionId,
      isActive: authUser.isActive,
    })
    .from(authUser)
    .orderBy(asc(authUser.name), asc(authUser.email));
}

export async function createManagedUser(
  actor: AccessActor,
  input: CreateManagedUserInput,
): Promise<CreateManagedUserResult> {
  assertCanAccess(actor, "users.manage");

  const userId = randomUUID();
  const accountId = randomUUID();
  const passwordHash = await hashPassword(input.password);

  return db.transaction(async (transaction) => {
    if (input.regionId) {
      const [region] = await transaction
        .select({ id: regions.id })
        .from(regions)
        .where(eq(regions.id, input.regionId))
        .limit(1);
      if (!region) {
        return { status: "invalid_region" };
      }
    }

    const [user] = await transaction
      .insert(authUser)
      .values({
        id: userId,
        name: input.name,
        email: input.email,
        emailVerified: true,
        role: input.role,
        regionId: input.regionId,
      })
      .onConflictDoNothing({ target: authUser.email })
      .returning({
        id: authUser.id,
        name: authUser.name,
        email: authUser.email,
        role: authUser.role,
        regionId: authUser.regionId,
        isActive: authUser.isActive,
      });

    if (!user) {
      return { status: "conflict" };
    }

    await transaction.insert(authAccount).values({
      id: accountId,
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
    });

    await transaction.insert(auditLogs).values({
      actorId: actor.id,
      action: "user.create",
      entityType: "user",
      entityId: userId,
      after: {
        name: user.name,
        email: user.email,
        role: user.role,
        regionId: user.regionId,
        isActive: user.isActive,
      },
    });

    return { status: "created", user };
  });
}

export async function updateManagedUser(
  actor: AccessActor,
  input: UpdateManagedUserInput,
): Promise<UpdateManagedUserResult> {
  assertCanAccess(actor, "users.manage");

  return db.transaction(async (transaction) => {
    const [current] = await transaction
      .select({
        id: authUser.id,
        name: authUser.name,
        email: authUser.email,
        role: authUser.role,
        regionId: authUser.regionId,
        isActive: authUser.isActive,
      })
      .from(authUser)
      .where(eq(authUser.id, input.userId))
      .for("update")
      .limit(1);

    if (!current) {
      return { status: "not_found" };
    }

    const nextRole = input.role ?? current.role;
    const nextRegionId =
      input.regionId === undefined ? current.regionId : input.regionId || null;
    const nextIsActive = input.isActive ?? current.isActive;

    if (current.id === actor.id && nextRole !== current.role) {
      return { status: "self_role_change" };
    }

    if (current.role === "warga" && nextRole !== "warga") {
      const [linkedCustomer] = await transaction
        .select({ id: customers.id })
        .from(customers)
        .where(eq(customers.residentUserId, current.id))
        .limit(1);
      if (linkedCustomer) {
        return { status: "linked_to_customer" };
      }
    }

    if (roleRequiresRegion(nextRole) && !nextRegionId) {
      return { status: "region_required" };
    }
    if (nextRegionId && nextRegionId !== current.regionId) {
      const [region] = await transaction
        .select({ id: regions.id })
        .from(regions)
        .where(eq(regions.id, nextRegionId))
        .limit(1);
      if (!region) {
        return { status: "invalid_region" };
      }
    }

    const changed =
      nextRole !== current.role ||
      nextRegionId !== current.regionId ||
      nextIsActive !== current.isActive;

    if (!changed) {
      return { status: "unchanged", user: current };
    }

    const [user] = await transaction
      .update(authUser)
      .set({
        role: nextRole,
        regionId: nextRegionId,
        isActive: nextIsActive,
        updatedAt: new Date(),
      })
      .where(eq(authUser.id, current.id))
      .returning({
        id: authUser.id,
        name: authUser.name,
        email: authUser.email,
        role: authUser.role,
        regionId: authUser.regionId,
        isActive: authUser.isActive,
      });

    if (!user) {
      return { status: "not_found" };
    }

    await transaction
      .delete(authSession)
      .where(eq(authSession.userId, current.id));

    const action = !nextIsActive
      ? "user.deactivate"
      : !current.isActive
        ? "user.activate"
        : "user.update";

    await transaction.insert(auditLogs).values({
      actorId: actor.id,
      action,
      entityType: "user",
      entityId: current.id,
      before: {
        role: current.role,
        regionId: current.regionId,
        isActive: current.isActive,
      },
      after: {
        role: user.role,
        regionId: user.regionId,
        isActive: user.isActive,
      },
    });

    return { status: "updated", user };
  });
}
