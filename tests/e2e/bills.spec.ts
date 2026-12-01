import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "../../src/db";
import {
  authSession,
  customerCategories,
  customers,
  regions,
  tariffs,
} from "../../src/db/schema";
import { createAuthTestUser } from "../support/create-auth-user";

const fixture = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
const regionId = randomUUID();
const regionCode = `E2E${fixture}`;
const categoryId = randomUUID();
const customerId = randomUUID();
const customerCode = `PLG-${regionCode}-000001`;
const categoryName = `Kategori Tagihan Browser ${fixture}`;
const period = "2033-03";
let collector: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;

async function signIn(
  page: Page,
  user: { email: string; password: string },
): Promise<void> {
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
  await db.insert(regions).values({
    id: regionId,
    code: regionCode,
    name: `Wilayah Tagihan ${fixture}`,
    level: "rw",
    parentId: null,
  });
  await db.insert(customerCategories).values({
    id: categoryId,
    name: categoryName,
  });
  const treasurer = await createAuthTestUser({ role: "bendahara" });
  const chair = await createAuthTestUser({ role: "ketua" });
  collector = await createAuthTestUser({
    role: "seksi_iuran",
    regionId,
  });
  await db.insert(tariffs).values({
    id: randomUUID(),
    categoryId,
    regionId,
    amountRupiah: 38_000,
    effectiveFrom: `${period}-01`,
    legalBasis: "Peraturan Kelurahan 1/2033",
    status: "disetujui",
    proposedBy: treasurer.id,
    decidedBy: chair.id,
    decisionReason: "Tarif untuk verifikasi alur tagihan.",
    decidedAt: new Date(),
  });
  await db.insert(customers).values({
    id: customerId,
    code: customerCode,
    name: "Pelanggan Uji Browser",
    nationalId: null,
    phone: "081234567890",
    address: "Jalan Uji Browser",
    regionId,
    categoryId,
    serviceStartDate: "2030-01-01",
    status: "aktif",
    serviceStoppedOn: null,
  });
});

test.afterAll(async () => {
  if (collector) {
    await db.delete(authSession).where(eq(authSession.userId, collector.id));
  }
});

test("collector previews, issues, lists, and prints a monthly bill", async ({
  page,
}) => {
  if (!collector) {
    throw new Error("Billing E2E collector was not created");
  }

  await signIn(page, collector);
  await page.getByRole("link", { name: "Tagihan" }).click();
  await expect(page).toHaveURL("/bills");

  const form = page.getByRole("form", { name: "Generate tagihan" });
  await form.getByLabel("Periode").fill(period);

  const previewResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/bills") &&
      response.request().method() === "POST",
  );
  await form.getByRole("button", { name: "Pratinjau" }).click();
  const previewResponse = await previewResponsePromise;
  expect(previewResponse.status()).toBe(200);
  expect(await previewResponse.json()).toMatchObject({
    status: "ready",
    newBillsCount: 1,
    totalRupiah: 38_000,
  });
  await expect(page.getByRole("status")).toContainText(
    "Pratinjau tagihan berhasil dibuat.",
  );

  const issueResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/bills") &&
      response.request().method() === "POST",
  );
  await form.getByRole("button", { name: "Terbitkan tagihan" }).click();
  const issueResponse = await issueResponsePromise;
  expect(issueResponse.status()).toBe(201);
  await expect(page).toHaveURL(`/bills?period=${period}`);
  await expect(page.getByText(customerCode, { exact: false })).toBeVisible();
  await expect(page.getByRole("status")).toContainText(
    "1 tagihan berhasil diterbitkan.",
  );

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "Cetak PDF" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^TAG-2033-[0-9]{6}\.pdf$/);

  const massDownloadPromise = page.waitForEvent("download");
  await page
    .getByRole("link", { name: "Unduh PDF massal periode ini" })
    .click();
  const massDownload = await massDownloadPromise;
  expect(massDownload.suggestedFilename()).toBe("TAG-2033-03-wilayah.pdf");
});
