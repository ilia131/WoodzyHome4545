import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asMetadata, SEOJsonLd } from "@/lib/seo";
import { AddToCart } from "@/features/cart/guest-cart";
import { Gallery } from "@/features/products/gallery";
import { FavoriteButton, PageShell, ProductCard, ScrollRow } from "@/components/storefront";
import { category, collection, favoriteIds, first, number, product, reviews, toman, priceInToman } from "@/lib/catalog";
import type { Product, Query } from "@/lib/types";
import { Icon } from "@/shared/ui/icon";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Query> };
const tabs = [["details", "معرفی"], ["specs", "مشخصات"], ["reviews", "نظرات"], ["care", "ارسال و ضمانت"]] as const;

export async function generateMetadata({ params }: Props) {
  const item = await product((await params).slug);
  return asMetadata(item?.seo);
}

async function ProductRecommendations({ slug, similar = false }: { slug: string; similar?: boolean }) {
  const title = similar ? "محصولات مشابه" : "محصولات مرتبط";
  try {
    const items = await collection("products/" + encodeURIComponent(slug) + (similar ? "/similar/" : "/related/"), slug);
    if (!items.length) return null;
    const saved = await favoriteIds(items.map(item => item.id)).catch(() => null);
    return <section className="flex flex-col gap-gutter-md">
      <h2 className="font-headline text-headline-sm sm:text-headline-md">{title}</h2>
      <ScrollRow lgCols={4}>{items.map(p => <div key={p.id}><ProductCard product={p} remove={saved ? saved.has(p.id) : null}/></div>)}</ScrollRow>
    </section>;
  } catch {
    return similar ? null : <section className="flex flex-col gap-gutter-md"><h2 className="font-headline text-headline-md">{title}</h2><p className="empty" role="status">دریافت پیشنهادها موقتاً امکان‌پذیر نیست.</p></section>;
  }
}

function Stars({ value }: { value: number }) {
  return <span className="inline-flex text-warning" aria-label={number.format(value) + " از ۵"}>
    {Array.from({ length: 5 }, (_, i) => <Icon key={i} name="star" filled={i < Math.round(value)} className="text-title-sm"/>)}
  </span>;
}

async function ProductReviews({ item }: { item: Product }) {
  const comments = await reviews(item.id).catch(() => null);
  return <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
    <div className="lg:col-span-8 flex flex-col gap-gutter-md">
      <p className="font-body text-body-md text-light-on-surface-variant">
        {item.review_count && item.average_rating != null
          ? <>امتیاز میانگین <b className="text-light-on-surface tabular-nums">{number.format(Number(item.average_rating.toFixed(1)))}</b> از {number.format(item.review_count)} دیدگاه</>
          : "هنوز امتیازی برای این محصول ثبت نشده است."}
      </p>
      {!comments ? <p className="empty" role="status">دریافت دیدگاه‌ها موقتاً امکان‌پذیر نیست.</p>
        : comments.length ? comments.map(review => <article key={review.id} className="border border-sand-muted rounded p-gutter-md flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-gutter-sm"><span className="font-title text-title-sm">{review.title}</span><Stars value={review.rating}/></div>
          <span className="font-body text-body-sm text-light-on-surface-variant">{review.author_name || "کاربر وودزی"}{review.created_at && " • " + new Date(review.created_at).toLocaleDateString("fa-IR", { dateStyle: "medium" })}</span>
          <p className="font-body text-body-md">{review.comment}</p>
          {review.replies.map(reply => <blockquote key={reply.id} className="mt-1 rounded bg-sand-cream/50 border-s-4 border-walnut-brand px-gutter-md py-gutter-sm">
            <b className="font-label text-label-md text-walnut-brand">پاسخ فروشگاه</b><p className="font-body text-body-sm">{reply.comment}</p>
          </blockquote>)}
        </article>) : <p className="font-body text-body-md text-light-on-surface-variant py-gutter-md">هنوز دیدگاه تأییدشده‌ای ثبت نشده است. اولین نفر باشید.</p>}
    </div>
    <div className="lg:col-span-4 flex flex-col gap-gutter-sm bg-sand-cream/40 border border-sand-muted rounded-md p-gutter-md self-start">
      <h3 className="font-title text-title-md">ثبت نظر</h3>
      <p className="font-body text-body-sm text-light-on-surface-variant">دیدگاه شما پس از تأیید فروشگاه نمایش داده می‌شود.</p>
      <Link className="button" href={"/account/activity?product=" + item.id}>ثبت دیدگاه</Link>
    </div>
  </div>;
}

