"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  createCategorySchema,
  createRegionSchema,
  updateCategorySchema,
  updateRegionSchema,
  type CategoryDto,
  type RegionDto,
} from "@/lib/master-data-schemas";
import { regionLevelLabels, regionLevels } from "@/lib/region-levels";
import { getResponseFailureMessage } from "@/lib/response-message";

interface MasterDataPanelProps {
  categories: CategoryDto[];
  regions: RegionDto[];
}

function expectedParentLevel(level: RegionDto["level"] | "rw") {
  if (level === "rt") {
    return "rw";
  }
  if (level === "blok") {
    return "rt";
  }
  return null;
}

function formatRegion(region: RegionDto, regions: RegionDto[]): string {
  const parent = regions.find((candidate) => candidate.id === region.parentId);
  return `${regionLevelLabels[region.level]} ${region.name} (${region.code})${
    parent ? ` · ${parent.name}` : ""
  }`;
}

export function MasterDataPanel({ categories, regions }: MasterDataPanelProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pendingAction, setPendingAction] = useState("");
  const [newRegionLevel, setNewRegionLevel] =
    useState<(typeof regionLevels)[number]>("rw");

  async function sendMutation(
    path: string,
    method: "POST" | "PATCH" | "DELETE",
    body: unknown,
    action: string,
    successMessage: string,
  ): Promise<boolean> {
    setPendingAction(action);
    setMessage("");

    let response: Response;
    try {
      response = await fetch(path, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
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

  async function handleCreateRegion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const input = createRegionSchema.safeParse({
      code: formData.get("code"),
      name: formData.get("name"),
      level: formData.get("level"),
      parentId: formData.get("parentId") || null,
    });

    if (!input.success) {
      setMessage(input.error.issues[0]?.message ?? "Data wilayah tidak valid.");
      return;
    }

    if (
      await sendMutation(
        "/api/regions",
        "POST",
        input.data,
        "create-region",
        "Wilayah berhasil dibuat.",
      )
    ) {
      form.reset();
      setNewRegionLevel("rw");
    }
  }

  async function handleCreateCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = createCategorySchema.safeParse({
      name: new FormData(form).get("name"),
    });

    if (!input.success) {
      setMessage(
        input.error.issues[0]?.message ?? "Data kategori tidak valid.",
      );
      return;
    }

    if (
      await sendMutation(
        "/api/categories",
        "POST",
        input.data,
        "create-category",
        "Kategori berhasil dibuat.",
      )
    ) {
      form.reset();
    }
  }

  return (
    <div className="space-y-8">
      <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-950">Wilayah</h2>
          <p className="mt-1 text-sm text-slate-600">
            Susun wilayah berjenjang RW, RT, lalu blok. Kode wilayah bersifat
            tetap setelah dibuat.
          </p>
        </div>
        <form
          aria-label="Tambah wilayah"
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={handleCreateRegion}
        >
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Kode wilayah
            <input
              autoCapitalize="characters"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
              maxLength={32}
              name="code"
              required
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Nama wilayah
            <input
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
              maxLength={255}
              name="name"
              required
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Tingkat
            <select
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
              name="level"
              onChange={(event) =>
                setNewRegionLevel(
                  event.target.value as (typeof regionLevels)[number],
                )
              }
              value={newRegionLevel}
            >
              {regionLevels.map((level) => (
                <option key={level} value={level}>
                  {regionLevelLabels[level]}
                </option>
              ))}
            </select>
          </label>
          {expectedParentLevel(newRegionLevel) ? (
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Wilayah induk
              <select
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
                name="parentId"
                required
              >
                <option value="">Pilih wilayah induk</option>
                {regions
                  .filter(
                    (region) =>
                      region.level === expectedParentLevel(newRegionLevel),
                  )
                  .map((region) => (
                    <option key={region.id} value={region.id}>
                      {formatRegion(region, regions)}
                    </option>
                  ))}
              </select>
            </label>
          ) : (
            <input name="parentId" type="hidden" value="" />
          )}
          <button
            className="rounded-md bg-teal-800 px-4 py-2 font-medium text-white disabled:opacity-60 sm:col-span-2"
            disabled={pendingAction !== ""}
            type="submit"
          >
            {pendingAction === "create-region"
              ? "Menyimpan..."
              : "Tambah wilayah"}
          </button>
        </form>

        {regions.length === 0 ? (
          <p className="rounded-lg border border-slate-200 p-4 text-slate-600">
            Belum ada wilayah.
          </p>
        ) : (
          <ul className="space-y-3">
            {regions.map((region) => {
              const parentLevel = expectedParentLevel(region.level);
              const parentOptions = regions.filter(
                (candidate) =>
                  candidate.level === parentLevel && candidate.id !== region.id,
              );

              return (
                <li
                  className="rounded-lg border border-slate-200 p-4"
                  key={region.id}
                >
                  <form
                    aria-label={`Ubah wilayah ${region.code}`}
                    className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const formData = new FormData(event.currentTarget);
                      const input = updateRegionSchema.safeParse({
                        id: region.id,
                        name: formData.get("name"),
                        ...(parentLevel
                          ? { parentId: formData.get("parentId") || null }
                          : {}),
                      });

                      if (!input.success) {
                        setMessage(
                          input.error.issues[0]?.message ??
                            "Perubahan wilayah tidak valid.",
                        );
                        return;
                      }

                      void sendMutation(
                        "/api/regions",
                        "PATCH",
                        input.data,
                        `update-region-${region.id}`,
                        "Perubahan wilayah berhasil disimpan.",
                      );
                    }}
                  >
                    <label className="space-y-1 text-sm font-medium text-slate-700">
                      {regionLevelLabels[region.level]} · {region.code}
                      <input
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
                        defaultValue={region.name}
                        maxLength={255}
                        name="name"
                        required
                      />
                    </label>
                    {parentLevel ? (
                      <label className="space-y-1 text-sm font-medium text-slate-700">
                        Wilayah induk
                        <select
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
                          defaultValue={region.parentId ?? ""}
                          name="parentId"
                          required
                        >
                          <option value="">Pilih wilayah induk</option>
                          {parentOptions.map((parent) => (
                            <option key={parent.id} value={parent.id}>
                              {formatRegion(parent, regions)}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <p className="self-end text-sm text-slate-600">
                        Wilayah tingkat atas
                      </p>
                    )}
                    <button
                      className="self-end rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 disabled:opacity-60"
                      disabled={pendingAction !== ""}
                      type="submit"
                    >
                      {pendingAction === `update-region-${region.id}`
                        ? "Menyimpan..."
                        : "Simpan"}
                    </button>
                  </form>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="text-sm text-slate-600">
                      {formatRegion(region, regions)}
                    </p>
                    <button
                      className="rounded-md border border-red-300 px-3 py-2 text-sm font-medium text-red-800 disabled:opacity-60"
                      disabled={pendingAction !== ""}
                      onClick={() =>
                        void sendMutation(
                          "/api/regions",
                          "DELETE",
                          { id: region.id },
                          `delete-region-${region.id}`,
                          "Wilayah berhasil dihapus.",
                        )
                      }
                      type="button"
                    >
                      Hapus
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-950">
            Kategori pelanggan
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Kategori digunakan untuk mengelompokkan pelanggan, misalnya rumah
            tangga, warung, usaha, atau fasilitas umum.
          </p>
        </div>
        <form
          aria-label="Tambah kategori"
          className="flex flex-col gap-3 sm:flex-row"
          onSubmit={handleCreateCategory}
        >
          <label className="flex-1 space-y-1 text-sm font-medium text-slate-700">
            Nama kategori
            <input
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
              maxLength={255}
              name="name"
              required
            />
          </label>
          <button
            className="self-end rounded-md bg-teal-800 px-4 py-2 font-medium text-white disabled:opacity-60"
            disabled={pendingAction !== ""}
            type="submit"
          >
            {pendingAction === "create-category"
              ? "Menyimpan..."
              : "Tambah kategori"}
          </button>
        </form>
        {categories.length === 0 ? (
          <p className="rounded-lg border border-slate-200 p-4 text-slate-600">
            Belum ada kategori.
          </p>
        ) : (
          <ul className="space-y-3">
            {categories.map((category) => (
              <li
                className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 p-4"
                key={category.id}
              >
                <form
                  aria-label={`Ubah kategori ${category.name}`}
                  className="flex min-w-64 flex-1 items-end gap-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const input = updateCategorySchema.safeParse({
                      id: category.id,
                      name: new FormData(event.currentTarget).get("name"),
                    });

                    if (!input.success) {
                      setMessage(
                        input.error.issues[0]?.message ??
                          "Perubahan kategori tidak valid.",
                      );
                      return;
                    }

                    void sendMutation(
                      "/api/categories",
                      "PATCH",
                      input.data,
                      `update-category-${category.id}`,
                      "Perubahan kategori berhasil disimpan.",
                    );
                  }}
                >
                  <label className="flex-1 space-y-1 text-sm font-medium text-slate-700">
                    Nama kategori
                    <input
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
                      defaultValue={category.name}
                      maxLength={255}
                      name="name"
                      required
                    />
                  </label>
                  <button
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 disabled:opacity-60"
                    disabled={pendingAction !== ""}
                    type="submit"
                  >
                    {pendingAction === `update-category-${category.id}`
                      ? "Menyimpan..."
                      : "Simpan"}
                  </button>
                </form>
                <button
                  className="rounded-md border border-red-300 px-3 py-2 text-sm font-medium text-red-800 disabled:opacity-60"
                  disabled={pendingAction !== ""}
                  onClick={() =>
                    void sendMutation(
                      "/api/categories",
                      "DELETE",
                      { id: category.id },
                      `delete-category-${category.id}`,
                      "Kategori berhasil dihapus.",
                    )
                  }
                  type="button"
                >
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p aria-live="polite" className="text-sm text-slate-700">
        {message}
      </p>
    </div>
  );
}
