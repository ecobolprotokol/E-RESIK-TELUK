import { z } from "zod";
import { authorizeRequest } from "@/server/auth/request-authorization";
import { readJsonBody } from "@/server/http/read-json-body";
import { cancelBill } from "@/server/services/billing";

const cancelBillSchema = z.object({ id: z.uuid() });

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

  const input = cancelBillSchema.safeParse(body.value);
  if (!input.success) {
    return Response.json(
      { message: input.error.issues[0]?.message ?? "ID tagihan tidak valid." },
      { status: 400 },
    );
  }

  const result = await cancelBill(authorization.actor, input.data.id);
  if (result === "not_found") {
    return Response.json(
      { message: "Tagihan tidak ditemukan." },
      { status: 404 },
    );
  }
  if (result === "already_cancelled") {
    return Response.json(
      { message: "Tagihan sudah dibatalkan." },
      { status: 409 },
    );
  }
  if (result === "has_payment") {
    return Response.json(
      {
        message:
          "Tagihan yang sudah memiliki pembayaran tidak dapat dibatalkan.",
      },
      { status: 409 },
    );
  }

  return new Response(null, { status: 204 });
}
