import { z } from "zod";

export const monthlyPeriodSchema = z
  .string()
  .regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/)
  .refine((period) => Number(period.slice(0, 4)) > 0);

export const billGenerationSchema = z.object({
  mode: z.enum(["preview", "generate"]),
  period: monthlyPeriodSchema,
  regionId: z.uuid(),
});

export const billDtoSchema = z.object({
  id: z.uuid(),
  documentNumber: z.string(),
  customerId: z.string(),
  customerCode: z.string(),
  customerName: z.string(),
  customerAddress: z.string(),
  regionId: z.string(),
  regionName: z.string(),
  categoryName: z.string(),
  period: monthlyPeriodSchema,
  dueDate: z.iso.date(),
  amountRupiah: z.number().int().positive(),
  lateFeeRupiah: z.number().int().nonnegative(),
  paidRupiah: z.number().int().nonnegative(),
  remainingRupiah: z.number().int().nonnegative(),
  status: z.enum(["draf", "terbit", "sebagian", "lunas", "dibatalkan"]),
  issuedAt: z.string().nullable(),
});

export const billGenerationSummarySchema = z.object({
  status: z.enum([
    "ready",
    "generated",
    "invalid_period",
    "invalid_region",
    "missing_tariff",
    "number_exhausted",
  ]),
  period: monthlyPeriodSchema,
  newBillsCount: z.number().int().nonnegative(),
  totalRupiah: z.number().int().nonnegative(),
  alreadyGeneratedCount: z.number().int().nonnegative(),
  missingTariffCustomerCodes: z.array(z.string()),
  bills: z.array(billDtoSchema),
});

export type BillGenerationInput = z.infer<typeof billGenerationSchema>;
export type BillDto = z.infer<typeof billDtoSchema>;
