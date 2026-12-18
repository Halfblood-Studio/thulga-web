import Link from "next/link";
import { and, desc, eq, inArray, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatRate, formatTry, formatUsd, orderNumber } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { StatusBadge, formatDate } from "@/components/order-view";

const { orders, orderItems, dealers, products, productPrices } = schema;

function Stat({ label, value, href, tone }: { label: string; value: string | number; href: string; tone?: "alert" }) {
  return (
    <Link href={href} className="card block p-6 transition-colors hover:border-ink">
      <p className="text-sm text-muted">{label}</p>
      <p className={`display mt-2 text-4xl tabular-nums ${tone === "alert" && value !== 0 ? "text-warn" : ""}`}>{value}</p>
    </Link>
  );
}

// Panel sayfaları hızlı yüklenir; bekleme iskeleti göstermek yerine yeni sayfa hazır olana dek eskisi ekranda kalır.
// (İskelet gösterilince React onu en az ~300 ms tutar; bu her geçişte gereksiz bir gecikme yaratıyordu.)
export const instant = false;

export default async function AdminHome() {
  await requireAdmin();
  const recentlyApproved = sql`${orders.approvedAt} >= now() - interval '30 days'`;
  const sold = inArray(orders.status, ["approved", "shipped"]);

  const [[pendingOrders], [pendingDealers], [lowStock], [noPrice], [sales], topSellers, recent, settings] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(orders).where(eq(orders.status, "pending")),
    db.select({ n: sql<number>`count(*)::int` }).from(dealers).where(eq(dealers.status, "pending")),
    db.select({ n: sql<number>`count(*)::int` }).from(products).where(and(eq(products.isActive, true), lte(products.stock, 5))),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(products)
      .where(
        and(
          eq(products.isActive, true),
          sql`(select count(*) from ${productPrices} where ${productPrices.productId} = ${products.id}) < 3`,
        ),
      ),
    db
      .select({
        count: sql<number>`count(*)::int`,
        usd: sql<number>`coalesce(sum(${orders.totalUsdCents}), 0)::int`,
        tl: sql<number>`coalesce(sum(${orders.totalTryKurus}), 0)::bigint`,
      })
      .from(orders)
      .where(and(sold, recentlyApproved)),
    db
      .select({
        sku: orderItems.sku,
        name: orderItems.name,
        quantity: sql<number>`sum(${orderItems.quantity})::int`,
        usd: sql<number>`sum(${orderItems.quantity} * ${orderItems.unitPriceUsdCents})::int`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(sold, recentlyApproved))
      .groupBy(orderItems.sku, orderItems.name)
      .orderBy(desc(sql`sum(${orderItems.quantity})`))
      .limit(8),
    db.query.orders.findMany({ orderBy: desc(orders.createdAt), limit: 6, with: { dealer: { columns: { companyName: true } } } }),
    getSettings(),
  ]);

  const todo = [
    !settings.contact.whatsapp && { text: "WhatsApp numarası girilmedi; sitede WhatsApp düğmesi görünmüyor.", href: "/yonetim/ayarlar" },
    !settings.contact.phone && { text: "Telefon numarası girilmedi.", href: "/yonetim/ayarlar" },
    !settings.usdTryRate && { text: "Döviz kuru girilmedi; bayiler sipariş veremez.", href: "/yonetim/ayarlar" },
    noPrice.n > 0 && { text: `${noPrice.n} üründe en az bir bayi sınıfının fiyatı eksik.`, href: "/yonetim/urunler?filtre=fiyatsiz" },
  ].filter((x): x is { text: string; href: string } => !!x);

  return (
    <>
      <h1 className="display text-4xl">Genel bakış</h1>

      {todo.length > 0 && (
        <ul className="mt-6 space-y-2">
          {todo.map((t) => (
            <li key={t.text}>
              <Link href={t.href} className="flex items-center justify-between gap-4 rounded-xl border border-warn/30 bg-warn/5 px-5 py-3 text-[0.95rem] font-medium text-warn hover:bg-warn/10">
                {t.text} <span aria-hidden>→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Onay bekleyen sipariş" value={pendingOrders.n} href="/yonetim/siparisler?durum=pending" tone="alert" />
        <Stat label="Onay bekleyen bayi" value={pendingDealers.n} href="/yonetim/bayiler" tone="alert" />
        <Stat label="Stoğu azalan ürün (5 ve altı)" value={lowStock.n} href="/yonetim/urunler?filtre=azalan" />
        <Stat label="Güncel kur (USD/TL)" value={settings.usdTryRate ? formatRate(settings.usdTryRate) : "—"} href="/yonetim/ayarlar" />
      </div>

      <div className="mt-10 grid gap-8 xl:grid-cols-2">
        <section>
          <h2 className="text-lg font-bold">Son 30 gün satış</h2>
          <div className="card mt-4 p-6">
            <div className="flex flex-wrap gap-x-10 gap-y-4">
              <div>
                <p className="text-sm text-muted">Onaylanan sipariş</p>
                <p className="display text-3xl tabular-nums">{sales.count}</p>
              </div>
              <div>
                <p className="text-sm text-muted">Ciro</p>
                <p className="display text-3xl tabular-nums">{formatUsd(sales.usd)}</p>
                <p className="text-sm tabular-nums text-muted">{formatTry(Number(sales.tl))}</p>
              </div>
            </div>
            <h3 className="mt-6 border-t border-line pt-5 text-sm font-semibold text-muted">Çok satanlar</h3>
            {topSellers.length === 0 ? (
              <p className="mt-3 text-[0.95rem] text-muted">Bu dönemde onaylanmış sipariş yok.</p>
            ) : (
              <ol className="mt-3 space-y-2.5">
                {topSellers.map((p, i) => (
                  <li key={p.sku} className="flex items-baseline justify-between gap-4 text-[0.95rem]">
                    <span className="min-w-0 truncate">
                      <span className="mr-2 tabular-nums text-muted">{i + 1}.</span>
                      {p.name}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">{p.quantity} adet · {formatUsd(p.usd)}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        <section>
          <div className="flex items-end justify-between">
            <h2 className="text-lg font-bold">Son siparişler</h2>
            <Link href="/yonetim/siparisler" className="link text-sm">Tümü</Link>
          </div>
          <div className="card mt-4 divide-y divide-line">
            {recent.length === 0 && <p className="p-6 text-[0.95rem] text-muted">Henüz sipariş yok.</p>}
            {recent.map((o) => (
              <Link key={o.id} href={`/yonetim/siparisler/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 hover:bg-paper">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{o.dealer.companyName}</p>
                  <p className="text-sm tabular-nums text-muted">{orderNumber(o.id, o.createdAt)} · {formatDate(o.createdAt)}</p>
                </div>
                <div className="flex items-center gap-4">
                  <StatusBadge status={o.status} />
                  <span className="font-bold tabular-nums">{formatUsd(o.totalUsdCents)}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
