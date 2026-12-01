import { describe, expect, it } from "vitest";
import { customerImportHeaders } from "@/lib/customer-import-schemas";
import { parseCustomerImportCsv } from "./customer-import";

const header = customerImportHeaders.join(",");

describe("parseCustomerImportCsv", () => {
  it("parses quoted fields and optional values from the official template", () => {
    const csv = [
      `\uFEFF${header}`,
      'Nama Pelanggan,,081234567890,"Jalan ""Mawar"", Nomor 8",RW01,Rumah Tangga,2026-01-15,aktif,,',
    ].join("\r\n");

    const result = parseCustomerImportCsv(csv);

    expect(result).toMatchObject({
      totalRows: 1,
      errors: [],
      candidates: [
        {
          row: 2,
          values: {
            name: "Nama Pelanggan",
            nationalId: null,
            address: 'Jalan "Mawar", Nomor 8',
            regionCode: "RW01",
            categoryName: "Rumah Tangga",
            status: "aktif",
            serviceStoppedOn: null,
            residentEmail: null,
          },
        },
      ],
    });
  });

  it("reports row validation and column-count errors without discarding valid rows", () => {
    const csv = [
      header,
      "Valid,3210123456789012,081234567890,Alamat,RW01,Rumah Tangga,2026-01-15,aktif,,",
      "Invalid,,081234567890,Alamat,RW01,Rumah Tangga,2026-01-15,nonaktif,,",
      "Short,row",
    ].join("\n");

    const result = parseCustomerImportCsv(csv);

    expect(result.candidates).toHaveLength(1);
    expect(result.errors).toEqual([
      {
        row: 3,
        messages: [
          "Tanggal berhenti layanan wajib untuk pelanggan nonaktif atau pindah.",
        ],
      },
      {
        row: 4,
        messages: ["Jumlah kolom harus 10, tetapi ditemukan 2."],
      },
    ]);
  });

  it("rejects a different header and malformed CSV as file-level errors", () => {
    expect(
      parseCustomerImportCsv("nama,alamat\nA,B").errors[0]?.row,
    ).toBeNull();
    expect(
      parseCustomerImportCsv(`${header}\n"unfinished`).errors[0]?.row,
    ).toBe(null);
  });
});
