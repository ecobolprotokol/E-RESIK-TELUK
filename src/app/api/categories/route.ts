import {
  createCategorySchema,
  deleteMasterDataSchema,
  updateCategorySchema,
} from "@/lib/master-data-schemas";
import { authorizeRequest } from "@/server/auth/request-authorization";
import { readJsonBody } from "@/server/http/read-json-body";
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from "@/server/services/master-data";

export async function POST(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "categories.manage");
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

  const input = createCategorySchema.safeParse(body.value);
  if (!input.success) {
    return Response.json(
      {
        message: input.error.issues[0]?.message ?? "Data kategori tidak valid.",
      },
      { status: 400 },
    );
  }

  const result = await createCategory(authorization.actor, input.data);
  if (result.status === "conflict") {
    return Response.json(
      { message: "Kategori dengan nama tersebut sudah ada." },
      { status: 409 },
    );
  }

  return Response.json(result.category, { status: 201 });
}

export async function PATCH(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "categories.manage");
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

  const input = updateCategorySchema.safeParse(body.value);
  if (!input.success) {
    return Response.json(
      {
        message:
          input.error.issues[0]?.message ?? "Perubahan kategori tidak valid.",
      },
      { status: 400 },
    );
  }

  const result = await updateCategory(authorization.actor, input.data);
  if (result.status === "not_found") {
    return Response.json(
      { message: "Kategori tidak ditemukan." },
      { status: 404 },
    );
  }
  if (result.status === "conflict") {
    return Response.json(
      { message: "Kategori dengan nama tersebut sudah ada." },
      { status: 409 },
    );
  }

  return Response.json(result.category);
}

export async function DELETE(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "categories.manage");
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
      { message: input.error.issues[0]?.message ?? "ID kategori tidak valid." },
      { status: 400 },
    );
  }

  const result = await deleteCategory(authorization.actor, input.data.id);
  if (result.status === "not_found") {
    return Response.json(
      { message: "Kategori tidak ditemukan." },
      { status: 404 },
    );
  }
  if (result.status === "assigned_to_customer") {
    return Response.json(
      {
        message:
          "Kategori tidak dapat dihapus selama masih digunakan pelanggan.",
      },
      { status: 409 },
    );
  }

  return new Response(null, { status: 204 });
}
