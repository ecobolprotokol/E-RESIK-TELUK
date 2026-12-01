import { timingSafeEqual } from "node:crypto";
import { getEnvironment } from "@/env";
import { getBusinessDate } from "@/lib/business-dates";
import { issueBillsAutomatically } from "@/server/services/billing";

function hasValidCronSecret(request: Request, expectedSecret: string): boolean {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return false;
  }

  const supplied = Buffer.from(authorization.slice("Bearer ".length));
  const expected = Buffer.from(expectedSecret);
  return (
    supplied.length === expected.length && timingSafeEqual(supplied, expected)
  );
}

export async function POST(request: Request): Promise<Response> {
  const { CRON_SECRET } = getEnvironment();
  if (!hasValidCronSecret(request, CRON_SECRET)) {
    return Response.json(
      { message: "Permintaan jadwal tidak diizinkan." },
      {
        status: 401,
      },
    );
  }

  const businessDate = getBusinessDate();
  if (!businessDate.endsWith("-01")) {
    return Response.json({
      status: "not_due",
      period: businessDate.slice(0, 7),
    });
  }

  const result = await issueBillsAutomatically(businessDate.slice(0, 7));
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

  return Response.json(result);
}
