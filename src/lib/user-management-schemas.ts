import { z } from "zod";
import { roleRequiresRegion } from "./access-control";
import { applicationRoleSchema } from "./roles";

const createRegionIdSchema = z
  .string()
  .trim()
  .max(128)
  .nullable()
  .optional()
  .transform((value) => value || null);

const updateRegionIdSchema = z.string().trim().max(128).nullable().optional();

export const createManagedUserSchema = z
  .object({
    name: z.string().trim().min(1).max(255),
    email: z.email().transform((email) => email.toLowerCase()),
    password: z.string().min(12).max(128),
    role: applicationRoleSchema,
    regionId: createRegionIdSchema,
  })
  .superRefine(({ role, regionId }, context) => {
    if (roleRequiresRegion(role) && !regionId) {
      context.addIssue({
        code: "custom",
        path: ["regionId"],
        message: "Peran petugas harus memiliki ID wilayah.",
      });
    }
  });

export const updateManagedUserSchema = z
  .object({
    userId: z.string().trim().min(1).max(255),
    role: applicationRoleSchema.optional(),
    regionId: updateRegionIdSchema,
    isActive: z.boolean().optional(),
  })
  .refine(
    ({ role, regionId, isActive }) =>
      role !== undefined || regionId !== undefined || isActive !== undefined,
    "Pilih perubahan akun yang akan disimpan.",
  );

export const managedUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  role: applicationRoleSchema,
  regionId: z.string().nullable(),
  isActive: z.boolean(),
});

export type CreateManagedUserInput = z.output<typeof createManagedUserSchema>;
export type UpdateManagedUserInput = z.output<typeof updateManagedUserSchema>;
export type ManagedUserDto = z.infer<typeof managedUserSchema>;
