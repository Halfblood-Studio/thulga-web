import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser, isApprovedDealer } from "@/lib/auth";
import { formatTry, formatUsd, orderNumber } from "@/lib/money";
import { logout } from "@/actions/auth";
import { StatusBadge, formatDate } from "@/components/order-view";

export const metadata: Metadata = { title: "Hesabım" };

const TIER_LABEL: Record<number, string> = { 1: "1. sınıf bayi", 2: "2. sınıf bayi", 3: "3. sınıf bayi" };

async function Account() {
  const user = await getCurrentUser();
  if (!user) redirect("/giris?sonra=/hesabim");
  if (user.role === "admin") redirect("/yonetim");

  const orders = isApprovedDealer(user)
    ? await db.query.orders.findMany({
        where: eq(schema.orders.dealerId, user.dealer.id),
        orderBy: desc(schema.orders.createdAt),
        limit: 50,
        with: { items: { columns: { quantity: true } } },
      })
    : [];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{user.dealer?.status === "approved" ? TIER_LABEL[user.dealer.tier] : "Bayi hesabı"}</p>
          <h1 className="display mt-3 text-4xl sm:text-5xl">{user.dealer?.companyName ?? user.name}</h1>
          <p className="mt-2 text-muted">{user.name} · {user.email}</p>
        </div>
        <form action={logout}>
          <button type="submit" className="btn btn-secondary btn-sm">Çıkış yapın</button>
        </form>
      </div>

      {user.dealer?.status === "pending" && (
        <div className="mt-10 rounded-2xl bg-ivory p-8">
          <h2 className="display text-2xl">Başvurunuz bize ulaştı.</h2>
          <p className="mt-2 max-w-xl text-muted">
            Bilgilerinizi inceliyoruz. Hesabınız onaylandığında fiyatları görebilir ve sipariş verebilirsiniz. Bu
            sırada ürünleri inceleyebilirsiniz.
          </p>
          <Link href="/urunler" className="btn btn-primary mt-6">Ürünleri inceleyin</Link>
        </div>
      )}
      {user.dealer?.status === "rejected" && (
        <div className="mt-10 rounded-2xl border border-danger/25 bg-danger/5 p-8">
          <h2 className="display text-2xl">Başvurunuz onaylanmadı.</h2>
          <p className="mt-2 text-muted">Ayrıntı için lütfen <Link href="/iletisim" className="link">bizimle iletişime geçin</Link>.</p>
        </div>
      )}

      {isApprovedDealer(user) && (
        <section className="mt-12">
          <div className="flex items-end justify-between gap-4">
            <h2 className="display text-2xl sm:text-3xl">Siparişlerim</h2>
            <Link href="/urunler" className="link text-sm">Yeni sipariş</Link>
          </div>
          {orders.length === 0 ? (
            <div className="mt-6 rounded-2xl bg-ivory p-8 text-center">
              <p className="font-semibold">Henüz siparişiniz yok.</p>
              <Link href="/urunler" className="btn btn-primary mt-5">Ürünlere gidin</Link>
            </div>
          ) : (
            <ul className="mt-6 space-y-3">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/hesabim/siparisler/${o.id}`}
                    className="card flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-5 transition-colors hover:border-ink"
                  >
                    <div>
                      <p className="font-bold tabular-nums">{orderNumber(o.id, o.createdAt)}</p>
                      <p className="text-sm text-muted">
                        {formatDate(o.createdAt)} · {o.items.reduce((s, i) => s + i.quantity, 0)} adet
                      </p>
                    </div>
                    <StatusBadge status={o.status} />
                    <div className="text-right">
                      <p className="text-lg font-bold tabular-nums">{formatUsd(o.totalUsdCents)}</p>
                      <p className="text-sm tabular-nums text-muted">{formatTry(o.totalTryKurus)}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}

export default function AccountPage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-ivory" />}>
        <Account />
      </Suspense>
    </div>
  );
}
