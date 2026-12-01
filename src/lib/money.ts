export function formatRupiah(amountInRupiah: number): string {
  if (!Number.isSafeInteger(amountInRupiah)) {
    throw new RangeError("Nilai rupiah harus berupa bilangan bulat yang aman");
  }

  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(amountInRupiah)
    .replace(/\s/g, "");
}
