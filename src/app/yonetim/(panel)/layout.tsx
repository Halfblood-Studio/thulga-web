import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { adminLogout } from "@/actions/auth";
import { AdminNav } from "./admin-nav";

export const metadata: Metadata = { title: { default: "Yönetim", template: "%s — Thulga Yönetim" }, robots: { index: false } };

// Yetki denetimi her sayfada (requireAdmin) ve her sunucu eyleminde yapılır; bekleme görünümü loading.tsx'tedir.
export default function AdminLayout({ children }: LayoutProps<"/yonetim">) {
  return (
    <div className="flex min-h-screen flex-col bg-paper lg:flex-row">
      <aside className="flex shrink-0 flex-col gap-1 bg-ink px-4 py-4 text-ivory lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:py-7">
        <div className="flex items-center justify-between gap-4 px-2 lg:block">
          <Link href="/yonetim" aria-label="Yönetim ana sayfa">
            <Image src="/brand/thulga-yatay-acik.svg" alt="Thulga" width={147} height={18} unoptimized className="h-[18px] w-auto" />
          </Link>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ivory/45 lg:mt-3">Yönetim</p>
        </div>
        {/* usePathname, dinamik rotalarda ancak istek anında bilinir */}
        <Suspense fallback={<div className="mt-3 h-10 lg:mt-8 lg:h-52" />}>
          <AdminNav />
        </Suspense>
        <div className="mt-auto hidden space-y-1 border-t border-ivory/10 pt-4 lg:block">
          <Link href="/" className="block rounded-lg px-3 py-2 text-sm text-ivory/70 hover:bg-ivory/10 hover:text-ivory">Siteyi görüntüle</Link>
          <form action={adminLogout}>
            <button type="submit" className="w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm text-ivory/70 hover:bg-ivory/10 hover:text-ivory">Çıkış yapın</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-5 py-8 sm:px-10 sm:py-10">
        {children}
      </main>
    </div>
  );
}
