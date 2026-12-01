import { CsvError, parse } from "csv-parse/sync";
import {
  customerImportHeaders,
  customerImportRowSchema,
  type CustomerImportCandidate,
  type CustomerImportError,
} from "@/lib/customer-import-schemas";

export type ParsedCustomerImport = {
  candidates: CustomerImportCandidate[];
  errors: CustomerImportError[];
  totalRows: number;
};

function fileError(message: string): ParsedCustomerImport {
  return {
    candidates: [],
    errors: [{ row: null, messages: [message] }],
    totalRows: 0,
  };
}

export function parseCustomerImportCsv(content: string): ParsedCustomerImport {
  let records: string[][];
  try {
    records = parse(content, {
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
    });
  } catch (error) {
    if (error instanceof CsvError) {
      return fileError(
        "Format CSV tidak valid. Periksa pemisah koma dan tanda kutip.",
      );
    }

    throw error;
  }

  const [headers, ...dataRows] = records;
  if (
    !headers ||
    headers.length !== customerImportHeaders.length ||
    headers.some(
      (header, index) => header.trim() !== customerImportHeaders[index],
    )
  ) {
    return fileError(
      `Header CSV tidak sesuai templat. Gunakan kolom: ${customerImportHeaders.join(", ")}.`,
    );
  }

  if (dataRows.length === 0) {
    return fileError("CSV belum berisi baris pelanggan.");
  }

  const candidates: CustomerImportCandidate[] = [];
  const errors: CustomerImportError[] = [];

  dataRows.forEach((record, index) => {
    const row = index + 2;
    if (record.length !== customerImportHeaders.length) {
      errors.push({
        row,
        messages: [
          `Jumlah kolom harus ${customerImportHeaders.length}, tetapi ditemukan ${record.length}.`,
        ],
      });
      return;
    }

    const values = customerImportRowSchema.safeParse({
      name: record[0],
      nationalId: record[1],
      phone: record[2],
      address: record[3],
      regionCode: record[4],
      categoryName: record[5],
      serviceStartDate: record[6],
      status: record[7],
      serviceStoppedOn: record[8],
      residentEmail: record[9],
    });

    if (!values.success) {
      errors.push({
        row,
        messages: values.error.issues.map((issue) => issue.message),
      });
      return;
    }

    candidates.push({ row, values: values.data });
  });

  return {
    candidates,
    errors,
    totalRows: dataRows.length,
  };
}
