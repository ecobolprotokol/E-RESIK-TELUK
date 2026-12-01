import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { closeDatabase, db } from "../../src/db";
import { authSession, authUser } from "../../src/db/schema";
import { createAuthTestUser } from "../support/create-auth-user";

let testUser: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let secretary: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let managedUserId: string | undefined;

test.beforeAll(async () => {
  testUser = await createAuthTestUser();
});

test.afterAll(async () => {
  try {
    if (managedUserId) {
      await db.delete(authUser).where(eq(authUser.id, managedUserId));
    }
    if (secretary) {
      await db.delete(authSession).where(eq(authSession.userId, secretary.id));
    }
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

  await page.goto("/users");
  await expect(page).toHaveURL("/");

  await page.getByRole("button", { name: "Keluar" }).click();
  await expect(page).toHaveURL("/sign-in");
  await expect(page.getByRole("heading", { name: "Masuk" })).toBeVisible();
});

test("secretary can create and deactivate a region-scoped account", async ({
  page,
}) => {
  secretary = await createAuthTestUser({ role: "sekretaris" });
  const managedEmail = `managed-${randomUUID()}@example.test`;

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(secretary.email);
  await page.getByLabel("Kata sandi").fill(secretary.password);
  await page.getByRole("button", { name: "Masuk" }).click();

  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Pengelolaan akun" }).click();
  await expect(
    page.getByRole("heading", { name: "Pengelolaan akun" }),
  ).toBeVisible();

  const createForm = page.getByRole("form", { name: "Buat akun" });
  await createForm.getByLabel("Nama").fill("Managed Collector");
  await createForm.getByLabel("Email").fill(managedEmail);
  await createForm
    .getByLabel("Kata sandi awal")
    .fill("Test-Managed-Account-Password");
  await createForm.getByLabel("Peran").selectOption("seksi_iuran");
  await createForm.getByLabel("ID wilayah").fill("region-e2e");
  await page.getByRole("button", { name: "Buat akun" }).click();

  const managedUser = page.locator("article").filter({ hasText: managedEmail });
  await expect(managedUser).toBeVisible();
  await managedUser.getByRole("button", { name: "Nonaktifkan" }).click();
  await expect(managedUser.getByText("Status: Nonaktif")).toBeVisible();

  const [createdUser] = await db
    .select({ id: authUser.id })
    .from(authUser)
    .where(eq(authUser.email, managedEmail));
  managedUserId = createdUser?.id;
});
