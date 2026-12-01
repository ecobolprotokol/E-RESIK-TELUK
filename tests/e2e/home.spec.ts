import { expect, test } from "@playwright/test";

test("halaman utama menampilkan nama aplikasi", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "E-RESIK TELUK" }),
  ).toBeVisible();
});
