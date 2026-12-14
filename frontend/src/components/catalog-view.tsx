import Form from "next/form";
import Link from "next/link";
import { categories, categoryChildren, first, number, popularSearches, priceRanges, products, recentSearches, suggestedCategories, woodTypes } from "@/lib/catalog";
import type { Category, Query } from "@/lib/types";
import { Icon } from "@/shared/ui/icon";
import { buttonClass, EmptyState, PageShell, ProductGrid } from "./storefront";
import { AutoSubmitForm, FilterSheet, FilterTrigger } from "./catalog-controls";

const sorts = [["", "پیش‌فرض"], ["-newest", "تازه‌ترین"], ["price", "ارزان‌ترین"], ["-price", "گران‌ترین"], ["-discount", "بیشترین تخفیف"], ["-score", "محبوب‌ترین"], ["-views", "پربازدیدترین"]];
const radio = "border-warm-taupe text-walnut-brand focus:ring-walnut-brand";
const check = "rounded border-warm-taupe text-walnut-brand focus:ring-walnut-brand";
const chipLink = "px-3 py-1.5 rounded-full border border-warm-taupe bg-light-surface-container-lowest font-label text-label-md hover:border-walnut-brand hover:text-walnut-brand transition-colors duration-state-change";

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <fieldset className="flex flex-col gap-gutter-sm pb-gutter-md border-b border-sand-muted last:border-0 last:pb-0">
    <legend className="font-title text-title-sm text-light-on-surface mb-gutter-sm">{title}</legend>
    {children}
  </fieldset>;
}