export default async function ProductPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const item = await product(slug);
  if (!item) notFound();
  const query = await searchParams;
  const tab = first(query.tab);
  const active = tabs.some(t => t[0] === tab) ? tab : "details";
  const group = await category(item.category).catch(() => undefined);
  const gallery = item.main_image && !item.gallery.some(i => i.image === item.main_image)
    ? [{ id: 0, image: item.main_image, position: 0, alt_text: item.main_image_alt_text || item.title }, ...item.gallery] : item.gallery;
  const discount = Number(item.discount_percentage);
  const crumbs: [string, string?][] = [["فروشگاه", "/products"], ...(group ? [[group.name, "/categories/" + encodeURIComponent(group.slug)] as [string, string]] : []), [item.title]];

  return <PageShell crumbs={crumbs}>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg xl:gap-gutter-xl items-start min-w-0">
      <Gallery key={item.slug} images={gallery} title={item.title}/>
      <div className="flex flex-col gap-gutter-md min-w-0">
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {group && <Link href={"/categories/" + encodeURIComponent(group.slug)} className="font-label text-label-sm text-light-on-surface-variant hover:text-walnut-brand">{group.name}</Link>}
            {item.material && <span className="font-label text-label-sm text-light-on-surface-variant">{item.material}</span>}
            <span className="inline-flex items-center gap-0.5 text-warning">
              <Icon name="star" filled className="text-title-sm"/>
              {item.review_count && item.average_rating != null
                ? <><span className="font-label text-label-md text-light-on-surface tabular-nums">{number.format(Number(item.average_rating.toFixed(1)))}</span><span className="font-body text-body-sm text-light-on-surface-variant">({number.format(item.review_count)} نظر)</span></>
                : <span className="font-body text-body-sm text-light-on-surface-variant">بدون امتیاز ثبت‌شده</span>}
            </span>
          </div>
          <h1 className="font-headline text-title-lg xs:text-headline-sm sm:text-headline-md xl:text-headline-lg text-light-on-surface">{item.title}</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">{item.short_description}</p>
        </div>

        {item.variants && item.variants.length > 1 && <fieldset className="flex flex-col gap-gutter-sm">
          <legend className="font-label text-label-md text-light-on-surface-variant mb-1.5">ابعاد / مدل</legend>
          <div className="flex flex-wrap gap-gutter-sm">
            {item.variants.map(variant => {
              const current = variant.slug === item.slug;
              const label = [variant.variant_size, variant.variant_color].filter(Boolean).join(" • ") || variant.title;
              return <Link key={variant.id} href={"/products/" + encodeURIComponent(variant.slug)} aria-current={current ? "page" : undefined}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded border font-label text-label-md transition-colors duration-state-change ${current ? "border-walnut-brand bg-sand-cream text-walnut-brand" : "border-warm-taupe bg-light-surface-container-lowest hover:bg-sand-cream/60"} ${variant.in_stock ? "" : "opacity-60"}`}>
                {label}{!current && <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">{toman(variant.effective_price)}</span>}
              </Link>;
            })}
          </div>
        </fieldset>}

        <div className="bg-sand-cream/50 border border-sand-muted rounded-md p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-end justify-between gap-x-gutter-md gap-y-1">
            <div className="flex items-center gap-gutter-sm">
              {discount > 0 && <span className="px-2 py-0.5 rounded-full bg-discount-badge text-on-discount-badge font-label text-label-md tabular-nums">{number.format(discount)}٪</span>}
              {item.discount_price && <s className="font-body text-body-md text-light-on-surface-variant tabular-nums">{toman(item.price)}</s>}
            </div>
            <strong className="font-headline text-title-lg sm:text-headline-sm text-walnut-brand tabular-nums">{toman(item.effective_price)}</strong>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">امکان خرید اقساطی از طریق ترب‌پی، اسنپ‌پی و دیجی‌پی</p>
        </div>

        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm font-body text-body-sm text-light-on-surface-variant">
          <li className={`inline-flex items-center gap-1.5 ${item.in_stock ? item.stock_remaining ? "text-warning" : "" : "text-light-error"}`}><Icon name="inventory_2" className="text-title-md text-walnut-brand"/>
            {!item.in_stock ? "ناموجود" : item.stock_remaining ? `تنها ${number.format(item.stock_remaining)} عدد باقی مانده` : "موجود در انبار"}</li>
          {item.lead_time_days ? <li className="inline-flex items-center gap-1.5"><Icon name="schedule" className="text-title-md text-walnut-brand"/>آماده‌سازی: حدود {number.format(item.lead_time_days)} روز کاری</li>
            : <li className="inline-flex items-center gap-1.5"><Icon name="local_shipping" className="text-title-md text-walnut-brand"/>ارسال با بسته‌بندی ضدضربه</li>}
          <li className="inline-flex items-center gap-1.5"><Icon name="workspace_premium" className="text-title-md text-walnut-brand"/>ضمانت کیفیت چوب و اتصالات</li>
          <li className="inline-flex items-center gap-1.5"><Icon name="receipt_long" className="text-title-md text-walnut-brand"/>کد کالا: <span dir="ltr" className="tabular-nums">{item.sku}</span></li>
        </ul>

        <AddToCart inStock={item.in_stock} priceLabel={toman(item.effective_price)} oldPriceLabel={item.discount_price ? toman(item.price) : undefined}
          line={{ id: item.id, slug: item.slug, title: item.title, unitPriceToman: priceInToman(item.effective_price), image: item.main_image ?? undefined }}
          favorite={<Suspense fallback={null}><ProductFavorite id={item.id}/></Suspense>}/>
      </div>
    </div>

    <section id="product-details" className="bg-light-surface-container-lowest border border-warm-taupe rounded-md scroll-mt-40">
      <nav aria-label="اطلاعات محصول" className="flex overflow-x-auto no-scrollbar border-b border-sand-muted px-gutter-sm sm:px-gutter-md">
        {tabs.map(([id, label]) => <Link key={id} href={"?tab=" + id + "#product-details"} scroll={false} aria-current={active === id ? "page" : undefined}
          className={`px-4 py-3.5 font-label text-label-lg shrink-0 border-b-2 -mb-px transition-colors duration-state-change ${active === id ? "border-walnut-brand text-walnut-brand" : "border-transparent text-light-on-surface-variant hover:text-walnut-brand"}`}>{label}</Link>)}
      </nav>
      <div className="p-gutter-md sm:p-gutter-lg">
        {active === "details" && <div className="flex flex-col gap-gutter-sm max-w-prose font-body text-body-lg text-light-on-surface whitespace-pre-line">{item.description || item.short_description}</div>}
        {active === "specs" && <dl className="max-w-2xl divide-y divide-sand-muted">
          {[...(item.specs ?? []).map(spec => [spec.name, spec.value]), ...(item.material ? [["متریال", item.material]] : []), ...(item.wood_type ? [["نوع چوب", item.wood_type]] : []),
            ["کد کالا", item.sku], ["دسته‌بندی", group?.name ?? "—"], ["وضعیت موجودی", item.in_stock ? "موجود" : "ناموجود"]].map(([k, v]) =>
            <div key={k} className="grid grid-cols-3 gap-gutter-md py-3"><dt className="font-label text-label-lg text-light-on-surface-variant">{k}</dt><dd className="col-span-2 font-body text-body-md">{v}</dd></div>)}
        </dl>}
        {active === "reviews" && <Suspense fallback={<p role="status">در حال دریافت دیدگاه‌ها…</p>}><ProductReviews item={item}/></Suspense>}
        {active === "care" && <ul className="flex flex-col gap-gutter-sm font-body text-body-md max-w-prose list-disc ps-5">
          <li>ارسال سراسری با بسته‌بندی چندلایه ضدضربه.</li>
          <li>ضمانت کیفیت چوب و اتصالات و ضمانت سلامت فیزیکی کالا هنگام تحویل.</li>
          <li>برای جزئیات بیشتر <Link className="inline-link" href="/info/shipping">شیوه‌های ارسال</Link> و <Link className="inline-link" href="/info/wood-care">نگهداری از چوب</Link> را ببینید.</li>
        </ul>}
      </div>
    </section>
    <Suspense fallback={null}><ProductRecommendations slug={slug}/></Suspense>
    <Suspense fallback={null}><ProductRecommendations slug={slug} similar/></Suspense>
    <SEOJsonLd seo={item.seo}/>
  </PageShell>;
}

async function ProductFavorite({ id }: { id: number }) {
  const favorites = await favoriteIds([id]).catch(() => null);
  if (!favorites) return null;
  return <FavoriteButton id={id} remove={favorites.has(id)} withLabel/>;
}
