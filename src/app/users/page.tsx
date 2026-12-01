import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/app/sign-out-button";
import { canAccess, toAccessActor } from "@/lib/access-control";
import { getCurrentSession } from "@/lib/auth-session";
import { listRegions } from "@/server/services/master-data";
import { listManagedUsers } from "@/server/services/user-management";
import { UserManagementPanel } from "./user-management-panel";

export const instant = false;

export default async function UsersPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/sign-in");
  }

  const actor = toAccessActor(session.user);
  if (!actor || !canAccess(actor, "users.manage")) {
    redirect("/");
  }

  const [users, regions] = await Promise.all([
    listManagedUsers(actor),
    listRegions(actor),
  ]);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link className="text-sm text-teal-800 underline" href="/">
            Kembali ke beranda
          </Link>
          <h1 className="mt-3 text-3xl font-semibold text-slate-950">
            Pengelolaan akun
          </h1>
          <p className="mt-2 text-slate-600">
            Buat akun pengurus, tetapkan peran dan wilayah, atau cabut akses
            dengan menonaktifkan akun.
          </p>
        </div>
        <SignOutButton />
      </header>
      <UserManagementPanel regions={regions} users={users} />
    </main>
  );
}
