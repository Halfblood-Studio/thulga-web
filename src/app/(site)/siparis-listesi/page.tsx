import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { requireDealer } from "@/lib/auth";
import { getCartSummary, lineProblem } from "@/lib/orders";
import { formatPercent, formatRate, formatTry, formatUsd } from "@/lib/money";
import { setCartQuantity } from "@/actions/cart";
import { QuantityInput } from "./quantity-input";
import { SubmitOrderForm } from "./submit-order-form";

export const metadata: Metadata = { title: "Sipariş listesi" };

async function OrderList() {
  const user = await requireDealer("/siparis-listesi");
  const { lines, totals, rate } = await getCartSummary(user.dealer.id, user.dealer.tier);

  if (lines.length === 0) {
    return (
      <div className="py-20 text-center">
        <p className="display text-2xl">Sipariş listeniz boş.</p>
        <p className="mt-2 text-muted">Ürünleri inceleyip listenize ekleyin.</p>
        <Link href="/urunler" className="btn btn-primary mt-6">Ürünlere gidin</Link>
      </div>
    );
  }

  const problems = lines.map(lineProblem);
  const blocked = problems.some(Boolean) || !totals;

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-14">
      <ul className="divide-y divide-line border-y border-line">
        {lines.map((line, i) => (
          <li key={line.productId} className="flex gap-4 py-5">
            <Link href={`/urunler/${line.slug}`} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-ivory">
              {line.image && <Image src={line.image} alt="" fill sizes="96px" className="object-contain p-2 mix-blend-multiply" />}
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`/urunler/${line.slug}`} className="font-semibold leading-snug hover:underline">
                {line.name}
              </Link>
              <p className="mt-0.5 text-xs text-muted">Kod: {line.sku}</p>
              {problems[i] && <p className="mt-2 text-sm font-medium text-danger">{problems[i]}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                <QuantityInput productId={line.productId} quantity={line.quantity} />
                <form action={setCartQuantity}>
                  <input type="hidden" name="productId" value={line.productId} />
                  <input type="hidden" name="quantity" value="0" />
                  <button type="submit" className="cursor-pointer text-sm font-medium text-muted underline underline-offset-4 hover:text-danger">
                    Kaldır
                  </button>
                </form>
              </div>
            </div>
            <div className="shrink-0 text-right">
              {line.unitPriceUsdCents != null ? (
                <>
                  <p className="text-lg font-bold tabular-nums">{formatUsd(line.unitPriceUsdCents * line.quantity)}</p>
                  <p className="text-xs tabular-nums text-muted">{formatUsd(line.unitPriceUsdCents)} / adet</p>
                </>
              ) : (
                <p className="text-sm text-muted">—</p>
              )}
            </div>
          </li>
        ))}
      </ul>

      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="card p-6">
          <h2 className="text-lg font-bold">Sipariş özeti</h2>
          {totals ? (
            <>
              <dl className="mt-5 space-y-3 text-[0.95rem]">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Ara toplam</dt>
                  <dd className="font-semibold tabular-nums">{formatUsd(totals.subtotalUsdCents)}</dd>
                </div>
                {totals.discountBp > 0 && (
                  <div className="flex justify-between gap-4 text-ok">
                    <dt>Tutar iskontosu ({formatPercent(totals.discountBp)})</dt>
                    <dd className="font-semibold tabular-nums">−{formatUsd(totals.discountUsdCents)}</dd>
                  </div>
                )}
                <div className="flex items-end justify-between gap-4 border-t border-line pt-4">
                  <dt className="font-bold">Toplam</dt>
                  <dd className="text-right">
                    <span className="display block text-3xl tabular-nums">{formatUsd(totals.totalUsdCents)}</span>
                    <span className="text-sm tabular-nums text-muted">{formatTry(totals.totalTryKurus)}</span>
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-muted">Kur: 1 USD = {formatRate(rate!)} TL. Tutar sipariş anındaki kurla sabitlenir.</p>
              {totals.nextTier && (
                <p className="mt-4 rounded-xl bg-ivory px-4 py-3 text-sm">
                  <strong>{formatTry(totals.nextTier.remainingTryKurus)}</strong> daha eklerseniz{" "}
                  <strong>{formatPercent(totals.nextTier.percentBp)}</strong> iskonto kazanırsınız.
                </p>
              )}
            </>
          ) : (
            <p className="mt-4 text-sm text-danger">Döviz kuru tanımlı olmadığı için toplam hesaplanamıyor. Lütfen bizimle iletişime geçin.</p>
          )}
          <div className="mt-6">
            <SubmitOrderForm disabled={blocked} />
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Siparişiniz bize ulaşır, ödeme ve teslimat için sizinle iletişime geçeriz. Onaylanan siparişler ertesi gün
            kargoya verilir.
          </p>
        </div>
      </aside>
    </div>
  );
}

export default function OrderListPage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <h1 className="display text-4xl sm:text-5xl">Sipariş listesi</h1>
      <div className="mt-8">
        <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-ivory" />}>
          <OrderList />
        </Suspense>
      </div>
    </div>
  );
}
