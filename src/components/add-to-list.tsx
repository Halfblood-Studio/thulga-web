"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { addToCart } from "@/actions/cart";
import { Check, Minus, Plus } from "./icons";

export function AddToList({ productId, maxQuantity }: { productId: number; maxQuantity: number }) {
  const [state, action, pending] = useActionState(addToCart, null);
  const [qty, setQty] = useState(1);
  const clamp = (n: number) => Math.max(1, Math.min(Number.isFinite(n) ? Math.round(n) : 1, 9999));

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="productId" value={productId} />
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-14 items-center rounded-full border border-line bg-white">
          <button type="button" onClick={() => setQty((q) => clamp(q - 1))} aria-label="Adedi azalt" className="flex h-14 w-12 cursor-pointer items-center justify-center rounded-l-full hover:bg-ink/5">
            <Minus width={18} height={18} />
          </button>
          <input
            name="quantity"
            type="number"
            inputMode="numeric"
            min={1}
            max={9999}
            value={qty}
            onChange={(e) => setQty(clamp(Number(e.target.value)))}
            aria-label="Adet"
            className="h-14 w-16 [appearance:textfield] bg-transparent text-center text-lg font-semibold tabular-nums focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          <button type="button" onClick={() => setQty((q) => clamp(q + 1))} aria-label="Adedi artır" className="flex h-14 w-12 cursor-pointer items-center justify-center rounded-r-full hover:bg-ink/5">
            <Plus width={18} height={18} />
          </button>
        </div>
        <button type="submit" disabled={pending} className="btn btn-primary h-14 flex-1 px-8 text-base">
          {pending ? "Ekleniyor…" : "Sipariş listesine ekle"}
        </button>
      </div>
      {qty > maxQuantity && (
        <p className="text-sm font-medium text-warn">Stokta yalnızca {maxQuantity} adet var. Daha fazlası için bizimle iletişime geçin.</p>
      )}
      {state?.error && <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>}
      {state?.message && (
        <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-ok/8 px-4 py-3 text-sm font-medium text-ok">
          <Check width={18} height={18} /> {state.message}
          <Link href="/siparis-listesi" className="link">Listeye git</Link>
        </p>
      )}
    </form>
  );
}
