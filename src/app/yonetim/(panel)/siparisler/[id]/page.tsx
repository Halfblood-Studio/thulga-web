import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getOrderWithItems } from "@/lib/orders";
import { orderNumber } from "@/lib/money";
import { setErpSyncedAction } from "@/actions/admin";
import { OrderItems, StatusBadge, formatDate } from "@/components/order-view";
import { OrderActions } from "./order-actions";

export const metadata: Metadata = { title: "Sipariş" };

// Panel sayfaları hızlı yüklenir; bekleme iskeleti göstermek yerine yeni sayfa hazır olana dek eskisi ekranda kalır.
// (İskelet gösterilince React onu en az ~300 ms tutar; bu her geçişte gereksiz bir gecikme yaratıyordu.)
export const instant = false;

export default async function AdminOrder({ params }: PageProps<"/yonetim/siparisler/[id]">) {
  await requireAdmin();
  const order = await getOrderWithItems(Number((await params).id));
  if (!order) notFound();

  // Onaydan önce stok yeterliliğini göster.
  const stockRows = await db
    .select({ id: schema.products.id, stock: schema.products.stock })
    .from(schema.products)
    .where(inArray(schema.products.id, order.items.map((i) => i.productId)));
  const stock = new Map(stockRows.map((r) => [r.id, r.stock]));
  const shortages = order.status === "pending" ? order.items.filter((i) => (stock.get(i.productId) ?? 0) < i.quantity) : [];
  const d = order.dealer;
  const erpRelevant = order.status === "approved" || order.status === "shipped";

  return (
    <div className="max-w-5xl">
      <Link href="/yonetim/siparisler" className="text-sm text-muted hover:text-ink">← Siparişler</Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="display text-4xl tabular-nums">{orderNumber(order.id, order.createdAt)}</h1>
          <p className="mt-1 text-muted">{formatDate(order.createdAt)}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          {shortages.length > 0 && (
            <div role="alert" className="rounded-2xl border border-danger/25 bg-danger/5 p-5 text-[0.95rem] text-danger">
              <p className="font-bold">Stok yetersiz; bu sipariş şu hâliyle onaylanamaz.</p>
              <ul className="mt-2 space-y-1">
                {shortages.map((i) => (
                  <li key={i.id}>{i.name} ({i.sku}): istenen {i.quantity}, stokta {stock.get(i.productId) ?? 0}</li>
                ))}
              </ul>
            </div>
          )}
          <OrderItems order={order} />
          {order.note && (
            <p className="rounded-2xl bg-ivory px-6 py-4 text-[0.95rem]">
              <span className="font-semibold">Bayi notu:</span> {order.note}
            </p>
          )}

          {erpRelevant && (
            <section className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold">ERP kaydı (Wolvox)</h2>
                {order.erpSyncedAt ? (
                  <span className="badge bg-ok/10 text-ok">İşlendi · {formatDate(order.erpSyncedAt)}</span>
                ) : (
                  <span className="badge bg-warn/10 text-warn">ERP’ye işlenmeyi bekliyor</span>
                )}
              </div>
              <p className="mt-2 text-sm text-muted">Stok düşümü için ERP’ye girilecek bilgiler:</p>
              <dl className="mt-4 grid gap-x-8 gap-y-2 text-[0.95rem] sm:grid-cols-2">
                <div><dt className="text-sm text-muted">Cari</dt><dd className="font-semibold">{d.companyName}</dd></div>
                <div><dt className="text-sm text-muted">Vergi / TC no</dt><dd className="font-semibold tabular-nums">{d.taxId}</dd></div>
              </dl>
              <table className="mt-4 w-full text-left text-[0.95rem]">
                <thead className="text-xs uppercase tracking-wider text-muted">
                  <tr><th scope="col" className="py-2 font-semibold">Stok kodu</th><th scope="col" className="py-2 text-right font-semibold">Miktar</th></tr>
                </thead>
                <tbody className="divide-y divide-line border-y border-line">
                  {order.items.map((i) => (
                    <tr key={i.id}><td className="py-2 font-mono text-sm">{i.sku}</td><td className="py-2 text-right tabular-nums">{i.quantity}</td></tr>
                  ))}
                </tbody>
              </table>
              <form action={setErpSyncedAction} className="mt-5">
                <input type="hidden" name="orderId" value={order.id} />
                <input type="hidden" name="synced" value={order.erpSyncedAt ? "0" : "1"} />
                <button type="submit" className={`btn btn-sm ${order.erpSyncedAt ? "btn-secondary" : "btn-primary"}`}>
                  {order.erpSyncedAt ? "İşaretlemeyi geri alın" : "ERP’ye işlendi olarak işaretleyin"}
                </button>
              </form>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="card p-6">
            <h2 className="text-lg font-bold">İşlem</h2>
            <div className="mt-4">
              <OrderActions
                orderId={order.id}
                status={order.status}
                carrier={order.trackingCarrier ?? ""}
                trackingNumber={order.trackingNumber ?? ""}
                canApprove={shortages.length === 0}
              />
            </div>
          </section>
          <section className="card p-6 text-[0.95rem]">
            <h2 className="text-lg font-bold">Bayi</h2>
            <p className="mt-3 font-semibold">{d.companyName}</p>
            <p className="text-muted">{d.tier}. sınıf bayi</p>
            <p className="mt-3">{d.contactName}</p>
            <p><a href={`tel:${d.phone.replace(/[^\d+]/g, "")}`} className="link">{d.phone}</a></p>
            <p className="mt-3 text-muted">{d.address}, {d.city}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
