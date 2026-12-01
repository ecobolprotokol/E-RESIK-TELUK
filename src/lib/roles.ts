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

export const applicationRoleLabels: Record<ApplicationRole, string> = {
  pelindung: "Pelindung",
  ketua: "Ketua",
  sekretaris: "Sekretaris",
  bendahara: "Bendahara",
  seksi_iuran: "Seksi Iuran",
  seksi_operasional: "Seksi Operasional",
  seksi_penyuluhan: "Seksi Penyuluhan dan Kesehatan",
  warga: "Warga",
};
