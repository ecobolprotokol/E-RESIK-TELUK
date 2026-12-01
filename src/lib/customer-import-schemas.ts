import { z } from "zod";
import { customerStatuses } from "./customer-statuses";
import { validateServiceDates } from "./customer-schemas";

export const customerImportHeaders = [
  "nama",
  "nik",
  "nomor_hp",
  "alamat",
  "kode_wilayah",
  "nama_kategori",
  "tanggal_mulai_layanan",
  "status",
  "tanggal_berhenti_layanan",
  "email_warga",
] as const;

const optionalNationalIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{16}$/, "NIK harus terdiri dari 16 digit.")
  .or(z.literal(""))
  .transform((value) => (value === "" ? null : value));

const optionalDateSchema = z
  .string()
  .trim()
  .pipe(z.union([z.iso.date(), z.literal("")]))
  .transform((value) => (value === "" ? null : value));

const optionalEmailSchema = z
  .string()
  .trim()
  .email("Email warga tidak valid.")
  .or(z.literal(""))
  .transform((value) => (value === "" ? null : value.toLowerCase()));

export const customerImportRowSchema = z
  .object({
    name: z.string().trim().min(1, "Nama wajib diisi.").max(255),
    nationalId: optionalNationalIdSchema,
    phone: z.string().trim().min(1, "Nomor HP wajib diisi.").max(32),
    address: z.string().trim().min(1, "Alamat wajib diisi.").max(1000),
    regionCode: z
      .string()
      .trim()
      .min(1, "Kode wilayah wajib diisi.")
      .max(32)
      .regex(
        /^[A-Za-z0-9]+$/,
        "Kode wilayah hanya boleh berisi huruf dan angka.",
      )
      .transform((value) => value.toUpperCase()),
    categoryName: z
      .string()
      .trim()
      .min(1, "Nama kategori wajib diisi.")
      .max(255),
    serviceStartDate: z.iso.date(),
    status: z.enum(customerStatuses),
    serviceStoppedOn: optionalDateSchema,
    residentEmail: optionalEmailSchema,
  })
  .superRefine(validateServiceDates);

export const customerImportErrorSchema = z.object({
  row: z.number().int().positive().nullable(),
  messages: z.array(z.string()).min(1),
});

export const customerImportPreviewSchema = z.object({
  totalRows: z.number().int().nonnegative(),
  validRows: z.number().int().nonnegative(),
  errors: z.array(customerImportErrorSchema),
});

export const customerImportResultSchema = z.object({
  createdCount: z.number().int().positive(),
});

export type CustomerImportRow = z.infer<typeof customerImportRowSchema>;
export type CustomerImportCandidate = {
  row: number;
  values: CustomerImportRow;
};
export type CustomerImportError = z.infer<typeof customerImportErrorSchema>;
export type CustomerImportPreview = z.infer<typeof customerImportPreviewSchema>;
