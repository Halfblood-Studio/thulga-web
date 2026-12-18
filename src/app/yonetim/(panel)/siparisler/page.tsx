import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { ORDER_STATUS_LABEL } from "@/lib/orders";
import { formatTry, formatUsd, orderNumber } from "@/lib/money";
import { StatusBadge, formatDate } from "@/components/order-view";

export const metadata: Metadata = { title: "Siparişler" };

type Status = keyof typeof ORDER_STATUS_LABEL;
const isStatus = (v: unknown): v is Status => typeof v === "string" && v in ORDER_STATUS_LABEL;

// Panel sayfaları hızlı yüklenir; bekleme iskeleti göstermek yerine yeni sayfa hazır olana dek eskisi ekranda kalır.
// (İskelet gösterilince React onu en az ~300 ms tutar; bu her geçişte gereksiz bir gecikme yaratıyordu.)
export const instant = false;

export default async function AdminOrders({ searchParams }: PageProps<"/yonetim/siparisler">) {
  await requireAdmin();
  const { durum } = await searchParams;
  const status = isStatus(durum) ? durum : undefined;
  const rows = await db.query.orders.findMany({
    where: status ? eq(schema.orders.status, status) : undefined,
    orderBy: desc(schema.orders.createdAt),
    limit: 200,
    with: { dealer: { columns: { companyName: true, city: true } } },
  });

  const tabs: { label: string; value?: Status }[] = [
    { label: "Tümü" },
    ...(Object.keys(ORDER_STATUS_LABEL) as Status[]).map((s) => ({ label: ORDER_STATUS_LABEL[s], value: s })),
  ];

  return (
    <>
      <h1 className="display text-4xl">Siparişler</h1>
      <nav aria-label="Durum" className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.label}
            href={t.value ? `/yonetim/siparisler?durum=${t.value}` : "/yonetim/siparisler"}
            aria-current={t.value === status ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${t.value === status ? "bg-ink text-ivory" : "border border-line bg-white hover:border-ink"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full min-w-[46rem] text-left text-[0.95rem]">
          <thead className="border-b border-line bg-paper text-xs uppercase tracking-wider text-muted">
            <tr>
              <th scope="col" className="px-5 py-3 font-semibold">Sipariş</th>
              <th scope="col" className="px-5 py-3 font-semibold">Bayi</th>
              <th scope="col" className="px-5 py-3 font-semibold">Durum</th>
              <th scope="col" className="px-5 py-3 font-semibold">ERP</th>
              <th scope="col" className="px-5 py-3 text-right font-semibold">Tutar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-muted">Bu durumda sipariş yok.</td>
              </tr>
            )}
            {rows.map((o) => (
              <tr key={o.id} className="hover:bg-paper">
                <td className="px-5 py-4">
                  <Link href={`/yonetim/siparisler/${o.id}`} className="link tabular-nums">{orderNumber(o.id, o.createdAt)}</Link>
                  <p className="text-sm text-muted">{formatDate(o.createdAt)}</p>
                </td>
                <td className="px-5 py-4">
                  <p className="font-semibold">{o.dealer.companyName}</p>
                  <p className="text-sm text-muted">{o.dealer.city}</p>
                </td>
                <td className="px-5 py-4"><StatusBadge status={o.status} /></td>
                <td className="px-5 py-4 text-sm">
                  {o.status === "approved" || o.status === "shipped" ? (
                    o.erpSyncedAt ? <span className="text-ok">İşlendi</span> : <span className="font-semibold text-warn">Bekliyor</span>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className="px-5 py-4 text-right">
                  <p className="font-bold tabular-nums">{formatUsd(o.totalUsdCents)}</p>
                  <p className="text-sm tabular-nums text-muted">{formatTry(o.totalTryKurus)}</p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
