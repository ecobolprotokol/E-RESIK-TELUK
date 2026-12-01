import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/app/sign-out-button";
import { canAccess, toAccessActor } from "@/lib/access-control";
import { getCurrentSession } from "@/lib/auth-session";
import { listCategories, listRegions } from "@/server/services/master-data";
import { MasterDataPanel } from "./master-data-panel";

export const instant = false;

export default async function MasterDataPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/sign-in");
  }

  const actor = toAccessActor(session.user);
  if (
    !actor ||
    !canAccess(actor, "regions.manage") ||
    !canAccess(actor, "categories.manage")
  ) {
    redirect("/");
  }

  const [regions, categories] = await Promise.all([
    listRegions(actor),
    listCategories(actor),
  ]);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link className="text-sm text-teal-800 underline" href="/">
            Kembali ke beranda
          </Link>
          <h1 className="mt-3 text-3xl font-semibold text-slate-950">
            Wilayah dan kategori
          </h1>
          <p className="mt-2 text-slate-600">
            Kelola struktur RW, RT, blok, dan kategori pelanggan.
          </p>
        </div>
        <SignOutButton />
      </header>
      <MasterDataPanel categories={categories} regions={regions} />
    </main>
  );
}
