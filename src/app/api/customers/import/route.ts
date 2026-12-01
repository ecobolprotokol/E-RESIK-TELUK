import { customerImportPreviewSchema } from "@/lib/customer-import-schemas";
import { authorizeRequest } from "@/server/auth/request-authorization";
import { parseCustomerImportCsv } from "@/server/csv/customer-import";
import {
  importCustomers,
  validateCustomerImport,
} from "@/server/services/customer-import";

const maximumCsvBytes = 5 * 1024 * 1024;

function createPreview(
  totalRows: number,
  errors: { row: number | null; messages: string[] }[],
) {
  const messagesByRow = new Map<number | null, Set<string>>();
  for (const error of errors) {
    const messages = messagesByRow.get(error.row) ?? new Set<string>();
    for (const message of error.messages) {
      messages.add(message);
    }
    messagesByRow.set(error.row, messages);
  }

  const preview = {
    totalRows,
    validRows: Math.max(0, totalRows - messagesByRow.size),
    errors: [...messagesByRow.entries()]
      .sort(([left], [right]) => (left ?? 0) - (right ?? 0))
      .map(([row, messages]) => ({ row, messages: [...messages] })),
  };
  return customerImportPreviewSchema.parse(preview);
}

function previewResponse(
  preview: ReturnType<typeof createPreview>,
  status = 200,
): Response {
  return Response.json(
    {
      message:
        preview.errors.length > 0
          ? "Periksa kesalahan pada berkas sebelum menyimpan."
          : undefined,
      preview,
    },
    { status },
  );
}

export async function POST(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "customers.manage");
  if (!authorization.authorized) {
    return authorization.response;
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch (error) {
    if (error instanceof TypeError) {
      return Response.json(
        { message: "Format unggahan CSV tidak valid." },
        { status: 400 },
      );
    }

    throw error;
  }

  const action = formData.get("action");
  const file = formData.get("file");
  if (
    (action !== "preview" && action !== "import") ||
    !(file instanceof File)
  ) {
    return Response.json(
      { message: "Pilih berkas CSV dan aksi yang valid." },
      { status: 400 },
    );
  }
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return Response.json(
      { message: "Berkas impor harus menggunakan ekstensi .csv." },
      { status: 400 },
    );
  }
  if (file.size > maximumCsvBytes) {
    return Response.json(
      { message: "Ukuran berkas CSV tidak boleh lebih dari 5 MB." },
      { status: 413 },
    );
  }

  const parsed = parseCustomerImportCsv(await file.text());
  const validationErrors =
    parsed.candidates.length > 0
      ? await validateCustomerImport(authorization.actor, parsed.candidates)
      : [];
  const preview = createPreview(parsed.totalRows, [
    ...parsed.errors,
    ...validationErrors,
  ]);

  if (action === "preview") {
    return previewResponse(preview);
  }
  if (preview.errors.length > 0) {
    return previewResponse(preview, 422);
  }

  const result = await importCustomers(authorization.actor, parsed.candidates);
  if (result.status === "invalid") {
    return previewResponse(
      createPreview(parsed.totalRows, [...parsed.errors, ...result.errors]),
      409,
    );
  }
  if (result.status === "code_exhausted") {
    return Response.json(
      { message: "Nomor kode pelanggan telah mencapai batas enam digit." },
      { status: 409 },
    );
  }

  return Response.json({ createdCount: result.createdCount }, { status: 201 });
}
