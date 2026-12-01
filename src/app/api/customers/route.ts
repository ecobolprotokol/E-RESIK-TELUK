import {
  createCustomerSchema,
  updateCustomerSchema,
} from "@/lib/customer-schemas";
import { authorizeRequest } from "@/server/auth/request-authorization";
import { readJsonBody } from "@/server/http/read-json-body";
import { createCustomer, updateCustomer } from "@/server/services/customers";

export async function POST(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "customers.manage");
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

  const input = createCustomerSchema.safeParse(body.value);
  if (!input.success) {
    return Response.json(
      {
        message:
          input.error.issues[0]?.message ?? "Data pelanggan tidak valid.",
      },
      { status: 400 },
    );
  }

  const result = await createCustomer(authorization.actor, input.data);
  if (result.status === "invalid_region") {
    return Response.json(
      { message: "Wilayah yang dipilih tidak ditemukan." },
      { status: 400 },
    );
  }
  if (result.status === "invalid_category") {
    return Response.json(
      { message: "Kategori yang dipilih tidak ditemukan." },
      { status: 400 },
    );
  }
  if (result.status === "invalid_resident") {
    return Response.json(
      { message: "Pilih akun warga aktif yang tersedia." },
      { status: 400 },
    );
  }
  if (result.status === "resident_already_linked") {
    return Response.json(
      { message: "Akun warga tersebut sudah tertaut ke pelanggan lain." },
      { status: 409 },
    );
  }
  if (result.status === "code_exhausted") {
    return Response.json(
      { message: "Nomor kode pelanggan telah mencapai batas enam digit." },
      { status: 409 },
    );
  }

  return Response.json(result.customer, { status: 201 });
}

export async function PATCH(request: Request): Promise<Response> {
  const authorization = await authorizeRequest(request, "customers.manage");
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

  const input = updateCustomerSchema.safeParse(body.value);
  if (!input.success) {
    return Response.json(
      {
        message:
          input.error.issues[0]?.message ?? "Perubahan pelanggan tidak valid.",
      },
      { status: 400 },
    );
  }

  const result = await updateCustomer(authorization.actor, input.data);
  if (result.status === "not_found") {
    return Response.json(
      { message: "Pelanggan tidak ditemukan." },
      { status: 404 },
    );
  }
  if (result.status === "invalid_region") {
    return Response.json(
      { message: "Wilayah yang dipilih tidak ditemukan." },
      { status: 400 },
    );
  }
  if (result.status === "invalid_category") {
    return Response.json(
      { message: "Kategori yang dipilih tidak ditemukan." },
      { status: 400 },
    );
  }
  if (result.status === "invalid_resident") {
    return Response.json(
      { message: "Pilih akun warga aktif yang tersedia." },
      { status: 400 },
    );
  }
  if (result.status === "resident_already_linked") {
    return Response.json(
      { message: "Akun warga tersebut sudah tertaut ke pelanggan lain." },
      { status: 409 },
    );
  }

  return Response.json(result.customer);
}
