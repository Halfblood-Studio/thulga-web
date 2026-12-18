import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AdminLoginForm } from "./login-form";

export const metadata: Metadata = { title: { absolute: "Yönetim girişi — Thulga" }, robots: { index: false, follow: false } };

// Yönetici girişi bayi girişinden ayrıdır ve sitenin hiçbir yerinden bağlantı verilmez.
export default function AdminLoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center">
          <Image src="/brand/thulga-yatay-acik.svg" alt="Thulga" width={180} height={22} unoptimized priority className="h-[22px] w-auto" />
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-ivory/50">Yönetim</p>
        </div>
        <div className="mt-8 rounded-2xl bg-paper p-6 sm:p-8">
          <h1 className="text-xl font-bold">Yönetici girişi</h1>
          <p className="mt-1 text-sm text-muted">Bu alan yalnızca Thulga ekibi içindir.</p>
          <div className="mt-6">
            <AdminLoginForm />
          </div>
        </div>
        <p className="mt-6 text-center text-sm text-ivory/60">
          Bayi misiniz?{" "}
          <Link href="/giris" className="font-semibold text-ivory underline-offset-4 hover:underline">
            Bayi girişine gidin
          </Link>
        </p>
      </div>
    </main>
  );
}