export async function CatalogView({ path, query, selected, search = false }: { path: string; query: Query; selected?: Category; search?: boolean }) {
  const selectedQuery = selected ? { ...query, category: selected.slug } : query;
  const [groups, list, children, suggestions, terms, recent] = await Promise.all([selected ? [] : categories(), products(selectedQuery, search), selected ? categoryChildren(selected.slug) : [], search ? suggestedCategories() : [], search ? popularSearches() : [], search ? recentSearches() : []]);
  const phrase = first(query.q);
  const title = search ? (phrase ? `نتایج جست‌وجو برای «${phrase}»` : "جست‌وجوی محصولات") : selected?.name ?? "فروشگاه و محصولات";
  const page = Math.max(1, parseInt(first(query.page), 10) || 1);
  const pageHref = (position: number) => {
    const copy = new URLSearchParams();
    for (const key of ["q", "category", "ordering", "in_stock", "on_sale", "min_price", "max_price", "price_range"]) {
      const value = first(query[key]).trim();
      if (value && !(selected && key === "category")) copy.set(key, value);
    }
    for (const wood of selectedWoods) copy.append("wood_type", wood);
    copy.set("page", String(position));
    return path + "?" + copy.toString();
  };
  const currentRange = first(query.price_range);
  const currentCategory = first(query.category);
  const inStock = first(query.in_stock) === "true";
  const onSale = first(query.on_sale) === "true";
  const rawWoods = query.wood_type;
  const selectedWoods = (Array.isArray(rawWoods) ? rawWoods : rawWoods ? rawWoods.split(",") : []).map(item => item.trim()).filter(Boolean);
  const activeCount = [!selected && currentCategory, currentRange || first(query.min_price) || first(query.max_price), inStock, onSale, selectedWoods.length].filter(Boolean).length;
  const clearHref = search && phrase ? "/search?q=" + encodeURIComponent(phrase) : path;
  const roots = groups.filter(c => c.parent === null);
  const crumbs: [string, string?][] = search ? [["جست‌وجو"]] : selected ? [["فروشگاه", "/products"], ["دسته‌بندی‌ها", "/categories"], [selected.name]] : [["فروشگاه"]];

  return <PageShell crumbs={crumbs} title={title} subtitle={(selected?.description ? selected.description + " · " : "") + number.format(list.count) + " کالا"}
    actions={<div className="flex items-center gap-gutter-sm w-full sm:w-auto">
      <FilterTrigger activeCount={activeCount}/>
      <label className="inline-flex flex-1 sm:flex-none items-center gap-2 font-label text-label-md">
        <Icon name="sort" className="hidden xs:inline text-title-md text-walnut-brand"/><span className="hidden xs:inline">مرتب‌سازی:</span>
        <select form="catalog-filter" name="ordering" defaultValue={first(query.ordering)} aria-label="مرتب‌سازی"
          className="w-full rounded border border-warm-taupe bg-light-surface-container-lowest py-1.5 pe-8 font-body text-body-sm focus:border-walnut-brand focus:ring-0">
          {sorts.map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select>
      </label>
    </div>}>
    <AutoSubmitForm action={path} id="catalog-filter">
      {search && <input name="q" type="hidden" value={phrase}/>}
    </AutoSubmitForm>
    {search && <Form action="/search" role="search" className="flex flex-col xs:flex-row gap-gutter-sm max-w-2xl">
      <label className="flex-1 flex items-center gap-2 bg-light-surface-container-lowest rounded border border-warm-taupe px-gutter-md py-2.5 focus-within:border-walnut-brand">
        <Icon name="search" className="text-title-lg text-light-on-surface-variant"/>
        <input name="q" aria-label="عبارت جست‌وجو" defaultValue={phrase} minLength={2} maxLength={120} required placeholder="مثلاً میز جلو مبلی" className="w-full bg-transparent border-none focus:ring-0 p-0 font-body text-body-md"/>
      </label>
      <button className={buttonClass()}>جست‌وجو</button>
    </Form>}
    {!selected && !search && roots.length > 0 && <div className="flex gap-gutter-sm overflow-x-auto no-scrollbar -mx-gutter-md px-gutter-md sm:mx-0 sm:px-0 lg:hidden">
      {roots.map(c => <Link key={c.id} href={"/categories/" + encodeURIComponent(c.slug)} className={chipLink + " shrink-0"}>{c.name}</Link>)}
    </div>}
    {selected && children.length > 0 && <div className="flex gap-gutter-sm overflow-x-auto no-scrollbar lg:hidden">
      {children.map(c => <Link key={c.id} href={"/categories/" + encodeURIComponent(c.slug)} className={chipLink + " shrink-0"}>{c.name}</Link>)}
    </div>}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
  <FilterSheet resultLabel={`نمایش ${number.format(list.count)} کالا`}>
    <div className="flex flex-col gap-gutter-md bg-light-surface-container-lowest lg:border lg:border-warm-taupe rounded-md lg:p-gutter-md">
      <div className="flex items-center justify-between">
        <h2 className="font-title text-title-md text-light-on-surface inline-flex items-center gap-1.5"><Icon name="tune" className="text-title-md text-walnut-brand"/> فیلترها</h2>
        <Link href={clearHref} className="font-label text-label-md text-walnut-brand hover:underline">حذف فیلترها</Link>
      </div>
      {!selected && roots.length > 0 && <Group title="دسته‌بندی">
        <label className="inline-flex items-center gap-2 font-body text-body-md"><input form="catalog-filter" type="radio" name="category" value="" className={radio} defaultChecked={!currentCategory}/>همه محصولات</label>
        {roots.map(c => <label key={c.id} className="inline-flex items-center gap-2 font-body text-body-md"><input form="catalog-filter" type="radio" name="category" value={c.slug} className={radio} defaultChecked={currentCategory === c.slug}/>{c.name}</label>)}
      </Group>}
      {selected && children.length > 0 && <Group title="زیردسته‌ها">
        {children.map(c => <Link key={c.id} href={"/categories/" + encodeURIComponent(c.slug)} className="inline-flex items-center justify-between font-body text-body-md hover:text-walnut-brand">{c.name}<Icon name="chevron_left" className="text-title-sm"/></Link>)}
      </Group>}
      <Group title="محدوده قیمت">
        {priceRanges.map(([value, label]) => <label key={value} className="inline-flex items-center gap-2 font-body text-body-md">
          <input form="catalog-filter" type="radio" name="price_range" value={value} className={radio} defaultChecked={currentRange === value && !first(query.min_price) && !first(query.max_price)}/>{label}
        </label>)}
      </Group>
      <Group title="وضعیت">
        <label className="inline-flex items-center justify-between gap-2 font-body text-body-md">فقط کالاهای موجود
          <input form="catalog-filter" name="in_stock" type="checkbox" value="true" className={check} defaultChecked={inStock}/>
        </label>
      </Group>
    </div>
  </FilterSheet>
      <section id="catalog-results" className="lg:col-span-9 min-w-0" aria-live="polite">
        {list.results.length ? <ProductGrid items={list.results}/> : <EmptyState icon="search_off" title="کالایی با این فیلترها پیدا نشد"
          desc="فیلترها را کم‌تر کنید یا عبارت جستجو را تغییر دهید. اگر مدل دلخواهتان را نیافتید، می‌توانید سفارش ساخت اختصاصی ثبت کنید."
          action={<div className="flex flex-wrap justify-center gap-gutter-sm"><Link href={clearHref} className={buttonClass()}>حذف فیلترها</Link><Link href="/custom-order" className={buttonClass("secondary")}>سفارش اختصاصی</Link></div>}/>}
        {(list.next || list.previous) && <nav className="pagination" aria-label="صفحه‌بندی">
          {list.previous && <Link href={pageHref(page - 1)}>صفحه قبل</Link>}<span aria-current="page">{number.format(page)}</span>{list.next && <Link href={pageHref(page + 1)}>صفحه بعد</Link>}
        </nav>}
      </section>
    </div>
    {search && recent.length > 0 && <section className="flex flex-col gap-gutter-sm"><h2 className="font-title text-title-lg">جست‌وجوهای اخیر شما</h2><div className="flex flex-wrap gap-gutter-sm">{recent.map(({ term }) => <Link key={term} className={chipLink} href={"/search?q=" + encodeURIComponent(term)}>{term}</Link>)}</div></section>}
    {search && terms.length > 0 && <section className="flex flex-col gap-gutter-sm"><h2 className="font-title text-title-lg">جست‌وجوهای محبوب</h2><div className="flex flex-wrap gap-gutter-sm">{terms.map(({ term }) => <Link key={term} className={chipLink} href={"/search?q=" + encodeURIComponent(term)}>{term}</Link>)}</div></section>}
    {search && suggestions.length > 0 && <section className="flex flex-col gap-gutter-sm"><h2 className="font-title text-title-lg">دسته‌های مرتبط</h2><div className="flex flex-wrap gap-gutter-sm">{suggestions.map(c => <Link key={c.id} className={chipLink} href={"/categories/" + encodeURIComponent(c.slug)}>{c.name}</Link>)}</div></section>}
  </PageShell>;
}
