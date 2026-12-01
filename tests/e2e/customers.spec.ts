import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "../../src/db";
import {
  authSession,
  customerCategories,
  customers,
  regions,
} from "../../src/db/schema";
import { customerImportHeaders } from "../../src/lib/customer-import-schemas";
import { createAuthTestUser } from "../support/create-auth-user";

const regionId = randomUUID();
const regionCode = `CE2E${randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`;
const categoryId = randomUUID();
const categoryName = `Browser Customer Category ${randomUUID()}`;
const customerName = `Browser Customer ${randomUUID()}`;
const nationalId = "3210123456789012";
let secretary: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;
let resident: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;

function csvRow(values: string[]): string {
  return values.map((value) => `"${value.replaceAll('"', '""')}"`).join(",");
}

test.beforeAll(async () => {
  secretary = await createAuthTestUser({ role: "sekretaris" });
  resident = await createAuthTestUser();
  await db.insert(regions).values({
    id: regionId,
    code: regionCode,
    name: "Browser Customer Region",
    level: "rw",
    parentId: null,
  });
  await db.insert(customerCategories).values({
    id: categoryId,
    name: categoryName,
  });
});

test.afterAll(async () => {
  await db.delete(customers).where(eq(customers.regionId, regionId));
  await db
    .delete(customerCategories)
    .where(eq(customerCategories.id, categoryId));
  await db.delete(regions).where(eq(regions.id, regionId));
  if (secretary) {
    await db.delete(authSession).where(eq(authSession.userId, secretary.id));
  }
  if (resident) {
    await resident.cleanup();
  }
});

test("secretary manages customers, status, resident links, and used masters", async ({
  page,
}) => {
  if (!secretary || !resident) {
    throw new Error("Customer E2E accounts were not created");
  }

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(secretary.email);
  await page.getByLabel("Kata sandi").fill(secretary.password);
  const signInResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/sign-in/email"),
  );
  await page.getByRole("button", { name: "Masuk" }).click();
  const signInResult = await signInResponse;
  expect(signInResult.status(), await signInResult.text()).toBe(200);
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Data pelanggan" }).click();
  await expect(
    page.getByRole("heading", { name: "Data pelanggan" }),
  ).toBeVisible();

  const createForm = page.getByRole("form", { name: "Tambah pelanggan" });
  await createForm.getByLabel("Nama").fill(customerName);
  await createForm.getByLabel("NIK (opsional)").fill(nationalId);
  await createForm.getByLabel("Nomor HP").fill("081234567890");
  await createForm.getByLabel("Tanggal mulai layanan").fill("2026-01-15");
  await createForm.getByLabel("Wilayah").selectOption(regionId);
  await createForm.getByLabel("Kategori").selectOption(categoryId);
  await createForm.getByLabel("Alamat").fill("Jalan Browser Nomor 8");
  await createForm
    .getByLabel("Akun warga (opsional)")
    .selectOption(resident.id);
  await createForm.getByRole("button", { name: "Tambah pelanggan" }).click();

  const customerCard = page.locator("li").filter({ hasText: customerName });
  await expect(customerCard).toBeVisible();
  await expect(customerCard.getByText(/PLG-[A-Z0-9]+-[0-9]{6}/)).toBeVisible();
  await expect(
    customerCard.getByText(`Akun warga: ${resident.name} (${resident.email})`),
  ).toBeVisible();

  const templateResponse = await page.request.get("/templates/pelanggan.csv");
  expect(templateResponse.status()).toBe(200);
  expect(await templateResponse.text()).toContain(
    customerImportHeaders.join(","),
  );

  const importedName = `Browser CSV Customer ${randomUUID()}`;
  const headers = customerImportHeaders.join(",");
  const importedRow = csvRow([
    importedName,
    "",
    "081234567890",
    "Jalan CSV Nomor 9",
    regionCode,
    categoryName,
    "2026-01-20",
    "aktif",
    "",
    "",
  ]);
  const invalidCsv = [headers, importedRow.replace(regionCode, "UNKNOWN")].join(
    "\n",
  );
  const csvInput = page.getByLabel("Berkas CSV");
  await csvInput.setInputFiles({
    name: "pelanggan.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(invalidCsv),
  });
  await page.getByRole("button", { name: "Periksa CSV" }).click();
  await expect(
    page.getByText(`Kode wilayah UNKNOWN tidak ditemukan.`),
  ).toBeVisible();
  await expect(
    page.locator("li").filter({ hasText: importedName }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Simpan .* pelanggan/ }),
  ).toHaveCount(0);

  await csvInput.setInputFiles({
    name: "pelanggan.csv",
    mimeType: "text/csv",
    buffer: Buffer.from([headers, importedRow].join("\n")),
  });
  await page.getByRole("button", { name: "Periksa CSV" }).click();
  await expect(page.getByText("1 dari 1 baris valid.")).toBeVisible();
  await page.getByRole("button", { name: "Simpan 1 pelanggan" }).click();
  const importedCard = page.locator("li").filter({ hasText: importedName });
  await expect(importedCard).toBeVisible();

  const searchForm = page.getByRole("search");
  await searchForm
    .getByLabel("Cari nama, kode, alamat, atau NIK")
    .fill(nationalId.slice(-4));
  await searchForm.getByRole("button", { name: "Cari" }).click();
  await expect(page).toHaveURL(new RegExp(`q=${nationalId.slice(-4)}`));
  await expect(customerCard).toBeVisible();

  const updateForm = customerCard.getByRole("form", {
    name: /Ubah pelanggan PLG-/,
  });
  await updateForm.getByLabel("Status").selectOption("nonaktif");
  await updateForm.getByLabel("Tanggal berhenti layanan").fill("2026-02-01");
  await updateForm.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(customerCard.getByText(/^Nonaktif ·/)).toBeVisible();

  await page.getByRole("link", { name: "Kembali ke beranda" }).click();
  await page.getByRole("link", { name: "Wilayah dan kategori" }).click();
  const regionItem = page.locator("li").filter({
    has: page.getByRole("form", { name: `Ubah wilayah ${regionCode}` }),
  });
  const regionDeleteResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/regions") &&
      response.request().method() === "DELETE",
  );
  await regionItem.getByRole("button", { name: "Hapus" }).click();
  const response = await regionDeleteResponse;
  expect(response.status()).toBe(409);
  expect(await response.json()).toMatchObject({
    message: "Wilayah tidak dapat dihapus selama masih digunakan pelanggan.",
  });
  await expect(
    page.getByText(
      "Wilayah tidak dapat dihapus selama masih digunakan pelanggan.",
    ),
  ).toBeVisible();

  const categoryItem = page.locator("li").filter({
    has: page.getByRole("form", { name: `Ubah kategori ${categoryName}` }),
  });
  await categoryItem.getByRole("button", { name: "Hapus" }).click();
  await expect(
    page.getByText(
      "Kategori tidak dapat dihapus selama masih digunakan pelanggan.",
    ),
  ).toBeVisible();
});
