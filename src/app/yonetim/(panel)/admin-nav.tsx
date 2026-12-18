"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/yonetim", label: "Genel bakış" },
  { href: "/yonetim/siparisler", label: "Siparişler" },
  { href: "/yonetim/urunler", label: "Ürünler ve fiyatlar" },
  { href: "/yonetim/bayiler", label: "Bayiler" },
  { href: "/yonetim/ayarlar", label: "Ayarlar" },
];

// Geçiş uzarsa (yavaş bağlantı) tıklanan satırda küçük bir gösterge belirir; hızlı geçişte hiç görünmez.
function Pending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={`ml-2 inline-block h-1.5 w-1.5 rounded-full bg-brass align-middle transition-opacity delay-150 duration-200 ${
        pending ? "animate-pulse opacity-100" : "opacity-0"
      }`}
    />
  );
}

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Yönetim menüsü" className="mt-3 flex gap-1 overflow-x-auto lg:mt-8 lg:flex-col lg:overflow-visible">
      {ITEMS.map((item) => {
        const active = item.href === "/yonetim" ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-lg px-3 py-2 text-[0.95rem] font-medium transition-colors ${
              active ? "bg-ivory text-ink" : "text-ivory/75 hover:bg-ivory/10 hover:text-ivory"
            }`}
          >
            {item.label}
            <Pending />
          </Link>
        );
      })}
    </nav>
  );
}
