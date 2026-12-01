"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { formatRupiah } from "@/lib/money";
import {
  billGenerationSchema,
  billGenerationSummarySchema,
  type BillDto,
} from "@/lib/bill-schemas";
import { getResponseFailureMessage } from "@/lib/response-message";

interface BillPanelProps {
  bills: BillDto[];
  period: string;
  regionId: string;
  regionName: string;
}

const billStatusLabels: Record<BillDto["status"], string> = {
  draf: "Draf",
  terbit: "Terbit",
  sebagian: "Sebagian dibayar",
  lunas: "Lunas",
  dibatalkan: "Dibatalkan",
};

export function BillPanel({
  bills,
  period: initialPeriod,
  regionId,
  regionName,
}: BillPanelProps) {
  const router = useRouter();
  const [period, setPeriod] = useState(initialPeriod);
  const [message, setMessage] = useState("");
  const [previewSummary, setPreviewSummary] = useState<{
    count: number;
    totalRupiah: number;
    alreadyGeneratedCount: number;
  } | null>(null);
  const [pendingAction, setPendingAction] = useState("");

  async function handleGeneration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const submitter =
      event.nativeEvent instanceof SubmitEvent
        ? event.nativeEvent.submitter
        : null;
    const input = billGenerationSchema.safeParse({
      mode: submitter instanceof HTMLButtonElement ? submitter.value : null,
      period: formData.get("period"),
      regionId: formData.get("regionId"),
    });

    if (!input.success) {
      setMessage(
        input.error.issues[0]?.message ?? "Permintaan tagihan tidak valid.",
      );
      return;
    }

    setPendingAction(input.data.mode);
    setMessage("");
    setPreviewSummary(null);

    let response: Response;
    try {
      response = await fetch("/api/bills", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input.data),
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

    const summary = billGenerationSummarySchema.safeParse(
      await response.json(),
    );
    if (!summary.success) {
      throw new Error("Respons server untuk proses tagihan tidak valid.");
    }

    if (input.data.mode === "preview") {
      setPreviewSummary({
        count: summary.data.newBillsCount,
        totalRupiah: summary.data.totalRupiah,
        alreadyGeneratedCount: summary.data.alreadyGeneratedCount,
      });
      setMessage(
        summary.data.status === "ready"
          ? "Pratinjau tagihan berhasil dibuat."
          : "Tidak ada tagihan baru untuk diterbitkan.",
      );
      setPendingAction("");
      return;
    }

    setMessage(
      summary.data.newBillsCount > 0
        ? `${summary.data.newBillsCount} tagihan berhasil diterbitkan.`
        : "Tidak ada tagihan baru; seluruh tagihan periode ini sudah tersedia.",
    );
    setPendingAction("");
    if (summary.data.newBillsCount > 0) {
      router.push(`/bills?period=${encodeURIComponent(input.data.period)}`);
    }
    router.refresh();
  }

  async function handleCancel(billId: string) {
    setPendingAction(`cancel-${billId}`);
    setMessage("");

    let response: Response;
    try {
      response = await fetch("/api/bills/cancel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: billId }),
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

    setMessage("Tagihan berhasil dibatalkan.");
    setPendingAction("");
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-950">
            Terbitkan tagihan
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Tarif yang disetujui dan berlaku pada awal periode akan digunakan.
            Pelanggan di wilayah turunan {regionName} juga disertakan.
          </p>
        </div>
        <form
          aria-label="Generate tagihan"
          className="flex flex-wrap items-end gap-4"
          onSubmit={handleGeneration}
        >
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Periode
            <input
              className="block rounded-md border border-slate-300 px-3 py-2 text-slate-950"
              name="period"
              onChange={(event) => setPeriod(event.currentTarget.value)}
              required
              type="month"
              value={period}
            />
          </label>
          <input name="regionId" type="hidden" value={regionId} />
          <button
            className="rounded-md border border-teal-800 px-4 py-2 font-medium text-teal-900 disabled:opacity-50"
            disabled={pendingAction !== ""}
            type="button"
            onClick={() =>
              router.push(`/bills?period=${encodeURIComponent(period)}`)
            }
          >
            Tampilkan periode
          </button>
          <button
            className="rounded-md border border-teal-800 px-4 py-2 font-medium text-teal-900 disabled:opacity-50"
            disabled={pendingAction !== ""}
            name="mode"
            type="submit"
            value="preview"
          >
            Pratinjau
          </button>
          <button
            className="rounded-md bg-teal-800 px-4 py-2 font-medium text-white disabled:opacity-50"
            disabled={pendingAction !== ""}
            name="mode"
            type="submit"
            value="generate"
          >
            {pendingAction === "generate"
              ? "Menerbitkan..."
              : "Terbitkan tagihan"}
          </button>
        </form>
        {previewSummary ? (
          <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">
            {previewSummary.count} tagihan baru ·{" "}
            {formatRupiah(previewSummary.totalRupiah)} ·{" "}
            {previewSummary.alreadyGeneratedCount} sudah tersedia
          </p>
        ) : null}
        {message ? (
          <p aria-live="polite" role="status" className="text-sm text-teal-900">
            {message}
          </p>
        ) : null}
        <a
          className="text-sm text-teal-800 underline"
          href={`/api/bills/pdf?period=${encodeURIComponent(period)}`}
        >
          Unduh PDF massal periode ini
        </a>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">
              Daftar tagihan periode {initialPeriod}
            </h2>
            <p className="text-sm text-slate-600">
              {bills.length} tagihan tersimpan untuk periode ini.
            </p>
          </div>
        </div>
        {bills.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-6 text-slate-600">
            Belum ada tagihan untuk periode ini.
          </p>
        ) : (
          <ul className="space-y-3">
            {bills.map((bill) => (
              <li
                key={bill.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <p className="font-semibold text-slate-950">
                    {bill.customerName} · {bill.customerCode}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {bill.documentNumber} · {bill.period} · jatuh tempo{" "}
                    {bill.dueDate}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {formatRupiah(bill.amountRupiah)} ·{" "}
                    {billStatusLabels[bill.status]}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {bill.status !== "draf" && bill.status !== "dibatalkan" ? (
                    <a
                      className="text-sm text-teal-800 underline"
                      href={`/api/bills/pdf?billId=${encodeURIComponent(bill.id)}`}
                    >
                      Cetak PDF
                    </a>
                  ) : null}
                  {bill.status === "terbit" && bill.paidRupiah === 0 ? (
                    <button
                      className="rounded-md border border-red-700 px-3 py-2 text-sm text-red-800 disabled:opacity-50"
                      disabled={pendingAction !== ""}
                      onClick={() => handleCancel(bill.id)}
                      type="button"
                    >
                      {pendingAction === `cancel-${bill.id}`
                        ? "Membatalkan..."
                        : "Batalkan"}
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
