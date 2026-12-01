import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getEnvironment } from "../env";
import * as schema from "./schema";

const { DATABASE_URL } = getEnvironment();

export const postgresClient = postgres(DATABASE_URL);
export const db = drizzle({ client: postgresClient, schema });

export function closeDatabase(): Promise<void> {
  return postgresClient.end({ timeout: 5 });
}
