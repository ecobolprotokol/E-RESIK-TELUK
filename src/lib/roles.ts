import { z } from "zod";

export const applicationRoles = [
  "pelindung",
  "ketua",
  "sekretaris",
  "bendahara",
  "seksi_iuran",
  "seksi_operasional",
  "seksi_penyuluhan",
  "warga",
] as const;

export const applicationRoleSchema = z.enum(applicationRoles);

export type ApplicationRole = z.infer<typeof applicationRoleSchema>;
