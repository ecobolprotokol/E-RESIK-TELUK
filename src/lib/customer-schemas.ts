import { z } from "zod";
import { customerStatuses } from "./customer-statuses";

const customerDataShape = {
  name: z.string().trim().min(1).max(255),
  nationalId: z
    .string()
    .trim()
    .regex(/^[0-9]{16}$/, "NIK harus terdiri dari 16 digit.")
    .nullable(),
  phone: z.string().trim().min(1).max(32),
  address: z.string().trim().min(1).max(1000),
  regionId: z.uuid(),
  categoryId: z.uuid(),
  serviceStartDate: z.iso.date(),
  status: z.enum(customerStatuses),
  serviceStoppedOn: z.iso.date().nullable(),
  residentUserId: z.uuid().nullable(),
};

export function validateServiceDates(
  input: {
    serviceStartDate: string;
    status: (typeof customerStatuses)[number];
    serviceStoppedOn: string | null;
  },
  context: z.RefinementCtx,
): void {
  if (input.status === "aktif" && input.serviceStoppedOn !== null) {
    context.addIssue({
      code: "custom",
      path: ["serviceStoppedOn"],
      message: "Pelanggan aktif tidak memiliki tanggal berhenti layanan.",
    });
  } else if (input.status !== "aktif" && input.serviceStoppedOn === null) {
    context.addIssue({
      code: "custom",
      path: ["serviceStoppedOn"],
      message:
        "Tanggal berhenti layanan wajib untuk pelanggan nonaktif atau pindah.",
    });
  }

  if (
    input.serviceStoppedOn !== null &&
    input.serviceStoppedOn < input.serviceStartDate
  ) {
    context.addIssue({
      code: "custom",
      path: ["serviceStoppedOn"],
      message: "Tanggal berhenti layanan tidak boleh sebelum tanggal mulai.",
    });
  }
}

export const createCustomerSchema = z
  .object(customerDataShape)
  .superRefine(validateServiceDates);

export const updateCustomerSchema = z
  .object({
    id: z.uuid(),
    ...customerDataShape,
  })
  .superRefine(validateServiceDates);

export const customerSearchSchema = z.string().trim().max(120);

export const customerDtoSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  nationalId: z.string().nullable(),
  phone: z.string(),
  address: z.string(),
  regionId: z.string(),
  regionName: z.string(),
  regionCode: z.string(),
  categoryId: z.string(),
  categoryName: z.string(),
  serviceStartDate: z.iso.date(),
  status: z.enum(customerStatuses),
  serviceStoppedOn: z.iso.date().nullable(),
  residentUserId: z.string().nullable(),
  residentName: z.string().nullable(),
  residentEmail: z.email().nullable(),
});

export const residentAccountOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CustomerDto = z.infer<typeof customerDtoSchema>;
export type ResidentAccountOption = z.infer<typeof residentAccountOptionSchema>;
