import { z } from "zod";

const environmentSchema = z
  .object({
    DATABASE_URL: z
      .url()
      .refine(
        (value) =>
          value.startsWith("postgres://") || value.startsWith("postgresql://"),
        "DATABASE_URL must use a PostgreSQL connection URL",
      ),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    APP_URL: z.url(),
    CRON_SECRET: z.string().min(32),
    BOOTSTRAP_ADMIN_NAME: z.string().trim().min(1).max(255).optional(),
    BOOTSTRAP_ADMIN_EMAIL: z
      .email()
      .transform((email) => email.toLowerCase())
      .optional(),
    BOOTSTRAP_ADMIN_PASSWORD: z.string().min(12).optional(),
  })
  .superRefine((environment, context) => {
    const bootstrapFields = [
      "BOOTSTRAP_ADMIN_NAME",
      "BOOTSTRAP_ADMIN_EMAIL",
      "BOOTSTRAP_ADMIN_PASSWORD",
    ] as const;
    const hasAnyBootstrapField = bootstrapFields.some(
      (field) => environment[field] !== undefined,
    );

    if (hasAnyBootstrapField) {
      for (const field of bootstrapFields) {
        if (environment[field] === undefined) {
          context.addIssue({
            code: "custom",
            path: [field],
            message:
              "Bootstrap name, email, and password must be configured together",
          });
        }
      }
    }
  });

export type AppEnvironment = z.infer<typeof environmentSchema>;

export function parseEnvironment(
  source: Record<string, string | undefined>,
): AppEnvironment {
  return environmentSchema.parse(source);
}

export function getEnvironment(): AppEnvironment {
  return parseEnvironment(process.env);
}
