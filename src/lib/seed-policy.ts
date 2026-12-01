export function assertSeedingAllowed(environment: {
  NODE_ENV?: string;
  VERCEL_ENV?: string;
}): void {
  if (
    environment.NODE_ENV === "production" ||
    environment.VERCEL_ENV === "production"
  ) {
    throw new Error("Database seeding is disabled in production.");
  }
}
