"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  customerStatusLabels,
  customerStatuses,
} from "@/lib/customer-statuses";
import {
  createCustomerSchema,
  updateCustomerSchema,
  type CustomerDto,
  type ResidentAccountOption,
} from "@/lib/customer-schemas";
import type { CategoryDto, RegionDto } from "@/lib/master-data-schemas";
import { regionLevelLabels } from "@/lib/region-levels";
import { getResponseFailureMessage } from "@/lib/response-message";

interface CustomerPanelProps {
  categories: CategoryDto[];
  customers: CustomerDto[];
  regions: RegionDto[];
  residents: ResidentAccountOption[];
}

function formatRegion(region: RegionDto, regions: RegionDto[]): string {
  const parent = regions.find((candidate) => candidate.id === region.parentId);
  return `${regionLevelLabels[region.level]} ${region.name} (${region.code})${
    parent ? ` · ${parent.name}` : ""
  }`;
}

function readFormData(formData: FormData) {
  return {
    name: formData.get("name"),
    nationalId: formData.get("nationalId") || null,
    phone: formData.get("phone"),
    address: formData.get("address"),
    regionId: formData.get("regionId"),
    categoryId: formData.get("categoryId"),
    serviceStartDate: formData.get("serviceStartDate"),
    status: formData.get("status"),
    serviceStoppedOn:
      formData.get("status") === "aktif"
        ? null
        : formData.get("serviceStoppedOn") || null,
    residentUserId: formData.get("residentUserId") || null,
  };
}

