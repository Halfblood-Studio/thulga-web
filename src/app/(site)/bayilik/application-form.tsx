"use client";

import { useActionState } from "react";
import { applyForDealership } from "@/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function ApplicationForm() {
  const [state, action] = useActionState(applyForDealership, null);
  const err = state?.fieldErrors ?? {};
  const val = state?.values ?? {};
  return (
    <form action={action} className="space-y-8">
      <fieldset className="space-y-5">
        <legend className="mb-4 text-lg font-bold">Firma bilgileri</legend>
        <Field label="Firma adı" name="companyName" defaultValue={val.companyName} autoComplete="organization" required error={err.companyName} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Vergi no ya da TC kimlik no" name="taxId" defaultValue={val.taxId} inputMode="numeric" required error={err.taxId} />
          <Field label="Vergi dairesi" name="taxOffice" defaultValue={val.taxOffice} error={err.taxOffice} />
        </div>
        <div className="grid gap-5 sm:grid-cols-[1fr_2fr]">
          <Field label="Şehir" name="city" defaultValue={val.city} autoComplete="address-level1" required error={err.city} />
          <Field label="Açık adres" name="address" defaultValue={val.address} autoComplete="street-address" required error={err.address} />
        </div>
      </fieldset>
      <fieldset className="space-y-5">
        <legend className="mb-4 text-lg font-bold">Yetkili kişi ve hesap</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Ad soyad" name="contactName" defaultValue={val.contactName} autoComplete="name" required error={err.contactName} />
          <Field label="Telefon" name="phone" defaultValue={val.phone} type="tel" autoComplete="tel" required error={err.phone} />
        </div>
        <Field label="E-posta" name="email" defaultValue={val.email} type="email" autoComplete="email" required error={err.email} />
        <Field
          label="Şifre"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          error={err.password}
          hint="En az 8 karakter. Bu e-posta ve şifreyle giriş yapacaksınız."
        />
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary h-14 w-full text-base">Başvuruyu gönderin</SubmitButton>
    </form>
  );
}
