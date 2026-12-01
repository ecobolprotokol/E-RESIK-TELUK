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
    BOOTSTRAP_ADMIN_EMAIL: z.email().optional(),
    BOOTSTRAP_ADMIN_PASSWORD: z.string().min(12).optional(),
  })
  .superRefine((environment, context) => {
    const hasBootstrapEmail = environment.BOOTSTRAP_ADMIN_EMAIL !== undefined;
    const hasBootstrapPassword =
      environment.BOOTSTRAP_ADMIN_PASSWORD !== undefined;

    if (hasBootstrapEmail !== hasBootstrapPassword) {
      context.addIssue({
        code: "custom",
        path: [
          hasBootstrapEmail
            ? "BOOTSTRAP_ADMIN_PASSWORD"
            : "BOOTSTRAP_ADMIN_EMAIL",
        ],
        message: "Bootstrap email and password must be configured together",
      });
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
