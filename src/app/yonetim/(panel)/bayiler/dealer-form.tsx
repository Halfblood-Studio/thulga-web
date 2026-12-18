"use client";

import { useActionState } from "react";
import { updateDealerAction } from "@/actions/admin";

type Status = "pending" | "approved" | "rejected";

export function DealerForm({ dealerId, tier, status }: { dealerId: number; tier: number; status: Status }) {
  const [state, action, pending] = useActionState(updateDealerAction, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="dealerId" value={dealerId} />
      <div>
        <label htmlFor={`tier-${dealerId}`} className="mb-1 block text-xs font-semibold text-muted">Sınıf</label>
        <select id={`tier-${dealerId}`} name="tier" defaultValue={tier} className="field field-sm h-10 w-28">
          <option value={1}>1. sınıf</option>
          <option value={2}>2. sınıf</option>
          <option value={3}>3. sınıf</option>
        </select>
      </div>
      <div>
        <label htmlFor={`status-${dealerId}`} className="mb-1 block text-xs font-semibold text-muted">Durum</label>
        <select id={`status-${dealerId}`} name="status" defaultValue={status} className="field field-sm h-10 w-40">
          <option value="pending">Onay bekliyor</option>
          <option value="approved">Onaylı</option>
          <option value="rejected">Reddedildi</option>
        </select>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary btn-sm h-10">
        {pending ? "…" : "Kaydet"}
      </button>
      {state?.error && <p role="alert" className="w-full text-sm font-medium text-danger">{state.error}</p>}
      {state?.message && <p role="status" className="w-full text-sm font-semibold text-ok">{state.message}</p>}
    </form>
  );
}
