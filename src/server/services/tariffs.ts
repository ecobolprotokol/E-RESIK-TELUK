import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLogs,
  authUser,
  customerCategories,
  notifications,
  regions,
  tariffs,
} from "@/db/schema";
import { assertCanAccess, type AccessActor } from "@/lib/access-control";
import type { CategoryDto, RegionDto } from "@/lib/master-data-schemas";
import type {
  CreateTariffProposalInput,
  DecideTariffInput,
  TariffDto,
} from "@/lib/tariff-schemas";

type CreateTariffProposalResult =
  | { status: "created"; tariffId: string }
  | { status: "duplicate" }
  | { status: "invalid_category" }
  | { status: "invalid_region" }
  | { status: "no_reviewer" };

type DecideTariffResult =
  | { status: "decided" }
  | { status: "not_found" }
  | { status: "already_decided" };

export async function listTariffs(actor: AccessActor): Promise<TariffDto[]> {
  assertCanAccess(actor, "tariffs.read");

  const rows = await db
    .select({
      id: tariffs.id,
      categoryId: tariffs.categoryId,
      categoryName: customerCategories.name,
      regionId: tariffs.regionId,
      regionName: regions.name,
      amountRupiah: tariffs.amountRupiah,
      effectiveFrom: tariffs.effectiveFrom,
      legalBasis: tariffs.legalBasis,
      status: tariffs.status,
      proposedBy: tariffs.proposedBy,
      proposedAt: tariffs.proposedAt,
      decidedBy: tariffs.decidedBy,
      decisionReason: tariffs.decisionReason,
      decidedAt: tariffs.decidedAt,
    })
    .from(tariffs)
    .innerJoin(
      customerCategories,
      eq(tariffs.categoryId, customerCategories.id),
    )
    .leftJoin(regions, eq(tariffs.regionId, regions.id))
    .orderBy(desc(tariffs.effectiveFrom), desc(tariffs.proposedAt));

  return rows.map((row) => ({
    ...row,
    proposedAt: row.proposedAt.toISOString(),
    decidedAt: row.decidedAt?.toISOString() ?? null,
  }));
}

export async function listTariffOptions(
  actor: AccessActor,
): Promise<{ categories: CategoryDto[]; regions: RegionDto[] }> {
  assertCanAccess(actor, "tariffs.read");

  const [categories, regionOptions] = await Promise.all([
    db
      .select({ id: customerCategories.id, name: customerCategories.name })
      .from(customerCategories)
      .orderBy(customerCategories.name),
    db
      .select({
        id: regions.id,
        code: regions.code,
        name: regions.name,
        level: regions.level,
        parentId: regions.parentId,
      })
      .from(regions)
      .orderBy(regions.code),
  ]);

  return { categories, regions: regionOptions };
}

export async function createTariffProposal(
  actor: AccessActor,
  input: CreateTariffProposalInput,
): Promise<CreateTariffProposalResult> {
  assertCanAccess(actor, "tariffs.propose");

  return db.transaction(async (transaction) => {
    const [category] = await transaction
      .select({ id: customerCategories.id })
      .from(customerCategories)
      .where(eq(customerCategories.id, input.categoryId))
      .limit(1);
    if (!category) {
      return { status: "invalid_category" };
    }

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

    const reviewers = await transaction
      .select({ id: authUser.id })
      .from(authUser)
      .where(and(eq(authUser.role, "ketua"), eq(authUser.isActive, true)));
    if (reviewers.length === 0) {
      return { status: "no_reviewer" };
    }

    const id = randomUUID();
    const [tariff] = await transaction
      .insert(tariffs)
      .values({
        id,
        categoryId: input.categoryId,
        regionId: input.regionId,
        amountRupiah: input.amountRupiah,
        effectiveFrom: input.effectiveFrom,
        legalBasis: input.legalBasis,
        proposedBy: actor.id,
      })
      .onConflictDoNothing()
      .returning({
        id: tariffs.id,
        categoryId: tariffs.categoryId,
        regionId: tariffs.regionId,
        amountRupiah: tariffs.amountRupiah,
        effectiveFrom: tariffs.effectiveFrom,
        legalBasis: tariffs.legalBasis,
        status: tariffs.status,
        proposedBy: tariffs.proposedBy,
      });

    if (!tariff) {
      return { status: "duplicate" };
    }

    await transaction.insert(auditLogs).values({
      actorId: actor.id,
      action: "tariff.propose",
      entityType: "tariff",
      entityId: id,
      after: tariff,
    });

    await transaction.insert(notifications).values(
      reviewers.map(({ id: recipientId }) => ({
        recipientId,
        title: "Usulan tarif baru",
        message: "Bendahara mengajukan tarif untuk ditinjau.",
        entityType: "tariff",
        entityId: id,
      })),
    );

    return { status: "created", tariffId: id };
  });
}

export async function decideTariff(
  actor: AccessActor,
  input: DecideTariffInput,
): Promise<DecideTariffResult> {
  assertCanAccess(actor, "tariffs.approve");

  return db.transaction(async (transaction) => {
    const [current] = await transaction
      .select()
      .from(tariffs)
      .where(eq(tariffs.id, input.id))
      .for("update")
      .limit(1);

    if (!current) {
      return { status: "not_found" };
    }
    if (current.status !== "diusulkan") {
      return { status: "already_decided" };
    }

    const decidedAt = new Date();
    const [updated] = await transaction
      .update(tariffs)
      .set({
        status: input.status,
        decidedBy: actor.id,
        decisionReason: input.reason,
        decidedAt,
      })
      .where(eq(tariffs.id, current.id))
      .returning({
        id: tariffs.id,
        categoryId: tariffs.categoryId,
        regionId: tariffs.regionId,
        amountRupiah: tariffs.amountRupiah,
        effectiveFrom: tariffs.effectiveFrom,
        legalBasis: tariffs.legalBasis,
        status: tariffs.status,
        proposedBy: tariffs.proposedBy,
        decidedBy: tariffs.decidedBy,
        decisionReason: tariffs.decisionReason,
        decidedAt: tariffs.decidedAt,
      });

    if (!updated) {
      throw new Error("Keputusan tarif tidak tersimpan.");
    }

    await transaction.insert(auditLogs).values({
      actorId: actor.id,
      action: `tariff.${input.status}`,
      entityType: "tariff",
      entityId: current.id,
      before: current,
      after: updated,
    });

    await transaction.insert(notifications).values({
      recipientId: current.proposedBy,
      title: input.status === "disetujui" ? "Tarif disetujui" : "Tarif ditolak",
      message:
        input.status === "disetujui"
          ? "Ketua menyetujui usulan tarif."
          : "Ketua menolak usulan tarif. Lihat alasan keputusan.",
      entityType: "tariff",
      entityId: current.id,
    });

    return { status: "decided" };
  });
}
