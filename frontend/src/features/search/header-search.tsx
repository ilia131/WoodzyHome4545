"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Form from "next/form";
import { searchApi } from "@/features/search/api";
import { Icon } from "@/shared/ui/icon";

export function HeaderSearch() {
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setTerm(query.trim()), 250);
    return () => window.clearTimeout(id);
  }, [query]);
  const { currentData } = searchApi.useSuggestionsQuery(term, { skip: !open || term.length < 2 });
  const suggestions = currentData ? [
    ...currentData.products.map(row => ({ ...row, kind: "محصول", href: "/products/" + encodeURIComponent(row.slug) })),
    ...currentData.categories.map(row => ({ ...row, kind: "دسته‌بندی", title: row.name, href: "/categories/" + encodeURIComponent(row.slug) })),
  ] : [];
  return <Form action="/search" role="search"
    className="relative order-last w-full sm:order-none sm:w-auto sm:flex-1 min-w-0 max-w-xl flex items-center bg-[#DBD6CF] rounded px-gutter-md py-2 lg:py-2.5 border border-transparent focus-within:border-walnut-brand focus-within:bg-light-surface-container-lowest transition-colors duration-state-change"
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}>
    <button aria-label="اجرای جست‌وجو" className="text-light-on-surface-variant hover:text-walnut-brand ms-0 me-2 flex">
      <Icon name="search" className="text-title-lg"/>
    </button>
    <input aria-label="جست‌وجوی محصولات" name="q" type="search" minLength={2} maxLength={120} required placeholder="جستجوی محصول یا دسته‌بندی..." value={query}
      onFocus={() => setOpen(true)} onChange={event => { setOpen(true); setQuery(event.target.value); }} autoComplete="off"
      className="w-full bg-transparent border-none focus:ring-0 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant p-0"/>
    {open && query.trim() === term && suggestions.length > 0 && <ul aria-label="پیشنهادهای جست‌وجو"
      className="absolute inset-x-0 top-full mt-1 z-50 max-h-80 overflow-y-auto rounded-md border border-warm-taupe bg-light-surface-container-lowest shadow-lg py-1">
      {suggestions.map(row => <li key={row.href}>
        <Link prefetch={false} href={row.href} onClick={() => setOpen(false)} className="flex items-center justify-between gap-gutter-sm px-gutter-md py-2.5 font-body text-body-md hover:bg-sand-cream/60">
          <span className="truncate">{row.title}</span><span className="font-label text-label-sm text-light-on-surface-variant shrink-0">{row.kind}</span>
        </Link>
      </li>)}
    </ul>}
  </Form>;
}
