"use client";

import { useActionState, useEffect, useState } from "react";
import { addToCart } from "@/actions/cart";
import { Check, Plus } from "./icons";

// Ürün listesinden tek dokunuşla sipariş listesine 1 adet ekler.
export function QuickAdd({ productId, name }: { productId: number; name: string }) {
  const [state, action, pending] = useActionState(addToCart, null);
  // Onay işareti her başarılı eklemeden sonra kısa süre görünür; süre dolunca o sonuç "görüldü" sayılır.
  const [seen, setSeen] = useState<typeof state>(null);
  const done = !!state?.message && state !== seen;

  useEffect(() => {
    if (!state?.message) return;
    const t = setTimeout(() => setSeen(state), 1600);
    return () => clearTimeout(t);
  }, [state]);

  return (
    <form action={action} className="relative shrink-0">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="quantity" value="1" />
      <button
        type="submit"
        disabled={pending}
        aria-label={`${name}: sipariş listesine 1 adet ekle`}
        title="Sipariş listesine ekle"
        className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors disabled:cursor-wait ${
          done ? "bg-ok text-white" : "bg-ink text-ivory hover:bg-ink-soft"
        } ${pending ? "opacity-60" : ""}`}
      >
        {done ? <Check width={20} height={20} /> : <Plus width={20} height={20} />}
      </button>
      <span role="status" className="sr-only">
        {state?.message ?? ""}
      </span>
      {state?.error && (
        <p role="alert" className="absolute right-0 top-full z-10 mt-1 w-40 rounded-lg bg-white p-2 text-xs font-medium text-danger shadow-card">
          {state.error}
        </p>
      )}
    </form>
  );
}
