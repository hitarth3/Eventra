import type { ComponentPropsWithoutRef } from "react";

type CredentialFieldProps = ComponentPropsWithoutRef<"input"> & {
  id: "email" | "password";
  label: string;
  error?: string;
  hint?: string;
};

export function CredentialField({ id, label, error, hint, ...input }: CredentialFieldProps) {
  const description = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ");
  return (
    <div>
      <label className="field-label" htmlFor={id}>{label}</label>
      <input
        {...input}
        className="field-input" id={id} name={id}
        aria-invalid={Boolean(error)} aria-describedby={description || undefined}
      />
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
      {hint && <p id={`${id}-hint`} className="mt-2 text-sm text-muted">{hint}</p>}
    </div>
  );
}
