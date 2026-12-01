export function assertDatabaseSetupAllowed(
  environment: { NODE_ENV?: string; VERCEL_ENV?: string },
  operation: "seeding" | "administrator bootstrap",
): void {
  if (
    environment.NODE_ENV === "production" ||
    environment.VERCEL_ENV === "production"
  ) {
    throw new Error(`Database ${operation} is disabled in production.`);
  }
}
