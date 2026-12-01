import { authorizeRequest } from "@/server/auth/request-authorization";
import {
  createManagedUserSchema,
  updateManagedUserSchema,
} from "@/lib/user-management-schemas";
import {
  createManagedUser,
  updateManagedUser,
} from "@/server/services/user-management";
import { readJsonBody } from "@/server/http/read-json-body";

export async function POST(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "users.manage");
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

  const input = createManagedUserSchema.safeParse(body.value);
  if (!input.success) {
    return Response.json(
      { message: input.error.issues[0]?.message ?? "Data akun tidak valid." },
      { status: 400 },
    );
  }

  const result = await createManagedUser(authorization.actor, input.data);
  if (result.status === "conflict") {
    return Response.json(
      { message: "Email tersebut sudah digunakan." },
      { status: 409 },
    );
  }
  if (result.status === "invalid_region") {
    return Response.json(
      { message: "Wilayah yang dipilih tidak ditemukan." },
      { status: 400 },
    );
  }

  return Response.json(result.user, { status: 201 });
}

export async function PATCH(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "users.manage");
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

  const input = updateManagedUserSchema.safeParse(body.value);
  if (!input.success) {
    return Response.json(
      {
        message:
          input.error.issues[0]?.message ?? "Perubahan akun tidak valid.",
      },
      { status: 400 },
    );
  }

  const result = await updateManagedUser(authorization.actor, input.data);
  if (result.status === "not_found") {
    return Response.json({ message: "Akun tidak ditemukan." }, { status: 404 });
  }
  if (result.status === "self_role_change") {
    return Response.json(
      { message: "Anda tidak dapat mengubah peran akun sendiri." },
      { status: 403 },
    );
  }
  if (result.status === "linked_to_customer") {
    return Response.json(
      { message: "Akun warga masih tertaut ke pelanggan." },
      { status: 409 },
    );
  }
  if (result.status === "region_required") {
    return Response.json(
      { message: "Peran petugas harus memiliki ID wilayah." },
      { status: 400 },
    );
  }
  if (result.status === "invalid_region") {
    return Response.json(
      { message: "Wilayah yang dipilih tidak ditemukan." },
      { status: 400 },
    );
  }

  return Response.json(result.user);
}
