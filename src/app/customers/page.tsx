import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/app/sign-out-button";
import { canAccess, toAccessActor } from "@/lib/access-control";
import { getCurrentSession } from "@/lib/auth-session";
import { customerSearchSchema } from "@/lib/customer-schemas";
import { listCategories, listRegions } from "@/server/services/master-data";
import {
  listCustomers,
  listLinkableResidentAccounts,
} from "@/server/services/customers";
import { CustomerPanel } from "./customer-panel";

export const instant = false;

interface CustomersPageProps {
  searchParams: Promise<{ q?: string | string[] }>;
}

export default async function CustomersPage({
  searchParams,
}: CustomersPageProps) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/sign-in");
  }

  const actor = toAccessActor(session.user);
  if (!actor || !canAccess(actor, "customers.manage")) {
    redirect("/");
  }

  const parameters = await searchParams;
  const rawSearch = parameters.q;
  const parsedSearch =
    typeof rawSearch === "string" || rawSearch === undefined
      ? customerSearchSchema.safeParse(rawSearch ?? "")
      : null;
  const searchError =
    parsedSearch === null
      ? "Pencarian tidak valid."
      : parsedSearch.success
        ? undefined
        : (parsedSearch.error.issues[0]?.message ?? "Pencarian tidak valid.");
  const searchTerm = parsedSearch?.success ? parsedSearch.data : "";
  const searchValue = typeof rawSearch === "string" ? rawSearch : "";

  const [customers, categories, regions, residents] = await Promise.all([
    parsedSearch?.success
      ? listCustomers(actor, searchTerm)
      : Promise.resolve([]),
    listCategories(actor),
    listRegions(actor),
    listLinkableResidentAccounts(actor),
  ]);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link className="text-sm text-teal-800 underline" href="/">
            Kembali ke beranda
          </Link>
          <h1 className="mt-3 text-3xl font-semibold text-slate-950">
            Data pelanggan
          </h1>
          <p className="mt-2 text-slate-600">
            Kelola identitas, wilayah, kategori, dan status layanan pelanggan.
          </p>
        </div>
        <SignOutButton />
      </header>
      <form
        action="/customers"
        className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-5"
        method="get"
        role="search"
      >
        <label className="min-w-64 flex-1 space-y-1 text-sm font-medium text-slate-700">
          Cari nama, kode, alamat, atau NIK
          <input
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-950"
            defaultValue={searchValue}
            maxLength={120}
            name="q"
          />
        </label>
        <button
          className="rounded-md bg-teal-800 px-4 py-2 font-medium text-white"
          type="submit"
        >
          Cari
        </button>
      </form>
      {searchError ? (
        <p className="text-sm text-red-700" role="alert">
          {searchError}
        </p>
      ) : null}
      <CustomerPanel
        categories={categories}
        customers={customers}
        regions={regions}
        residents={residents}
      />
    </main>
  );
}