export function CustomerPanel({
  categories,
  customers,
  regions,
  residents,
}: CustomerPanelProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pendingAction, setPendingAction] = useState("");

  async function sendMutation(
    method: "POST" | "PATCH",
    input: unknown,
    action: string,
    successMessage: string,
  ): Promise<boolean> {
    setPendingAction(action);
    setMessage("");

    let response: Response;
    try {
      response = await fetch("/api/customers", {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      });
    } catch (error) {
      if (error instanceof TypeError) {
        setMessage("Tidak dapat menghubungi server.");
        setPendingAction("");
        return false;
      }

      throw error;
    }

    if (!response.ok) {
      setMessage(await getResponseFailureMessage(response));
      setPendingAction("");
      return false;
    }

    setMessage(successMessage);
    setPendingAction("");
    router.refresh();
    return true;
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = createCustomerSchema.safeParse(
      readFormData(new FormData(form)),
    );

    if (!input.success) {
      setMessage(
        input.error.issues[0]?.message ?? "Data pelanggan tidak valid.",
      );
      return;
    }

    if (
      await sendMutation(
        "POST",
        input.data,
        "create",
        "Pelanggan berhasil dibuat.",
      )
    ) {
      form.reset();
    }
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const input = updateCustomerSchema.safeParse({
      id: formData.get("id"),
      ...readFormData(formData),
    });

    if (!input.success) {
      setMessage(
        input.error.issues[0]?.message ?? "Perubahan pelanggan tidak valid.",
      );
      return;
    }

    await sendMutation(
      "PATCH",
      input.data,
      input.data.id,
      "Perubahan pelanggan berhasil disimpan.",
    );
  }

  function customerForm(customer?: CustomerDto) {
    return (
      <>
        {customer ? (
          <input name="id" type="hidden" value={customer.id} />
        ) : null}
        <label className="space-y-1 text-sm font-medium text-slate-700">
          Nama
          <input
            autoComplete="name"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
            defaultValue={customer?.name ?? ""}
            maxLength={255}
            name="name"
            required
          />
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700">
          NIK (opsional)
          <input
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
            defaultValue={customer?.nationalId ?? ""}
            inputMode="numeric"
            maxLength={16}
            name="nationalId"
            pattern="[0-9]{16}"
          />
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700">
          Nomor HP
          <input
            autoComplete="tel"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
            defaultValue={customer?.phone ?? ""}
            maxLength={32}
            name="phone"
            required
            type="tel"
          />
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700">
          Tanggal mulai layanan
          <input
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
            defaultValue={customer?.serviceStartDate ?? ""}
            name="serviceStartDate"
            required
            type="date"
          />
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700">
          Wilayah
          <select
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
            defaultValue={customer?.regionId ?? ""}
            name="regionId"
            required
          >
            <option disabled value="">
              Pilih wilayah
            </option>
            {regions.map((region) => (
              <option key={region.id} value={region.id}>
                {formatRegion(region, regions)}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700">
          Kategori
          <select
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
            defaultValue={customer?.categoryId ?? ""}
            name="categoryId"
            required
          >
            <option disabled value="">
              Pilih kategori
            </option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700 sm:col-span-2">
          Alamat
          <textarea
            autoComplete="street-address"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
            defaultValue={customer?.address ?? ""}
            maxLength={1000}
            name="address"
            required
            rows={2}
          />
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700">
          Status
          <select
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
            defaultValue={customer?.status ?? "aktif"}
            name="status"
          >
            {customerStatuses.map((status) => (
              <option key={status} value={status}>
                {customerStatusLabels[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700">
          Tanggal berhenti layanan
          <input
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
            defaultValue={customer?.serviceStoppedOn ?? ""}
            name="serviceStoppedOn"
            type="date"
          />
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700 sm:col-span-2">
          Akun warga (opsional)
          <select
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
            defaultValue={customer?.residentUserId ?? ""}
            name="residentUserId"
          >
            <option value="">Tidak ditautkan</option>
            {residents.map((resident) => (
              <option key={resident.id} value={resident.id}>
                {resident.name} ({resident.email})
              </option>
            ))}
          </select>
        </label>
      </>
    );
  }

  return (
    <div className="space-y-8">
      {message ? (
        <p aria-live="polite" className="text-sm text-slate-700" role="status">
          {message}
        </p>
      ) : null}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-semibold text-slate-950">
          Tambah pelanggan
        </h2>
        <form
          aria-label="Tambah pelanggan"
          className="mt-5 grid gap-4 sm:grid-cols-2"
          onSubmit={handleCreate}
        >
          {customerForm()}
          <button
            className="rounded-md bg-teal-800 px-4 py-2 font-medium text-white disabled:opacity-60 sm:col-span-2"
            disabled={pendingAction !== ""}
            type="submit"
          >
            Tambah pelanggan
          </button>
        </form>
      </section>
      <section className="space-y-5">
        <h2 className="text-xl font-semibold text-slate-950">
          Daftar pelanggan ({customers.length})
        </h2>
        {customers.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-6 text-slate-600">
            Belum ada pelanggan yang cocok dengan pencarian.
          </p>
        ) : (
          <ul className="space-y-5">
            {customers.map((customer) => (
              <li
                className="rounded-xl border border-slate-200 bg-white p-6"
                key={customer.id}
              >
                <div className="mb-5">
                  <h3 className="text-lg font-semibold text-slate-950">
                    {customer.name} · {customer.code}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {customerStatusLabels[customer.status]} ·{" "}
                    {customer.regionName} ({customer.regionCode}) ·{" "}
                    {customer.categoryName}
                  </p>
                  {customer.residentUserId ? (
                    <p className="mt-1 text-sm text-slate-600">
                      Akun warga: {customer.residentName} (
                      {customer.residentEmail})
                    </p>
                  ) : null}
                </div>
                <form
                  aria-label={`Ubah pelanggan ${customer.code}`}
                  className="grid gap-4 sm:grid-cols-2"
                  onSubmit={handleUpdate}
                >
                  {customerForm(customer)}
                  <button
                    className="rounded-md border border-slate-300 px-4 py-2 font-medium text-slate-800 disabled:opacity-60 sm:col-span-2"
                    disabled={pendingAction !== ""}
                    type="submit"
                  >
                    Simpan perubahan
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
