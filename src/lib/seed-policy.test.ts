import { describe, expect, it } from "vitest";
import { assertSeedingAllowed } from "./seed-policy";

describe("assertSeedingAllowed", () => {
  it("allows local development environments", () => {
    expect(() =>
      assertSeedingAllowed({
        NODE_ENV: "development",
        VERCEL_ENV: "development",
      }),
    ).not.toThrow();
  });

  it("rejects production environments", () => {
    expect(() => assertSeedingAllowed({ NODE_ENV: "production" })).toThrow(
      "Database seeding is disabled in production.",
    );
    expect(() => assertSeedingAllowed({ VERCEL_ENV: "production" })).toThrow(
      "Database seeding is disabled in production.",
    );
  });
});
