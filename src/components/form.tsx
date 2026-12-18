"use client";

import { useActionState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/form";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

export function SubmitButton({ children, className = "btn btn-primary", ...rest }: ComponentProps<"button">) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending || rest.disabled} aria-busy={pending} {...rest}>
      {children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (state?.error)
    return (
      <p role="alert" className="rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-sm font-medium text-danger">
        {state.error}
      </p>
    );
  if (state?.message)
    return (
      <p role="status" className="rounded-xl border border-ok/25 bg-ok/5 px-4 py-3 text-sm font-medium text-ok">
        {state.message}
      </p>
    );
  return null;
}

// Sunucu eylemine bağlı form: hata ve başarı iletisini kendi içinde gösterir.
export function ActionForm({
  action,
  children,
  className,
  messagePosition = "bottom",
}: {
  action: Action;
  children: ReactNode | ((state: FormState) => ReactNode);
  className?: string;
  messagePosition?: "top" | "bottom" | "none";
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className={className} noValidate={false}>
      {messagePosition === "top" && <FormMessage state={state} />}
      {typeof children === "function" ? children(state) : children}
      {messagePosition === "bottom" && <FormMessage state={state} />}
    </form>
  );
}

export function Field({
  label,
  name,
  error,
  hint,
  ...input
}: { label: string; name: string; error?: string; hint?: string } & ComponentProps<"input">) {
  const id = `f-${name}`;
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        name={name}
        className={`field ${error ? "border-danger" : ""}`}
        aria-invalid={!!error}
        aria-describedby={error || hint ? `${id}-d` : undefined}
        {...input}
      />
      {(error || hint) && (
        <p id={`${id}-d`} className={`mt-1.5 text-sm ${error ? "text-danger" : "text-muted"}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
