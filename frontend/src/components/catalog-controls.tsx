"use client";

import Form from "next/form";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Icon } from "@/shared/ui/icon";
import { buttonClass } from "@/shared/ui/storefront";

/**
 * GET form that re-submits when a select, radio or checkbox changes (the design filters apply instantly).
 * The fields live elsewhere in the page and join the form through their `form` attribute, so their
 * change events never bubble through it: listen on the document instead.
 */
export function AutoSubmitForm({ action, id, children }: { action: string; id: string; children?: ReactNode }) {
  useEffect(() => {
    const onChange = (event: Event) => {
      const target = event.target as HTMLInputElement | HTMLSelectElement | null;
      if (!target || target.form?.id !== id) return;
      if (target.tagName === "SELECT" || target.type === "radio" || target.type === "checkbox") target.form.requestSubmit();
    };
    document.addEventListener("change", onChange);
    return () => document.removeEventListener("change", onChange);
  }, [id]);
  return <Form action={action} id={id} scroll={false}>{children}</Form>;
}

const OPEN_EVENT = "woodzy:catalog-filters";

export function FilterTrigger({ activeCount }: { activeCount: number }) {
  return <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))} aria-controls="catalog-filter-panel"
    className={buttonClass("secondary", "sm", "lg:hidden flex-1 sm:flex-none")}>
    <Icon name="tune" className="text-title-md"/>فیلترها{activeCount > 0 && ` (${new Intl.NumberFormat("fa-IR").format(activeCount)})`}
  </button>;
}

/**
 * The filter fields are rendered once: a sticky sidebar from `lg`, a bottom sheet below it.
 * Rendering them once keeps a single set of form-associated inputs.
 */
export function FilterSheet({ children, resultLabel }: { children: ReactNode; resultLabel: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const search = useSearchParams();
  useEffect(() => setOpen(false), [pathname, search]);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [open]);
  return <>
    {open && <div className="lg:hidden fixed inset-0 z-50 bg-light-on-surface/50" aria-hidden="true" onClick={() => setOpen(false)}/>}
    <aside id="catalog-filter-panel" aria-label="فیلتر و دسته‌بندی" role={open ? "dialog" : undefined} aria-modal={open || undefined}
      className={`${open ? "fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] rounded-t-lg bg-light-surface-bright shadow-xl" : "hidden"} flex-col
        lg:flex lg:col-span-3 lg:sticky lg:top-40 lg:inset-auto lg:z-auto lg:max-h-none lg:rounded-none lg:bg-transparent lg:shadow-none`}>
      <div className="lg:hidden flex items-center justify-between px-gutter-md py-3 border-b border-sand-muted">
        <h2 className="font-title text-title-md">فیلتر و دسته‌بندی</h2>
        <button type="button" onClick={() => setOpen(false)} aria-label="بستن" className="w-9 h-9 rounded-full hover:bg-sand-cream flex items-center justify-center"><Icon name="close" className="text-title-lg"/></button>
      </div>
      <div className="flex-1 overflow-y-auto p-gutter-md lg:p-0 lg:overflow-visible">{children}</div>
      <div className="lg:hidden p-gutter-md border-t border-sand-muted">
        <button type="button" onClick={() => setOpen(false)} className={buttonClass("primary", "md", "w-full")}>{resultLabel}</button>
      </div>
    </aside>
  </>;
}
