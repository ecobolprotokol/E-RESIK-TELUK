import { describe, expect, it } from "vitest";
import { formatRupiah } from "./money";

describe("formatRupiah", () => {
  it("memformat bilangan bulat Rupiah", () => {
    expect(formatRupiah(500000)).toBe("Rp500.000");
  });

  it("menolak nilai selain bilangan bulat", () => {
    expect(() => formatRupiah(10.5)).toThrow(RangeError);
  });
});
