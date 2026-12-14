"use client";

import { cloneElement, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { mutateCustomer } from "@/app/account-actions";
import { fieldError, fieldLimit, type FormResult } from "@/features/form-validation";
import type { Field, OperationKey } from "@/features/operations";

export function FieldInput({ field, error, inputId }: { field: Field; error?: string; inputId?: string }) {
  const value = field.value;
  if (field.type === "hidden") return <input type="hidden" name={field.name} value={String(value ?? "")}/>;
  if (field.type === "checkbox") return <label className="checkbox-field"><input name={field.name} type="checkbox" defaultChecked={Boolean(value)}/>{field.label}</label>;
  const common = { name: field.name, required: field.required, autoComplete: field.autoComplete,
    "aria-invalid": error ? true : undefined, "aria-describedby": error ? inputId : undefined,
    defaultValue: String(value ?? "") };
  const input = field.type === "select" ? <select {...common}>
    {field.required && !value && <option value="">انتخاب کنید</option>}
    {field.options?.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
  </select> : field.type === "textarea" ? <textarea {...common} rows={4} maxLength={fieldLimit(field)}/> : <input
    {...common} defaultValue={field.type === "file" ? undefined : common.defaultValue} type={field.type ?? "text"}
    min={field.min} accept={field.type === "file" ? "image/jpeg,image/png,image/webp" : undefined}
    step={field.type === "number" ? 1 : undefined} maxLength={fieldLimit(field)}
    inputMode={field.name === "postal_code" ? "numeric" : undefined}
    dir={field.type === "tel" || field.type === "email" || field.name === "postal_code" ? "ltr" : undefined}/>;
  return <label>{field.label}{field.required && " *"}{cloneElement(input, { "aria-label": field.label })}
    {error && <small className="field-error" id={inputId} role="alert">{error}</small>}
  </label>;
}

export function ValidatedForm({ fields, label, submit, registration, children }:
  { fields: Field[]; label: string; submit: (data: FormData) => Promise<FormResult>; registration?: boolean; children?: ReactNode }) {
  const prefix = useId();
  const inFlight = useRef(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function check(form: HTMLFormElement, name: string, include: boolean) {
    const field = fields.find(item => item.name === name);
    if (!field) return;
    const data = new FormData(form);
    setErrors(previous => {
      const next = { ...previous };
      if (include || next[name]) next[name] = fieldError(field, data, registration);
      if (name === "password" && next.confirmation) {
        const confirmation = fields.find(item => item.name === "confirmation");
        if (confirmation) next.confirmation = fieldError(confirmation, data, registration);
      }
      return next;
    });
  }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const missing = fields.filter(field => fieldError(field, data, registration));
    setError("");
    if (missing.length) {
      setErrors(Object.fromEntries(missing.map(field => [field.name, fieldError(field, data, registration)])));
      const first = form.elements.namedItem(missing[0].name);
      if (first instanceof HTMLElement) first.focus();
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setErrors({});
    try {
      const result = await submit(data);
      setErrors(result.fields ?? {});
      setError(result.error ?? "");
    } catch {
      setError("ارتباط با فروشگاه برقرار نشد. دوباره تلاش کنید.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return <form className="workspace-form" noValidate onSubmit={send} aria-busy={busy}
    onBlur={event => check(event.currentTarget, event.target.name, true)}
    onChange={event => check(event.currentTarget, event.target.name, false)}>
    {error && <p role="alert" className="form-error">{error}</p>}
    {fields.map(field => <FieldInput key={field.name} field={field} error={errors[field.name]} inputId={prefix + field.name}/>)}
    {children}<button className="button" disabled={busy}>{busy ? "در حال ارسال…" : label}</button>
  </form>;
}

export function ValidatedMutation({ operation, id, returnTo, fields, label }:
  { operation: OperationKey; id: string; returnTo: string; fields: Field[]; label: string }) {
  return <ValidatedForm fields={fields} label={label} submit={data => mutateCustomer(operation, id, returnTo, data)}/>;
}
