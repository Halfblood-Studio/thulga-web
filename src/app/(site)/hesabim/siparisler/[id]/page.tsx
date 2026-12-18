import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireDealer } from "@/lib/auth";
import { getOrderWithItems } from "@/lib/orders";
import { orderNumber } from "@/lib/money";
import { OrderItems, StatusBadge, formatDate } from "@/components/order-view";
import { Check } from "@/components/icons";
import { CancelOrderButton } from "./cancel-button";

export const metadata: Metadata = { title: "Sipariş" };

const STEPS = [
  { key: "createdAt", label: "Sipariş alındı" },
  { key: "approvedAt", label: "Onaylandı" },
  { key: "shippedAt", label: "Kargoya verildi" },
] as const;

async function OrderDetail({ params, searchParams }: Pick<PageProps<"/hesabim/siparisler/[id]">, "params" | "searchParams">) {
  const [{ id }, sp, user] = await Promise.all([params, searchParams, requireDealer()]);
  const order = await getOrderWithItems(Number(id));
  // Başka bayinin siparişi de "bulunamadı" sayılır; varlığı sızdırılmaz.
  if (!order || order.dealerId !== user.dealer.id) notFound();

  return (
    <>
      <Link href="/hesabim" className="text-sm text-muted hover:text-ink">← Siparişlerim</Link>
      {sp.yeni === "1" && order.status === "pending" && (
        <div className="mt-6 flex items-start gap-4 rounded-2xl bg-ok/8 p-6">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ok text-white"><Check /></span>
          <div>
            <p className="text-lg font-bold">Siparişiniz bize ulaştı.</p>
            <p className="mt-1 text-ink/75">Ödeme ve teslimat için kısa süre içinde sizinle iletişime geçeceğiz.</p>
          </div>
        </div>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="display text-3xl tabular-nums sm:text-4xl">{orderNumber(order.id, order.createdAt)}</h1>
          <p className="mt-1 text-muted">{formatDate(order.createdAt)}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      {order.status !== "cancelled" && (
        <ol className="mt-8 grid gap-3 sm:grid-cols-3">
          {STEPS.map((step) => {
            const at = order[step.key];
            return (
              <li key={step.key} className={`rounded-2xl border px-5 py-4 ${at ? "border-ink bg-white" : "border-line bg-paper text-muted"}`}>
                <p className="flex items-center gap-2 font-semibold">
                  {at && <Check width={16} height={16} />} {step.label}
                </p>
                <p className="mt-1 text-sm text-muted">{at ? formatDate(at) : "Bekleniyor"}</p>
              </li>
            );
          })}
        </ol>
      )}

      {order.trackingNumber && (
        <div className="mt-4 rounded-2xl bg-ivory px-6 py-5">
          <p className="text-sm text-muted">Kargo takibi</p>
          <p className="mt-1 text-lg font-bold">
            {order.trackingCarrier} · <span className="tabular-nums">{order.trackingNumber}</span>
          </p>
        </div>
      )}

      <div className="mt-8">
        <OrderItems order={order} />
      </div>
      {order.note && (
        <p className="mt-6 rounded-2xl bg-ivory px-6 py-4 text-[0.95rem]">
          <span className="font-semibold">Notunuz:</span> {order.note}
        </p>
      )}
      {order.status === "pending" && (
        <div className="mt-8">
          <CancelOrderButton orderId={order.id} />
        </div>
      )}
    </>
  );
}

export default function OrderPage({ params, searchParams }: PageProps<"/hesabim/siparisler/[id]">) {
  return (
    <div className="container-page max-w-4xl py-10 sm:py-14">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-ivory" />}>
        <OrderDetail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
