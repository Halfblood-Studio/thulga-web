"use client";

import { useActionState } from "react";
import { submitOrder } from "@/actions/cart";
import { FormMessage, SubmitButton } from "@/components/form";

export function SubmitOrderForm({ disabled }: { disabled: boolean }) {
  const [state, action] = useActionState(submitOrder, null);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="note" className="field-label">
          Sipariş notu <span className="font-normal text-muted">(isteğe bağlı)</span>
        </label>
        <textarea id="note" name="note" rows={2} maxLength={1000} className="field" placeholder="Teslimat ya da ödemeyle ilgili notunuz" />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary h-14 w-full text-base" disabled={disabled}>
        Siparişi gönderin
      </SubmitButton>
      {disabled && <p className="text-sm text-muted">Siparişi göndermek için listedeki uyarıları giderin.</p>}
    </form>
  );
}
