"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { regionLevelLabels } from "@/lib/region-levels";
import { applicationRoleLabels, applicationRoles } from "@/lib/roles";
import type { RegionDto } from "@/lib/master-data-schemas";
import { getResponseFailureMessage } from "@/lib/response-message";
import {
  createManagedUserSchema,
  updateManagedUserSchema,
  type ManagedUserDto,
  type UpdateManagedUserInput,
} from "@/lib/user-management-schemas";

interface UserManagementPanelProps {
  regions: RegionDto[];
  users: ManagedUserDto[];
}

function formatRegion(region: RegionDto, regions: RegionDto[]): string {
  const parent = regions.find((candidate) => candidate.id === region.parentId);
  return `${regionLevelLabels[region.level]} ${region.name} (${region.code})${
    parent ? ` · ${parent.name}` : ""
  }`;
}

export function UserManagementPanel({
  regions,
  users,
}: UserManagementPanelProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pendingAction, setPendingAction] = useState("");

  async function sendUpdate(input: UpdateManagedUserInput): Promise<void> {
    setPendingAction(input.userId);
    setMessage("");

    let response: Response;
    try {
      response = await fetch("/api/users", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      });
    } catch (error) {
      if (error instanceof TypeError) {
        setMessage("Tidak dapat menghubungi server.");
        setPendingAction("");
        return;
      }

      throw error;
    }

    if (!response.ok) {
      setMessage(await getResponseFailureMessage(response));
      setPendingAction("");
      return;
    }

    setMessage("Perubahan akun berhasil disimpan.");
    setPendingAction("");
    router.refresh();
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    const form = event.currentTarget;
    const formData = new FormData(form);
    const parsedInput = createManagedUserSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
      role: formData.get("role"),
      regionId: formData.get("regionId") || null,
    });

    if (!parsedInput.success) {
      setMessage(
        parsedInput.error.issues[0]?.message ?? "Data akun tidak valid.",
      );
      return;
    }

    setPendingAction("create");

    let response: Response;
    try {
      response = await fetch("/api/users", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsedInput.data),
      });
    } catch (error) {
      if (error instanceof TypeError) {
        setMessage("Tidak dapat menghubungi server.");
        setPendingAction("");
        return;
      }

      throw error;
    }

    if (!response.ok) {
      setMessage(await getResponseFailureMessage(response));
      setPendingAction("");
      return;
    }

    form.reset();
    setMessage("Akun berhasil dibuat.");
    setPendingAction("");
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-semibold text-slate-950">Buat akun</h2>
        <form
          aria-label="Buat akun"
          className="mt-5 grid gap-4 sm:grid-cols-2"
          onSubmit={handleCreate}
        >
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Nama
            <input
              autoComplete="name"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
              maxLength={255}
              name="name"
              required
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Email
            <input
              autoComplete="email"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
              name="email"
              required
              type="email"
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Kata sandi awal
            <input
              autoComplete="new-password"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
              minLength={12}
              name="password"
              required
              type="password"
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Peran
            <select
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
              defaultValue=""
              name="role"
              required
            >
              <option disabled value="">
                Pilih peran
              </option>
              {applicationRoles.map((role) => (
                <option key={role} value={role}>
                  {applicationRoleLabels[role]}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700 sm:col-span-2">
            Wilayah
            <select
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
              defaultValue=""
              name="regionId"
            >
              <option value="">Tanpa wilayah</option>
              {regions.map((region) => (
                <option key={region.id} value={region.id}>
                  {formatRegion(region, regions)}
                </option>
              ))}
            </select>
            <span className="block font-normal text-slate-500">
              Wajib untuk akun Seksi Iuran, Operasional, dan Penyuluhan.
            </span>
          </label>
          <button
            className="rounded-md bg-teal-800 px-4 py-2 font-medium text-white disabled:opacity-60 sm:col-span-2"
            disabled={pendingAction !== ""}
            type="submit"
          >
            {pendingAction === "create" ? "Membuat akun..." : "Buat akun"}
          </button>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-slate-950">Akun terdaftar</h2>
        {users.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-6 text-slate-600">
            Belum ada akun.
          </p>
        ) : (
          users.map((user) => (
            <article
              className="rounded-xl border border-slate-200 bg-white p-6"
              key={user.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-slate-950">{user.name}</h3>
                  <p className="text-sm text-slate-600">{user.email}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    Status: {user.isActive ? "Aktif" : "Nonaktif"}
                  </p>
                </div>
                <button
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 disabled:opacity-60"
                  disabled={pendingAction !== ""}
                  onClick={() =>
                    void sendUpdate({
                      userId: user.id,
                      isActive: !user.isActive,
                    })
                  }
                  type="button"
                >
                  {user.isActive ? "Nonaktifkan" : "Aktifkan"}
                </button>
              </div>
              <form
                className="mt-5 grid gap-4 sm:grid-cols-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const formData = new FormData(event.currentTarget);
                  const parsedInput = updateManagedUserSchema.safeParse({
                    userId: user.id,
                    role: formData.get("role"),
                    regionId: formData.get("regionId") || null,
                  });

                  if (!parsedInput.success) {
                    setMessage(
                      parsedInput.error.issues[0]?.message ??
                        "Perubahan akun tidak valid.",
                    );
                    return;
                  }

                  void sendUpdate(parsedInput.data);
                }}
              >
                <label className="space-y-1 text-sm font-medium text-slate-700">
                  Peran
                  <select
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
                    defaultValue={user.role}
                    name="role"
                  >
                    {applicationRoles.map((role) => (
                      <option key={role} value={role}>
                        {applicationRoleLabels[role]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-sm font-medium text-slate-700">
                  Wilayah
                  <select
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
                    defaultValue={user.regionId ?? ""}
                    name="regionId"
                  >
                    <option value="">Tanpa wilayah</option>
                    {user.regionId &&
                    !regions.some((region) => region.id === user.regionId) ? (
                      <option value={user.regionId}>
                        Wilayah belum terdaftar
                      </option>
                    ) : null}
                    {regions.map((region) => (
                      <option key={region.id} value={region.id}>
                        {formatRegion(region, regions)}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="self-end rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 disabled:opacity-60"
                  disabled={pendingAction !== ""}
                  type="submit"
                >
                  {pendingAction === user.id ? "Menyimpan..." : "Simpan"}
                </button>
              </form>
            </article>
          ))
        )}
      </section>
      <p aria-live="polite" className="text-sm text-slate-700">
        {message}
      </p>
    </div>
  );
}
