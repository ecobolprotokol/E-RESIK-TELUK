import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "../../src/db";
import { authSession, customerCategories, regions } from "../../src/db/schema";
import { createAuthTestUser } from "../support/create-auth-user";

const codePrefix = `E2E${randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`;
const rootCode = `${codePrefix}RW`;
const childCode = `${codePrefix}RT`;
const categoryName = `Browser Category ${randomUUID()}`;
let secretary: Awaited<ReturnType<typeof createAuthTestUser>> | undefined;

test.beforeAll(async () => {
  secretary = await createAuthTestUser({ role: "sekretaris" });
});

test.afterAll(async () => {
  await db
    .delete(customerCategories)
    .where(eq(customerCategories.name, categoryName));
  await db.delete(regions).where(eq(regions.code, childCode));
  await db.delete(regions).where(eq(regions.code, rootCode));
  if (secretary) {
    await db.delete(authSession).where(eq(authSession.userId, secretary.id));
  }
});

test("secretary creates hierarchical regions and customer categories", async ({
  page,
}) => {
  if (!secretary) {
    throw new Error("Secretary E2E account was not created");
  }

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(secretary.email);
  await page.getByLabel("Kata sandi").fill(secretary.password);
  const signInResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/sign-in/email"),
  );
  await page.getByRole("button", { name: "Masuk" }).click();
  expect((await signInResponse).status()).toBe(200);
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Wilayah dan kategori" }).click();
  await expect(
    page.getByRole("heading", { name: "Wilayah dan kategori" }),
  ).toBeVisible();

  const regionForm = page.getByRole("form", { name: "Tambah wilayah" });
  await regionForm.getByLabel("Kode wilayah").fill(rootCode.toLowerCase());
  await regionForm.getByLabel("Nama wilayah").fill("RW Browser Test");
  await regionForm.getByRole("button", { name: "Tambah wilayah" }).click();
  await expect(
    page.getByText(`RW RW Browser Test (${rootCode})`),
  ).toBeVisible();

  await regionForm.getByLabel("Kode wilayah").fill(childCode);
  await regionForm.getByLabel("Nama wilayah").fill("RT Browser Test");
  await regionForm.getByLabel("Tingkat").selectOption("rt");
  await regionForm.getByLabel("Wilayah induk").selectOption({
    label: `RW RW Browser Test (${rootCode})`,
  });
  await regionForm.getByRole("button", { name: "Tambah wilayah" }).click();
  await expect(
    page.getByText(`RT RT Browser Test (${childCode}) · RW Browser Test`),
  ).toBeVisible();

  const rootItem = page.locator("li").filter({
    has: page.getByRole("form", { name: `Ubah wilayah ${rootCode}` }),
  });
  await rootItem.getByRole("button", { name: "Hapus" }).click();
  await expect(
    page.getByText(
      "Wilayah tidak dapat dihapus selama memiliki wilayah turunan.",
    ),
  ).toBeVisible();

  const categoryForm = page.getByRole("form", { name: "Tambah kategori" });
  await categoryForm.getByLabel("Nama kategori").fill(categoryName);
  await categoryForm.getByRole("button", { name: "Tambah kategori" }).click();
  await expect(
    page.getByRole("form", { name: `Ubah kategori ${categoryName}` }),
  ).toBeVisible();
});
