import type { Metadata } from "next";
import { asc, desc, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/components/order-view";
import { DealerForm } from "./dealer-form";

export const metadata: Metadata = { title: "Bayiler" };

// Panel sayfaları hızlı yüklenir; bekleme iskeleti göstermek yerine yeni sayfa hazır olana dek eskisi ekranda kalır.
// (İskelet gösterilince React onu en az ~300 ms tutar; bu her geçişte gereksiz bir gecikme yaratıyordu.)
export const instant = false;

export default async function AdminDealers() {
  await requireAdmin();
  const rows = await db.query.dealers.findMany({
    // Onay bekleyenler en üstte
    orderBy: [asc(sql`case ${schema.dealers.status} when 'pending' then 0 when 'approved' then 1 else 2 end`), desc(schema.dealers.createdAt)],
    with: { users: { columns: { email: true } } },
    limit: 500,
  });

  return (
    <>
      <h1 className="display text-4xl">Bayiler</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Başvuruları onaylayın ve bayi sınıfını belirleyin. Bayi, sınıfına tanımlı fiyat listesini görür.
      </p>
      {rows.length === 0 && <p className="card mt-6 p-8 text-center text-muted">Henüz bayi başvurusu yok.</p>}
      <ul className="mt-6 space-y-3">
        {rows.map((d) => (
          <li key={d.id} className={`card grid gap-5 p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center ${d.status === "pending" ? "border-warn/50" : ""}`}>
            <div className="min-w-0 text-[0.95rem]">
              <p className="text-lg font-bold">{d.companyName}</p>
              <p className="text-muted">
                Vergi / TC no: <span className="tabular-nums text-ink">{d.taxId}</span>
                {d.taxOffice && <> · {d.taxOffice}</>}
              </p>
              <p className="mt-2">
                {d.contactName} · <a href={`tel:${d.phone.replace(/[^\d+]/g, "")}`} className="link">{d.phone}</a>
                {d.users[0] && <> · {d.users[0].email}</>}
              </p>
              <p className="text-muted">{d.address}, {d.city}</p>
              <p className="mt-2 text-xs text-muted">Başvuru: {formatDate(d.createdAt)}</p>
            </div>
            <DealerForm dealerId={d.id} tier={d.tier} status={d.status} />
          </li>
        ))}
      </ul>
    </>
  );
}
