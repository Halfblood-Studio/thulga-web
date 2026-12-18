"use client";

import { useActionState } from "react";
import { adminLogin } from "@/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function AdminLoginForm() {
  const [state, action] = useActionState(adminLogin, null);
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      <Field label="E-posta" name="email" type="email" autoComplete="username" required defaultValue={state?.values?.email} />
      <Field label="Şifre" name="password" type="password" autoComplete="current-password" required />
      <SubmitButton className="btn btn-primary w-full">Giriş yapın</SubmitButton>
    </form>
  );
}
