import { z } from "zod";
import { regionLevels } from "./region-levels";

const regionNameSchema = z.string().trim().min(1).max(255);
const regionCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9]+$/, "Kode wilayah hanya boleh berisi huruf dan angka.")
  .transform((code) => code.toUpperCase());
const regionLevelSchema = z.enum(regionLevels);

export const createRegionSchema = z
  .object({
    code: regionCodeSchema,
    name: regionNameSchema,
    level: regionLevelSchema,
    parentId: z.uuid().nullable(),
  })
  .superRefine(({ level, parentId }, context) => {
    if (level === "rw" && parentId !== null) {
      context.addIssue({
        code: "custom",
        path: ["parentId"],
        message: "Wilayah RW tidak memiliki wilayah induk.",
      });
    } else if (level !== "rw" && parentId === null) {
      context.addIssue({
        code: "custom",
        path: ["parentId"],
        message: "Wilayah RT dan blok harus memiliki wilayah induk.",
      });
    }
  });

export const updateRegionSchema = z
  .object({
    id: z.uuid(),
    name: regionNameSchema.optional(),
    parentId: z.uuid().nullable().optional(),
  })
  .refine(
    ({ name, parentId }) => name !== undefined || parentId !== undefined,
    "Pilih perubahan wilayah yang akan disimpan.",
  );

export const createCategorySchema = z.object({
  name: regionNameSchema,
});

export const updateCategorySchema = z.object({
  id: z.uuid(),
  name: regionNameSchema,
});

export const deleteMasterDataSchema = z.object({
  id: z.uuid(),
});

export const regionDtoSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  level: regionLevelSchema,
  parentId: z.string().nullable(),
});

export const categoryDtoSchema = z.object({
  id: z.uuid(),
  name: z.string(),
});

export type CreateRegionInput = z.infer<typeof createRegionSchema>;
export type UpdateRegionInput = z.infer<typeof updateRegionSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type RegionDto = z.infer<typeof regionDtoSchema>;
export type CategoryDto = z.infer<typeof categoryDtoSchema>;
