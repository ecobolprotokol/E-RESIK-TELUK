import { describe, expect, it } from "vitest";
import { assertDatabaseSetupAllowed } from "./database-setup-policy";

describe("assertDatabaseSetupAllowed", () => {
  it("allows local development environments", () => {
    expect(() =>
      assertDatabaseSetupAllowed(
        { NODE_ENV: "development", VERCEL_ENV: "development" },
        "seeding",
      ),
    ).not.toThrow();
  });

  it("rejects production environments", () => {
    expect(() =>
      assertDatabaseSetupAllowed({ NODE_ENV: "production" }, "seeding"),
    ).toThrow("Database seeding is disabled in production.");
    expect(() =>
      assertDatabaseSetupAllowed(
        { VERCEL_ENV: "production" },
        "administrator bootstrap",
      ),
    ).toThrow("Database administrator bootstrap is disabled in production.");
  });
});
