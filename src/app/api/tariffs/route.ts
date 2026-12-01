import {
  createTariffProposalSchema,
  decideTariffSchema,
} from "@/lib/tariff-schemas";
import { authorizeRequest } from "@/server/auth/request-authorization";
import { readJsonBody } from "@/server/http/read-json-body";
import { createTariffProposal, decideTariff } from "@/server/services/tariffs";

export async function POST(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "tariffs.propose");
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

  const input = createTariffProposalSchema.safeParse(body.value);
  if (!input.success) {
    return Response.json(
      {
        message: input.error.issues[0]?.message ?? "Usulan tarif tidak valid.",
      },
      { status: 400 },
    );
  }

  const result = await createTariffProposal(authorization.actor, input.data);
  if (result.status === "duplicate") {
    return Response.json(
      {
        message:
          "Usulan atau tarif untuk kategori, wilayah, dan tanggal berlaku tersebut sudah ada.",
      },
      { status: 409 },
    );
  }
  if (result.status === "invalid_category") {
    return Response.json(
      { message: "Kategori pelanggan tidak ditemukan." },
      { status: 400 },
    );
  }
  if (result.status === "invalid_region") {
    return Response.json(
      { message: "Wilayah tidak ditemukan." },
      { status: 400 },
    );
  }
  if (result.status === "no_reviewer") {
    return Response.json(
      { message: "Tidak ada akun Ketua aktif untuk menerima usulan tarif." },
      { status: 409 },
    );
  }

  return Response.json({ id: result.tariffId }, { status: 201 });
}

export async function PATCH(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "tariffs.approve");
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

  const input = decideTariffSchema.safeParse(body.value);
  if (!input.success) {
    return Response.json(
      {
        message:
          input.error.issues[0]?.message ?? "Keputusan tarif tidak valid.",
      },
      { status: 400 },
    );
  }

  const result = await decideTariff(authorization.actor, input.data);
  if (result.status === "not_found") {
    return Response.json(
      { message: "Usulan tarif tidak ditemukan." },
      { status: 404 },
    );
  }
  if (result.status === "already_decided") {
    return Response.json(
      { message: "Usulan tarif sudah diputuskan dan tidak dapat diubah." },
      { status: 409 },
    );
  }

  return new Response(null, { status: 204 });
}
