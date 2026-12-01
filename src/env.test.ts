import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { parseEnvironment } from "./env";

const validEnvironment = {
  DATABASE_URL: "postgres://local:local@localhost:5432/e_resik",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
  APP_URL: "http://localhost:3000",
  CRON_SECRET: "b".repeat(32),
};

describe("parseEnvironment", () => {
  it("accepts valid local PostgreSQL configuration", () => {
    expect(parseEnvironment(validEnvironment)).toMatchObject(validEnvironment);
  });

  it("rejects non-PostgreSQL database URLs and short secrets", () => {
    expect(() =>
      parseEnvironment({
        ...validEnvironment,
        DATABASE_URL: "https://localhost/database",
        CRON_SECRET: "short",
      }),
    ).toThrow(ZodError);
  });

  it("requires bootstrap name, email, and password together", () => {
    expect(() =>
      parseEnvironment({
        ...validEnvironment,
        BOOTSTRAP_ADMIN_EMAIL: "admin@example.test",
      }),
    ).toThrow(ZodError);
  });

  it("normalizes the bootstrap email and accepts a complete configuration", () => {
    expect(
      parseEnvironment({
        ...validEnvironment,
        BOOTSTRAP_ADMIN_NAME: "  Local Administrator ",
        BOOTSTRAP_ADMIN_EMAIL: "ADMIN@example.test",
        BOOTSTRAP_ADMIN_PASSWORD: "a-secure-local-password",
      }),
    ).toMatchObject({
      BOOTSTRAP_ADMIN_NAME: "Local Administrator",
      BOOTSTRAP_ADMIN_EMAIL: "admin@example.test",
    });
  });
});
