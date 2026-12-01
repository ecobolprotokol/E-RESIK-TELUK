import { z } from "zod";
import type { BillDto } from "@/lib/bill-schemas";
import { billDocumentPrefix } from "@/lib/code-prefixes";
import { authorizeReadRequest } from "@/server/auth/request-authorization";
import { renderBillPdf } from "@/server/pdf/bill-document";
import { findBillForPdf, findBillsForPdf } from "@/server/services/billing";
import { monthlyPeriodSchema } from "@/lib/bill-schemas";

export async function GET(request: Request): Promise<Response> {
  const authorization = await authorizeReadRequest(request, "bills.manage");
  if (!authorization.authorized) {
    return authorization.response;
  }

  const query = new URL(request.url).searchParams;
  const billIdValue = query.get("billId");
  let bills: BillDto[];
  let filename: string;

  if (billIdValue !== null) {
    const billId = z.uuid().safeParse(billIdValue);
    if (!billId.success) {
      return Response.json(
        { message: "ID tagihan tidak valid." },
        { status: 400 },
      );
    }

    const bill = await findBillForPdf(authorization.actor, billId.data);
    if (!bill) {
      return Response.json(
        { message: "Tagihan tidak ditemukan." },
        { status: 404 },
      );
    }
    bills = [bill];
    filename = `${bill.documentNumber}.pdf`;
  } else {
    const period = monthlyPeriodSchema.safeParse(query.get("period"));
    if (!period.success || !authorization.actor.regionId) {
      return Response.json(
        { message: "Periode tagihan tidak valid." },
        { status: 400 },
      );
    }

    bills = await findBillsForPdf(authorization.actor, {
      period: period.data,
      regionId: authorization.actor.regionId,
    });
    if (bills.length === 0) {
      return Response.json(
        { message: "Tidak ada tagihan terbit pada periode tersebut." },
        { status: 404 },
      );
    }
    filename = `${billDocumentPrefix}${period.data}-wilayah.pdf`;
  }

  const pdf = await renderBillPdf(bills);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "private, no-store",
    },
  });
}
