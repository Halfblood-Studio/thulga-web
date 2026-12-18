import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { getCurrentUser, isApprovedDealer } from "@/lib/auth";
import { getCartCount } from "@/lib/orders";
import { logout } from "@/actions/auth";
import { ListIcon, Search, User } from "./icons";

const NAV = [
  { href: "/urunler", label: "Ürünler" },
  { href: "/bayilik", label: "Bayilik" },
  { href: "/iletisim", label: "İletişim" },
];

export function Logo({ tone = "dark", className = "" }: { tone?: "dark" | "light"; className?: string }) {
  return (
    <Image
      src={tone === "dark" ? "/brand/thulga-yatay-koyu.svg" : "/brand/thulga-yatay-acik.svg"}
      alt="Thulga"
      width={196}
      height={24}
      unoptimized
      priority
      className={className}
    />
  );
}

async function AccountNav() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/giris" className="btn btn-primary btn-sm sm:h-10 sm:px-5">
        Bayi girişi
      </Link>
    );
  }
  const count = isApprovedDealer(user) ? await getCartCount(user.dealer.id) : 0;
  return (
    <div className="flex items-center gap-2">
      {isApprovedDealer(user) && (
        <Link href="/siparis-listesi" className="btn btn-primary btn-sm sm:h-10 sm:px-5">
          <ListIcon width={18} height={18} />
          <span className="hidden sm:inline">Sipariş listesi</span>
          <span className="rounded-full bg-ivory/15 px-2 py-0.5 text-xs tabular-nums">{count}</span>
        </Link>
      )}
      <Link
        href={user.role === "admin" ? "/yonetim" : "/hesabim"}
        className="btn btn-secondary btn-sm sm:h-10 sm:px-5"
        title={user.name}
      >
        <User width={18} height={18} />
        <span className="hidden sm:inline">{user.role === "admin" ? "Yönetim" : "Hesabım"}</span>
      </Link>
      <form action={logout}>
        <button type="submit" className="hidden h-10 cursor-pointer px-2 text-sm font-medium text-muted hover:text-ink lg:block">
          Çıkış
        </button>
      </form>
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/90 backdrop-blur-md">
      <div className="container-page flex h-16 items-center gap-4 sm:h-[4.5rem] sm:gap-8">
        <Link href="/" aria-label="Thulga ana sayfa" className="shrink-0">
          <Logo className="h-[18px] w-auto sm:h-[22px]" />
        </Link>
        <nav aria-label="Ana menü" className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-4 py-2 text-[0.95rem] font-semibold text-ink/80 transition-colors hover:bg-ink/5 hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <form action="/urunler" role="search" className="ml-auto hidden max-w-xs flex-1 xl:block">
          <label className="relative block">
            <span className="sr-only">Ürün ara</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" width={18} height={18} />
            <input
              type="search"
              name="q"
              placeholder="Ürün, marka ya da stok kodu"
              className="h-10 w-full rounded-full border border-line bg-white pl-11 pr-4 text-sm placeholder:text-muted/80 focus:border-ink focus:outline-none"
            />
          </label>
        </form>
        <div className="ml-auto xl:ml-0">
          <Suspense fallback={<div className="h-9 w-28 rounded-full bg-ink/5 sm:h-10" />}>
            <AccountNav />
          </Suspense>
        </div>
      </div>
      <nav aria-label="Ana menü" className="container-page flex gap-1 overflow-x-auto pb-2 md:hidden">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} className="rounded-full px-3 py-1.5 text-sm font-semibold text-ink/80 hover:bg-ink/5">
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
