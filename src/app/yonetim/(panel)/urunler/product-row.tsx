"use client";

import { useActionState, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { updateProductAction } from "@/actions/admin";

type Row = {
  id: number;
  sku: string;
  slug: string;
  name: string;
  brand: string | null;
  stock: number;
  isActive: boolean;
  image: string | null;
  price1: number | null;
  price2: number | null;
  price3: number | null;
};

const toInput = (cents: number | null) => (cents == null ? "" : (cents / 100).toFixed(2).replace(".", ","));

export function ProductRow({ product: p }: { product: Row }) {
  const [state, action, pending] = useActionState(updateProductAction, null);
  const [dirty, setDirty] = useState(false);
  const formId = `urun-${p.id}`;
  const input = "field field-sm w-24 tabular-nums";
  const onChange = () => setDirty(true);

  return (
    <tr className={dirty ? "bg-warn/5" : undefined}>
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-ivory">
            {p.image && <Image src={p.image} alt="" fill sizes="48px" className="object-contain p-1 mix-blend-multiply" />}
          </div>
          <div className="min-w-0">
            <Link href={`/urunler/${p.slug}`} className="block max-w-[22rem] truncate font-semibold hover:underline" title={p.name}>
              {p.name}
            </Link>
            <p className="text-xs text-muted">{p.brand ? `${p.brand} · ` : ""}{p.sku}</p>
          </div>
        </div>
        {/* Girdiler form özniteliğiyle bu forma bağlanır; tablo satırı form içine alınamaz. */}
        <form id={formId} action={(fd) => { setDirty(false); action(fd); }}>
          <input type="hidden" name="productId" value={p.id} />
        </form>
      </td>
      <td className="px-2 py-3">
        <input form={formId} name="stock" type="number" min={0} step={1} defaultValue={p.stock} onChange={onChange} aria-label={`${p.name} stok`} className={`${input} w-20`} />
      </td>
      {([1, 2, 3] as const).map((tier) => (
        <td key={tier} className="px-2 py-3">
          <input
            form={formId}
            name={`price${tier}`}
            inputMode="decimal"
            placeholder="—"
            defaultValue={toInput(p[`price${tier}`])}
            onChange={onChange}
            aria-label={`${p.name} ${tier}. sınıf fiyat`}
            className={input}
          />
        </td>
      ))}
      <td className="px-2 py-3">
        <input form={formId} name="isActive" type="checkbox" defaultChecked={p.isActive} onChange={onChange} aria-label={`${p.name} satışta`} className="h-5 w-5 accent-ink" />
      </td>
      <td className="px-4 py-3 text-right">
        <div className="flex items-center justify-end gap-3">
          {state?.error && <span role="alert" className="max-w-[12rem] text-left text-xs font-medium text-danger">{state.error}</span>}
          {state?.message && !dirty && <span role="status" className="text-xs font-semibold text-ok">{state.message}</span>}
          <button form={formId} type="submit" disabled={pending || !dirty} className="btn btn-primary btn-sm">
            {pending ? "…" : "Kaydet"}
          </button>
        </div>
      </td>
    </tr>
  );
}
