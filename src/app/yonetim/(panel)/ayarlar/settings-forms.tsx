"use client";

import { useActionState } from "react";
import { addDiscountTierAction, updateContactAction, updateRateAction } from "@/actions/admin";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function RateForm() {
  const [state, action] = useActionState(updateRateAction, null);
  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-44">
          <Field label="Yeni kur (TL)" name="rate" inputMode="decimal" placeholder="51,3250" required />
        </div>
        <SubmitButton>Kuru güncelleyin</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function DiscountTierForm() {
  const [state, action] = useActionState(addDiscountTierAction, null);
  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-48">
          <Field label="Alt tutar (TL)" name="minTotal" inputMode="decimal" placeholder="100000" required />
        </div>
        <div className="w-32">
          <Field label="İskonto (%)" name="percent" inputMode="decimal" placeholder="5" required />
        </div>
        <SubmitButton className="btn btn-secondary">Basamak ekleyin</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function ContactForm({ contact }: { contact: { phone: string; whatsapp: string; email: string; address: string } }) {
  const [state, action] = useActionState(updateContactAction, null);
  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="WhatsApp numarası" name="whatsapp" type="tel" defaultValue={contact.whatsapp} placeholder="+90 5xx xxx xx xx" hint="Ülke koduyla girin." />
        <Field label="Telefon" name="phone" type="tel" defaultValue={contact.phone} />
      </div>
      <Field label="E-posta" name="email" type="email" defaultValue={contact.email} />
      <Field label="Adres" name="address" defaultValue={contact.address} />
      <FormMessage state={state} />
      <SubmitButton>Kaydedin</SubmitButton>
    </form>
  );
}
