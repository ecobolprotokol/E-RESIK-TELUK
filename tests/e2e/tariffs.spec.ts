import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "../../src/db";
import { authSession, customerCategories } from "../../src/db/schema";
import { createAuthTestUser } from "../support/create-auth-user";

const categoryName = `Browser Tariff ${randomUUID()}`;
const effectiveFrom = "2030-01-01";
let treasurer: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let chair: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;

async function signIn(page: Page, user: { email: string; password: string }) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Kata sandi").fill(user.password);
  const signInResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/sign-in/email"),
  );
  await page.getByRole("button", { name: "Masuk" }).click();
  expect((await signInResponse).status()).toBe(200);
  await expect(page).toHaveURL("/");
}

test.beforeAll(async () => {
  treasurer = await createAuthTestUser({ role: "bendahara" });
  chair = await createAuthTestUser({ role: "ketua" });
  await db.insert(customerCategories).values({
    id: randomUUID(),
    name: categoryName,
  });
});

test.afterAll(async () => {
  if (treasurer) {
    await db.delete(authSession).where(eq(authSession.userId, treasurer.id));
  }
  if (chair) {
    await db.delete(authSession).where(eq(authSession.userId, chair.id));
  }
});

test("treasurer proposes a version and chair approves it with a reason", async ({
  browser,
}) => {
  if (!treasurer || !chair) {
    throw new Error("Tariff E2E accounts were not created");
  }

  const treasurerContext = await browser.newContext();
  const chairContext = await browser.newContext();

  try {
    const treasurerPage = await treasurerContext.newPage();
    await signIn(treasurerPage, treasurer);
    await treasurerPage.getByRole("link", { name: "Tarif" }).click();
    const proposalForm = treasurerPage.getByRole("form", {
      name: "Usulkan tarif",
    });
    await proposalForm.getByLabel("Kategori pelanggan").selectOption({
      label: categoryName,
    });
    await proposalForm.getByLabel("Tarif per bulan (Rupiah)").fill("25000");
    await proposalForm.getByLabel("Berlaku mulai").fill(effectiveFrom);
    await proposalForm
      .getByLabel("Nomor dasar hukum")
      .fill("Peraturan Kelurahan 1/2030");
    const proposalResponse = treasurerPage.waitForResponse(
      (response) =>
        response.url().endsWith("/api/tariffs") &&
        response.request().method() === "POST",
    );
    await proposalForm
      .getByRole("button", { name: "Kirim usulan tarif" })
      .click();
    const proposalResult = await proposalResponse;
    expect(proposalResult.status(), await proposalResult.text()).toBe(201);

    await expect(
      treasurerPage.locator("li").filter({ hasText: categoryName }),
    ).toContainText("Menunggu keputusan", { timeout: 10_000 });
    await expect(treasurerPage.getByRole("status")).toContainText(
      "Usulan tarif berhasil dikirim kepada Ketua.",
    );

    const chairPage = await chairContext.newPage();
    await signIn(chairPage, chair);
    await chairPage.getByRole("link", { name: "Tarif" }).click();

    const tariffEntry = chairPage
      .locator("li")
      .filter({ hasText: categoryName });
    const decisionForm = chairPage.getByRole("form", {
      name: `Putuskan tarif ${categoryName}, Semua wilayah, berlaku ${effectiveFrom}`,
    });
    await decisionForm
      .getByLabel("Alasan keputusan")
      .fill("Sesuai dasar hukum yang berlaku.");
    const decisionResponse = chairPage.waitForResponse(
      (response) =>
        response.url().endsWith("/api/tariffs") &&
        response.request().method() === "PATCH",
    );
    await decisionForm.getByRole("button", { name: "Setujui" }).click();
    expect((await decisionResponse).status()).toBe(204);
    await expect(tariffEntry).toContainText("Disetujui");
    await expect(tariffEntry).toContainText(
      "Alasan keputusan: Sesuai dasar hukum yang berlaku.",
    );
  } finally {
    await Promise.all([treasurerContext.close(), chairContext.close()]);
  }
});
