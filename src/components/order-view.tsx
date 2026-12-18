import { ORDER_STATUS_LABEL, type OrderWithItems } from "@/lib/orders";
import { formatPercent, formatRate, formatTry, formatUsd } from "@/lib/money";

type Status = keyof typeof ORDER_STATUS_LABEL;

const STATUS_STYLE: Record<Status, string> = {
  pending: "bg-warn/10 text-warn",
  approved: "bg-ok/10 text-ok",
  shipped: "bg-ink text-ivory",
  cancelled: "bg-ink/5 text-muted",
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge ${STATUS_STYLE[status]}`}>{ORDER_STATUS_LABEL[status]}</span>;
}

const dateFmt = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" });
export const formatDate = (d: Date) => dateFmt.format(d);

export function OrderItems({ order }: { order: OrderWithItems }) {
  const discount = order.subtotalUsdCents - order.totalUsdCents;
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-[0.95rem]">
          <thead className="border-b border-line bg-paper text-xs uppercase tracking-wider text-muted">
            <tr>
              <th scope="col" className="px-5 py-3 font-semibold">Ürün</th>
              <th scope="col" className="px-5 py-3 text-right font-semibold">Adet</th>
              <th scope="col" className="px-5 py-3 text-right font-semibold">Birim fiyat</th>
              <th scope="col" className="px-5 py-3 text-right font-semibold">Tutar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="px-5 py-4">
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-xs text-muted">Kod: {item.sku}</p>
                </td>
                <td className="px-5 py-4 text-right tabular-nums">{item.quantity}</td>
                <td className="px-5 py-4 text-right tabular-nums">{formatUsd(item.unitPriceUsdCents)}</td>
                <td className="px-5 py-4 text-right font-semibold tabular-nums">{formatUsd(item.unitPriceUsdCents * item.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="space-y-2 border-t border-line bg-paper px-5 py-5 text-[0.95rem]">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Ara toplam</dt>
          <dd className="tabular-nums">{formatUsd(order.subtotalUsdCents)}</dd>
        </div>
        {order.discountBp > 0 && (
          <div className="flex justify-between gap-4 text-ok">
            <dt>Tutar iskontosu ({formatPercent(order.discountBp)})</dt>
            <dd className="tabular-nums">−{formatUsd(discount)}</dd>
          </div>
        )}
        <div className="flex items-end justify-between gap-4 pt-2">
          <dt className="font-bold">Toplam</dt>
          <dd className="text-right">
            <span className="display block text-2xl tabular-nums">{formatUsd(order.totalUsdCents)}</span>
            <span className="text-sm tabular-nums text-muted">
              {formatTry(order.totalTryKurus)} · kur {formatRate(order.usdTryRate)}
            </span>
          </dd>
        </div>
      </dl>
    </div>
  );
}
