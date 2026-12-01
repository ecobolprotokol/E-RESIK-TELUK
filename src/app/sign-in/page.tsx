import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth-session";
import { SignInForm } from "./sign-in-form";

export const instant = false;

export default async function SignInPage() {
  if (await getCurrentSession()) {
    redirect("/");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <section className="w-full max-w-md rounded-xl bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-950">Masuk</h1>
        <p className="mt-2 text-sm text-slate-600">E-RESIK TELUK</p>
        <SignInForm />
      </section>
    </main>
  );
}
