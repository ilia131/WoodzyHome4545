"use client";

import { useState } from "react";
import { CategoryTile } from "./grid";
import { Icon } from "@/shared/ui/icon";
import type { Category } from "@/lib/types";

const normalizeText = (text: string) => text.trim().replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/‌/g, " ").replace(/\s+/g, " ");
const chip = "px-4 py-2 rounded-full border font-label text-label-md transition-colors duration-state-change";

export function CategoryDirectory({ items }: { items: Category[] }) {
  const [query, setQuery] = useState("");
  const [rootsOnly, setRootsOnly] = useState(false);
  const matched = items.filter(item => (!rootsOnly || item.parent === null) && normalizeText(item.name).includes(normalizeText(query)));
  return <div className="flex flex-col gap-gutter-md">
    <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm sm:gap-gutter-md">
      <label className="flex-1 max-w-xl flex items-center gap-2 bg-light-surface-container-lowest rounded border border-warm-taupe px-gutter-md py-2.5 focus-within:border-walnut-brand">
        <Icon name="search" className="text-title-lg text-light-on-surface-variant"/>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="نام دسته‌بندی را جست‌وجو کنید" aria-label="جست‌وجوی دسته‌بندی"
          className="w-full bg-transparent border-none focus:ring-0 p-0 font-body text-body-md placeholder:text-light-on-surface-variant"/>
      </label>
      <div className="flex gap-gutter-sm" aria-label="فیلتر دسته‌بندی">
        <button type="button" aria-pressed={!rootsOnly} onClick={() => setRootsOnly(false)} className={`${chip} ${!rootsOnly ? "border-walnut-brand bg-sand-cream text-walnut-brand" : "border-warm-taupe bg-light-surface-container-lowest hover:bg-sand-cream/60"}`}>همه دسته‌ها</button>
        <button type="button" aria-pressed={rootsOnly} onClick={() => setRootsOnly(true)} className={`${chip} ${rootsOnly ? "border-walnut-brand bg-sand-cream text-walnut-brand" : "border-warm-taupe bg-light-surface-container-lowest hover:bg-sand-cream/60"}`}>دسته‌های اصلی</button>
      </div>
    </div>
    {matched.length ? <div className="grid grid-cols-2 lg:grid-cols-12 gap-gutter-sm sm:gap-gutter-md">
      {matched.map((c, index) => <CategoryTile key={c.id} category={c} index={index} last={index === matched.length - 1 && matched.length % 2 === 0}/>)}
    </div> : <div className="empty" role="status">دسته‌بندی مطابق جست‌وجو پیدا نشد.</div>}
  </div>;
}
