import {
  deleteMasterDataSchema,
  createRegionSchema,
  updateRegionSchema,
} from "@/lib/master-data-schemas";
import { authorizeRequest } from "@/server/auth/request-authorization";
import { readJsonBody } from "@/server/http/read-json-body";
import {
  createRegion,
  deleteRegion,
  updateRegion,
} from "@/server/services/master-data";

export async function POST(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "regions.manage");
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

  const input = createRegionSchema.safeParse(body.value);
  if (!input.success) {
    return Response.json(
      {
        message: input.error.issues[0]?.message ?? "Data wilayah tidak valid.",
      },
      { status: 400 },
    );
  }

  const result = await createRegion(authorization.actor, input.data);
  if (result.status === "conflict") {
    return Response.json(
      { message: "Kode wilayah tersebut sudah digunakan." },
      { status: 409 },
    );
  }
  if (result.status === "invalid_parent") {
    return Response.json(
      { message: "Pilih wilayah induk dengan tingkat yang sesuai." },
      { status: 400 },
    );
  }

  return Response.json(result.region, { status: 201 });
}

export async function PATCH(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "regions.manage");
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

  const input = updateRegionSchema.safeParse(body.value);
  if (!input.success) {
    return Response.json(
      {
        message:
          input.error.issues[0]?.message ?? "Perubahan wilayah tidak valid.",
      },
      { status: 400 },
    );
  }

  const result = await updateRegion(authorization.actor, input.data);
  if (result.status === "not_found") {
    return Response.json(
      { message: "Wilayah tidak ditemukan." },
      { status: 404 },
    );
  }
  if (result.status === "invalid_parent") {
    return Response.json(
      { message: "Pilih wilayah induk dengan tingkat yang sesuai." },
      { status: 400 },
    );
  }

  return Response.json(result.region);
}

export async function DELETE(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "regions.manage");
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

  const input = deleteMasterDataSchema.safeParse(body.value);
  if (!input.success) {
    return Response.json(
      { message: input.error.issues[0]?.message ?? "ID wilayah tidak valid." },
      { status: 400 },
    );
  }

  const result = await deleteRegion(authorization.actor, input.data.id);
  if (result.status === "not_found") {
    return Response.json(
      { message: "Wilayah tidak ditemukan." },
      { status: 404 },
    );
  }
  if (result.status === "has_children") {
    return Response.json(
      {
        message: "Wilayah tidak dapat dihapus selama memiliki wilayah turunan.",
      },
      { status: 409 },
    );
  }
  if (result.status === "assigned_to_user") {
    return Response.json(
      {
        message:
          "Wilayah tidak dapat dihapus selama ditugaskan ke akun petugas.",
      },
      { status: 409 },
    );
  }
  if (result.status === "assigned_to_customer") {
    return Response.json(
      {
        message:
          "Wilayah tidak dapat dihapus selama masih digunakan pelanggan.",
      },
      { status: 409 },
    );
  }

  return new Response(null, { status: 204 });
}
