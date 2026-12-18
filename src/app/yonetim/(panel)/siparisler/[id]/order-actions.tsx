"use client";

import { useActionState, useState } from "react";
import { approveOrderAction, cancelOrderAction, shipOrderAction } from "@/actions/admin";
import { FormMessage } from "@/components/form";

type Status = "pending" | "approved" | "shipped" | "cancelled";

export function OrderActions({
  orderId,
  status,
  carrier,
  trackingNumber,
  canApprove,
}: {
  orderId: number;
  status: Status;
  carrier: string;
  trackingNumber: string;
  canApprove: boolean;
}) {
  const [approveState, approve, approving] = useActionState(approveOrderAction, null);
  const [shipState, ship, shipping] = useActionState(shipOrderAction, null);
  const [cancelState, cancel, cancelling] = useActionState(cancelOrderAction, null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const id = <input type="hidden" name="orderId" value={orderId} />;

  return (
    <div className="space-y-5">
      {status === "pending" && (
        <form action={approve} className="space-y-3">
          {id}
          <button type="submit" disabled={approving || !canApprove} className="btn btn-primary w-full">
            {approving ? "Onaylanıyor…" : "Onaylayın ve stoktan düşün"}
          </button>
          <p className="text-sm text-muted">Onayla birlikte ürünler stoktan düşer.</p>
          <FormMessage state={approveState} />
        </form>
      )}

      {(status === "approved" || status === "shipped") && (
        <form action={ship} className="space-y-3">
          {id}
          <div>
            <label htmlFor="carrier" className="field-label">Kargo firması</label>
            <input id="carrier" name="carrier" defaultValue={carrier} required className="field" />
          </div>
          <div>
            <label htmlFor="trackingNumber" className="field-label">Takip numarası</label>
            <input id="trackingNumber" name="trackingNumber" defaultValue={trackingNumber} required className="field" />
          </div>
          <button type="submit" disabled={shipping} className="btn btn-primary w-full">
            {status === "shipped" ? "Kargo bilgisini güncelleyin" : "Kargoya verildi olarak kaydedin"}
          </button>
          <FormMessage state={shipState} />
        </form>
      )}

      {(status === "pending" || status === "approved") && (
        <form action={cancel} className="space-y-3 border-t border-line pt-5">
          {id}
          {confirmCancel ? (
            <>
              <p className="text-[0.95rem] font-medium">
                Sipariş iptal edilsin mi?{status === "approved" && " Düşülen stok geri eklenir."}
              </p>
              <div className="flex gap-2">
                <button type="submit" disabled={cancelling} className="btn btn-danger btn-sm">Evet, iptal edin</button>
                <button type="button" onClick={() => setConfirmCancel(false)} className="btn btn-secondary btn-sm">Vazgeçin</button>
              </div>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmCancel(true)} className="btn btn-danger btn-sm w-full">Siparişi iptal edin</button>
          )}
          <FormMessage state={cancelState} />
        </form>
      )}

      {status === "cancelled" && <p className="text-[0.95rem] text-muted">Bu sipariş iptal edildi.</p>}
    </div>
  );
}
