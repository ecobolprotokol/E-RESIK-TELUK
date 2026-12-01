import { expect, test } from "@playwright/test";
import { closeDatabase } from "../../src/db";
import { createAuthTestUser } from "../support/create-auth-user";

let testUser: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;

test.beforeAll(async () => {
  testUser = await createAuthTestUser();
});

test.afterAll(async () => {
  try {
    if (testUser) {
      await testUser.cleanup();
    }
  } finally {
    await closeDatabase();
  }
});

test("user can sign in and end the local session", async ({ page }) => {
  if (!testUser) {
    throw new Error("Authentication E2E user was not created");
  }

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(testUser.email);
  await page.getByLabel("Kata sandi").fill(testUser.password);
  const signInResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/sign-in/email"),
  );
  await page.getByRole("button", { name: "Masuk" }).click();

  expect((await signInResponse).status()).toBe(200);
  await expect(page).toHaveURL("/");
  await expect(page.getByText(`Masuk sebagai ${testUser.name}`)).toBeVisible();

  await page.getByRole("button", { name: "Keluar" }).click();
  await expect(page).toHaveURL("/sign-in");
  await expect(page.getByRole("heading", { name: "Masuk" })).toBeVisible();
});
