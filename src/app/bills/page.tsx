import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/app/sign-out-button";
import { canAccess, toAccessActor } from "@/lib/access-control";
import { getBusinessDate } from "@/lib/business-dates";
import { monthlyPeriodSchema } from "@/lib/bill-schemas";
import { getCurrentSession } from "@/lib/auth-session";
import { getBillingRegion, listBills } from "@/server/services/billing";
import { BillPanel } from "./bill-panel";

export const instant = false;

interface BillsPageProps {
  searchParams: Promise<{ period?: string }>;
}

export default async function BillsPage({ searchParams }: BillsPageProps) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/sign-in");
  }

  const actor = toAccessActor(session.user);
  if (
    !actor ||
    !actor.regionId ||
    !canAccess(actor, "bills.manage", { regionId: actor.regionId })
  ) {
    redirect("/");
  }

  const params = await searchParams;
  const periodInput = params.period ?? getBusinessDate().slice(0, 7);
  const period = monthlyPeriodSchema.safeParse(periodInput);
  if (!period.success) {
    redirect("/bills");
  }

  const [region, invoices] = await Promise.all([
    getBillingRegion(actor),
    listBills(actor, { period: period.data, regionId: actor.regionId }),
  ]);
  if (!region) {
    redirect("/");
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link className="text-sm text-teal-800 underline" href="/">
            Kembali ke beranda
          </Link>
          <h1 className="mt-3 text-3xl font-semibold text-slate-950">
            Tagihan
          </h1>
          <p className="mt-2 text-slate-600">
            Pratinjau dan terbitkan tagihan bulanan untuk wilayah {region.name}.
          </p>
        </div>
        <SignOutButton />
      </header>
      <BillPanel
        bills={invoices}
        period={period.data}
        regionId={region.id}
        regionName={region.name}
      />
    </main>
  );
}
