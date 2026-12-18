"use client";

import { useActionState, useState } from "react";
import { cancelOwnOrder } from "@/actions/cart";
import { FormMessage } from "@/components/form";

export function CancelOrderButton({ orderId }: { orderId: number }) {
  const [state, action, pending] = useActionState(cancelOwnOrder, null);
  const [confirming, setConfirming] = useState(false);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="orderId" value={orderId} />
      {confirming ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-medium">Sipariş iptal edilsin mi?</p>
          <button type="submit" disabled={pending} className="btn btn-danger btn-sm">Evet, iptal edin</button>
          <button type="button" onClick={() => setConfirming(false)} className="btn btn-secondary btn-sm">Vazgeçin</button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="btn btn-danger btn-sm">Siparişi iptal edin</button>
      )}
      <FormMessage state={state} />
    </form>
  );
}
