import Link from "next/link";
import { SignOutButton } from "@/app/sign-out-button";
import { getCurrentSession } from "@/lib/auth-session";

export const instant = false;

export default async function Home() {
  const session = await getCurrentSession();

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <section className="text-center">
        <h1 className="text-3xl font-semibold text-slate-950">E-RESIK TELUK</h1>
        <p className="mt-3 text-slate-600">
          Sistem Manajemen Retribusi Sampah Kelurahan Teluk
        </p>
        {session ? (
          <>
            <p className="mt-6 text-slate-700">
              Masuk sebagai {session.user.name}
            </p>
            {session.user.role === "sekretaris" ? (
              <nav className="mt-4 flex justify-center gap-4">
                <Link className="text-teal-800 underline" href="/customers">
                  Data pelanggan
                </Link>
                <Link className="text-teal-800 underline" href="/users">
                  Pengelolaan akun
                </Link>
                <Link className="text-teal-800 underline" href="/master-data">
                  Wilayah dan kategori
                </Link>
              </nav>
            ) : null}
            {session.user.role === "bendahara" ||
            session.user.role === "ketua" ? (
              <nav className="mt-4 flex justify-center gap-4">
                <Link className="text-teal-800 underline" href="/tariffs">
                  Tarif
                </Link>
              </nav>
            ) : null}
            {session.user.role === "seksi_iuran" ? (
              <nav className="mt-4 flex justify-center gap-4">
                <Link className="text-teal-800 underline" href="/bills">
                  Tagihan
                </Link>
              </nav>
            ) : null}
            <SignOutButton />
          </>
        ) : (
          <Link
            className="mt-6 inline-block rounded-md bg-teal-800 px-4 py-2 font-medium text-white"
            href="/sign-in"
          >
            Masuk
          </Link>
        )}
      </section>
    </main>
  );
}
