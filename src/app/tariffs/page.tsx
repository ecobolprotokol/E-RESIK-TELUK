import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/app/sign-out-button";
import { canAccess, toAccessActor } from "@/lib/access-control";
import { getCurrentSession } from "@/lib/auth-session";
import { listTariffOptions, listTariffs } from "@/server/services/tariffs";
import { TariffPanel } from "./tariff-panel";

export const instant = false;

export default async function TariffsPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/sign-in");
  }

  const actor = toAccessActor(session.user);
  if (!actor || !canAccess(actor, "tariffs.read")) {
    redirect("/");
  }

  const [tariffs, options] = await Promise.all([
    listTariffs(actor),
    listTariffOptions(actor),
  ]);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link className="text-sm text-teal-800 underline" href="/">
            Kembali ke beranda
          </Link>
          <h1 className="mt-3 text-3xl font-semibold text-slate-950">Tarif</h1>
          <p className="mt-2 text-slate-600">
            Ajukan tarif berversi dan tinjau keputusan Ketua beserta alasannya.
          </p>
        </div>
        <SignOutButton />
      </header>
      <TariffPanel
        categories={options.categories}
        regions={options.regions}
        role={actor.role}
        tariffs={tariffs}
      />
    </main>
  );
}
