"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { ApplicationRole } from "@/lib/roles";
import { formatRupiah } from "@/lib/money";
import {
  createTariffProposalSchema,
  decideTariffSchema,
  type TariffDto,
} from "@/lib/tariff-schemas";
import type { CategoryDto, RegionDto } from "@/lib/master-data-schemas";
import { getResponseFailureMessage } from "@/lib/response-message";

interface TariffPanelProps {
  categories: CategoryDto[];
  regions: RegionDto[];
  role: ApplicationRole;
  tariffs: TariffDto[];
}

const statusLabels: Record<TariffDto["status"], string> = {
  diusulkan: "Menunggu keputusan",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
};

function formatRegion(region: RegionDto, regions: RegionDto[]): string {
  const parent = regions.find((candidate) => candidate.id === region.parentId);
  return `${region.name} (${region.code})${parent ? ` · ${parent.name}` : ""}`;
}

export function TariffPanel({
  categories,
  regions,
  role,
  tariffs,
}: TariffPanelProps) {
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
      response = await fetch("/api/tariffs", {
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

  async function handleProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const rawAmount = formData.get("amountRupiah");
    const input = createTariffProposalSchema.safeParse({
      categoryId: formData.get("categoryId"),
      regionId: formData.get("regionId") || null,
      amountRupiah:
        typeof rawAmount === "string" && rawAmount.trim() !== ""
          ? Number(rawAmount)
          : Number.NaN,
      effectiveFrom: formData.get("effectiveFrom"),
      legalBasis: formData.get("legalBasis"),
    });

    if (!input.success) {
      setMessage(input.error.issues[0]?.message ?? "Usulan tarif tidak valid.");
      return;
    }

    if (
      await sendMutation(
        "POST",
        input.data,
        "proposal",
        "Usulan tarif berhasil dikirim kepada Ketua.",
      )
    ) {
      form.reset();
    }
  }

  async function handleDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const submitter =
      event.nativeEvent instanceof SubmitEvent
        ? event.nativeEvent.submitter
        : null;
    const input = decideTariffSchema.safeParse({
      id: formData.get("id"),
      status: submitter instanceof HTMLButtonElement ? submitter.value : null,
      reason: formData.get("reason"),
    });

    if (!input.success) {
      setMessage(
        input.error.issues[0]?.message ?? "Keputusan tarif tidak valid.",
      );
      return;
    }

    await sendMutation(
      "PATCH",
      input.data,
      `decision-${input.data.id}`,
      input.data.status === "disetujui"
        ? "Tarif berhasil disetujui."
        : "Usulan tarif berhasil ditolak.",
    );
  }

  return (
    <div className="space-y-8">
      {role === "bendahara" ? (
        <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">
              Usulkan tarif
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Tarif yang telah disetujui tidak diubah. Ajukan perubahan sebagai
              versi baru.
            </p>
          </div>
          <form
            aria-label="Usulkan tarif"
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={handleProposal}
          >
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Kategori pelanggan
              <select
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
                name="categoryId"
                required
              >
                <option value="">Pilih kategori</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Wilayah (opsional)
              <select
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
                name="regionId"
                defaultValue=""
              >
                <option value="">Semua wilayah</option>
                {regions.map((region) => (
                  <option key={region.id} value={region.id}>
                    {formatRegion(region, regions)}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Tarif per bulan (Rupiah)
              <input
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
                min={1}
                max={2_147_483_647}
                name="amountRupiah"
                required
                step={1}
                type="number"
              />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Berlaku mulai
              <input
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
                name="effectiveFrom"
                required
                type="date"
              />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700 sm:col-span-2">
              Nomor dasar hukum
              <input
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
                maxLength={255}
                name="legalBasis"
                required
              />
            </label>
            <button
              className="rounded-md bg-teal-800 px-4 py-2 font-medium text-white disabled:opacity-60 sm:col-span-2"
              disabled={pendingAction !== "" || categories.length === 0}
              type="submit"
            >
              {pendingAction === "proposal"
                ? "Mengirim..."
                : "Kirim usulan tarif"}
            </button>
          </form>
          {categories.length === 0 ? (
            <p className="text-sm text-slate-600">
              Tambahkan kategori pelanggan sebelum mengusulkan tarif.
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-950">
            Riwayat tarif
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Semua usulan dan keputusan tersimpan sebagai riwayat versi.
          </p>
        </div>
        {tariffs.length === 0 ? (
          <p className="rounded-lg border border-slate-200 p-4 text-slate-600">
            Belum ada usulan tarif.
          </p>
        ) : (
          <ul className="space-y-4">
            {tariffs.map((tariff) => {
              const region = regions.find(
                (candidate) => candidate.id === tariff.regionId,
              );

              return (
                <li
                  className="space-y-3 rounded-lg border border-slate-200 p-4"
                  key={tariff.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-slate-950">
                        {tariff.categoryName} ·{" "}
                        {region
                          ? formatRegion(region, regions)
                          : "Semua wilayah"}
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        {formatRupiah(tariff.amountRupiah)} per bulan · berlaku
                        mulai {tariff.effectiveFrom}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        Dasar hukum: {tariff.legalBasis}
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700">
                      {statusLabels[tariff.status]}
                    </span>
                  </div>
                  {tariff.decisionReason ? (
                    <p className="text-sm text-slate-700">
                      Alasan keputusan: {tariff.decisionReason}
                    </p>
                  ) : null}
                  {role === "ketua" && tariff.status === "diusulkan" ? (
                    <form
                      aria-label={`Putuskan tarif ${tariff.categoryName}, ${
                        region ? formatRegion(region, regions) : "Semua wilayah"
                      }, berlaku ${tariff.effectiveFrom}`}
                      className="space-y-3 border-t border-slate-200 pt-3"
                      onSubmit={handleDecision}
                    >
                      <input name="id" type="hidden" value={tariff.id} />
                      <label className="block space-y-1 text-sm font-medium text-slate-700">
                        Alasan keputusan
                        <textarea
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
                          maxLength={1000}
                          name="reason"
                          required
                          rows={3}
                        />
                      </label>
                      <div className="flex flex-wrap gap-3">
                        <button
                          className="rounded-md bg-teal-800 px-4 py-2 font-medium text-white disabled:opacity-60"
                          disabled={pendingAction !== ""}
                          name="status"
                          type="submit"
                          value="disetujui"
                        >
                          {pendingAction === `decision-${tariff.id}`
                            ? "Menyimpan..."
                            : "Setujui"}
                        </button>
                        <button
                          className="rounded-md border border-red-300 px-4 py-2 font-medium text-red-800 disabled:opacity-60"
                          disabled={pendingAction !== ""}
                          name="status"
                          type="submit"
                          value="ditolak"
                        >
                          Tolak
                        </button>
                      </div>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {message ? (
        <p className="text-sm text-slate-700" role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}
