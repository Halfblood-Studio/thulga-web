"use client";

import { useActionState } from "react";
import { login } from "@/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(login, null);
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      {next && <input type="hidden" name="sonra" value={next} />}
      <Field label="E-posta" name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} />
      <Field label="Şifre" name="password" type="password" autoComplete="current-password" required />
      <SubmitButton className="btn btn-primary w-full">Giriş yapın</SubmitButton>
    </form>
  );
}
