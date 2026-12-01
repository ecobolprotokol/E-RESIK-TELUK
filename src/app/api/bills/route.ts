import { billGenerationSchema, monthlyPeriodSchema } from "@/lib/bill-schemas";
import {
  authorizeReadRequest,
  authorizeRequest,
} from "@/server/auth/request-authorization";
import { readJsonBody } from "@/server/http/read-json-body";
import {
  issueBillsManually,
  listBills,
  previewBills,
} from "@/server/services/billing";

export async function GET(request: Request): Promise<Response> {
  const authorization = await authorizeReadRequest(request, "bills.manage");
  if (!authorization.authorized) {
    return authorization.response;
  }

  const period = monthlyPeriodSchema.safeParse(
    new URL(request.url).searchParams.get("period"),
  );
  if (!period.success || !authorization.actor.regionId) {
    return Response.json(
      { message: "Periode atau wilayah tagihan tidak valid." },
      { status: 400 },
    );
  }

  const result = await listBills(authorization.actor, {
    period: period.data,
    regionId: authorization.actor.regionId,
  });
  return Response.json(result);
}

export async function POST(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "bills.manage");
  if (!authorization.authorized) {
    return authorization.response;
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return Response.json(
      { message: "Format JSON tidak valid." },
      { status: 400 },
    );
  }

  const input = billGenerationSchema.safeParse(body.value);
  if (!input.success) {
    return Response.json(
      {
        message:
          input.error.issues[0]?.message ?? "Permintaan tagihan tidak valid.",
      },
      { status: 400 },
    );
  }
  if (input.data.regionId !== authorization.actor.regionId) {
    return Response.json(
      { message: "Tagihan hanya dapat diterbitkan untuk wilayah tugas Anda." },
      { status: 403 },
    );
  }

  const result =
    input.data.mode === "preview"
      ? await previewBills(authorization.actor, input.data)
      : await issueBillsManually(authorization.actor, input.data);

  if (
    result.status === "invalid_period" ||
    result.status === "invalid_region"
  ) {
    return Response.json(
      { message: "Periode atau wilayah tagihan tidak ditemukan." },
      { status: 400 },
    );
  }
  if (result.status === "missing_tariff") {
    return Response.json(
      {
        message:
          "Tarif yang disetujui belum tersedia untuk sebagian pelanggan.",
        customerCodes: result.missingTariffCustomerCodes,
      },
      { status: 409 },
    );
  }
  if (result.status === "number_exhausted") {
    return Response.json(
      { message: "Nomor tagihan tahun tersebut telah mencapai batas." },
      { status: 409 },
    );
  }

  return Response.json(result, {
    status:
      result.status === "generated" && result.newBillsCount > 0 ? 201 : 200,
  });
}
