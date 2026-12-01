import { z } from "zod";
import { tariffStatuses } from "@/db/schema/tariffs";

const positiveRupiahSchema = z
  .number()
  .int("Tarif harus berupa bilangan Rupiah tanpa desimal.")
  .positive("Tarif harus lebih besar dari nol.")
  .max(2_147_483_647, "Tarif melebihi batas nilai yang dapat disimpan.");

export const createTariffProposalSchema = z.object({
  categoryId: z.uuid(),
  regionId: z.uuid().nullable(),
  amountRupiah: positiveRupiahSchema,
  effectiveFrom: z.iso.date(),
  legalBasis: z.string().trim().min(1).max(255),
});

export const decideTariffSchema = z.object({
  id: z.uuid(),
  status: z.enum(["disetujui", "ditolak"]),
  reason: z.string().trim().min(1).max(1000),
});

export const tariffDtoSchema = z.object({
  id: z.uuid(),
  categoryId: z.string(),
  categoryName: z.string(),
  regionId: z.string().nullable(),
  regionName: z.string().nullable(),
  amountRupiah: positiveRupiahSchema,
  effectiveFrom: z.iso.date(),
  legalBasis: z.string(),
  status: z.enum(tariffStatuses),
  proposedBy: z.string(),
  proposedAt: z.iso.datetime(),
  decidedBy: z.string().nullable(),
  decisionReason: z.string().nullable(),
  decidedAt: z.iso.datetime().nullable(),
});

export type CreateTariffProposalInput = z.infer<
  typeof createTariffProposalSchema
>;
export type DecideTariffInput = z.infer<typeof decideTariffSchema>;
export type TariffDto = z.infer<typeof tariffDtoSchema>;
