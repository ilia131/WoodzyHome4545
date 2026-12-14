import Link from "next/link";
import { Picture } from "@/shared/ui/storefront";
import { Icon } from "@/shared/ui/icon";
import type { Category } from "@/lib/types";

/** Bento layout from the design: one large tile, two medium, then small tiles. */
const tile = [
  { wrap: "col-span-2 lg:col-span-6 h-52 sm:h-64 lg:h-72", title: "font-headline text-title-lg sm:text-headline-sm lg:text-headline-md", pad: "p-gutter-md lg:p-gutter-lg" },
  { wrap: "col-span-1 lg:col-span-3 h-44 sm:h-56 lg:h-72", title: "font-headline text-title-md sm:text-headline-sm", pad: "p-gutter-md" },
  { wrap: "col-span-1 lg:col-span-3 h-44 sm:h-56 lg:h-72", title: "font-headline text-title-md sm:text-headline-sm", pad: "p-gutter-md" },
];
const small = { wrap: "col-span-1 lg:col-span-4 h-44 sm:h-56 lg:h-64", title: "font-headline text-title-md sm:text-headline-sm", pad: "p-gutter-md" };

export function CategoryTile({ category, index = 3, last = false }: { category: Category; index?: number; last?: boolean }) {
  const style = tile[index] ?? small;
  return <Link prefetch={false} href={"/categories/" + encodeURIComponent(category.slug)}
    className={`${style.wrap} ${last && index >= 3 ? "max-lg:col-span-2" : ""} relative rounded-md overflow-hidden group border border-warm-taupe bg-sand-cream`}>
    <Picture src={category.image} alt="" sizes="(max-width: 768px) 100vw, 50vw" className="absolute inset-0 group-hover:scale-105 transition-transform duration-surface-enter"/>
    <div className="absolute inset-0 bg-gradient-to-t from-light-on-surface/85 via-light-on-surface/25 to-transparent"/>
    <div className={`absolute inset-x-0 bottom-0 flex items-end justify-between gap-gutter-sm ${style.pad}`}>
      <div className="flex flex-col gap-1 min-w-0">
        {!!category.product_count && <span className="self-start px-2 py-0.5 rounded-sm bg-sand-cream text-light-on-surface font-label text-label-sm">{new Intl.NumberFormat("fa-IR").format(category.product_count)} مدل موجود</span>}
        <h3 className={`${style.title} text-light-on-primary`}>{category.name}</h3>
        {category.description && <p className="hidden sm:block font-body text-body-sm text-light-on-primary/90 line-clamp-1">{category.description}</p>}
      </div>
      <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-light-surface-container-lowest/20 text-light-on-primary border border-light-on-primary/40 flex items-center justify-center shrink-0">
        <Icon name="arrow_back" className="text-title-md"/>
      </span>
    </div>
  </Link>;
}

export function CategoryGrid({ items }: { items: Category[] }) {
  return items.length ? <div className="grid grid-cols-2 lg:grid-cols-12 gap-gutter-sm sm:gap-gutter-md">
    {items.map((c, index) => <CategoryTile key={c.id} category={c} index={index} last={index === items.length - 1 && items.length % 2 === 0}/>)}
  </div> : <div className="empty">دسته‌بندی پیدا نشد.</div>;
}
