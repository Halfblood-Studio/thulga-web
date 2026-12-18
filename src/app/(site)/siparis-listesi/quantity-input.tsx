"use client";

import { useRef, useTransition } from "react";
import { setCartQuantity } from "@/actions/cart";
import { Minus, Plus } from "@/components/icons";

// Adet değişince doğrudan kaydeder; ayrı bir "güncelle" düğmesi yok.
export function QuantityInput({ productId, quantity }: { productId: number; quantity: number }) {
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const save = (next: number) => {
    const q = Math.max(1, Math.min(Math.round(next) || 1, 9999));
    if (input.current) input.current.value = String(q);
    if (q === quantity) return;
    const fd = new FormData();
    fd.set("productId", String(productId));
    fd.set("quantity", String(q));
    start(() => setCartQuantity(fd));
  };

  return (
    <div className={`flex h-10 items-center rounded-full border border-line bg-white transition-opacity ${pending ? "opacity-60" : ""}`}>
      <button type="button" onClick={() => save(quantity - 1)} disabled={pending || quantity <= 1} aria-label="Adedi azalt" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-l-full hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-40">
        <Minus width={16} height={16} />
      </button>
      <input
        ref={input}
        key={quantity}
        type="number"
        inputMode="numeric"
        min={1}
        max={9999}
        defaultValue={quantity}
        onBlur={(e) => save(Number(e.target.value))}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        aria-label="Adet"
        className="h-10 w-12 [appearance:textfield] bg-transparent text-center font-semibold tabular-nums focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" onClick={() => save(quantity + 1)} disabled={pending} aria-label="Adedi artır" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-r-full hover:bg-ink/5">
        <Plus width={16} height={16} />
      </button>
    </div>
  );
}
