import { Suspense, cache } from "react";
import Link from "next/link";
import Image from "next/image";
import { asMetadata, filteredCatalog, SEOJsonLd } from "@/lib/seo";
import type { Query } from "@/lib/types";
import { NewsletterForms } from "@/components/store-forms";
import { Advantages, CategoryGrid, Heading, Picture, ProductCard, ScrollRow } from "@/components/storefront";
import { amazing, articles, clubLevels, collection, first, siteSeo, suggestedCategories } from "@/lib/catalog";
import { Countdown } from "@/components/countdown";
import { createFavoriteLookup } from "@/features/favorites/lookup";
import Carousel from "@/shared/ui/carousel";
import { Icon } from "@/shared/ui/icon";
import { buttonClass } from "@/shared/ui/storefront";
import { supportPhone } from "@/components/layout/nav";

const homeSeo = cache((filtered: boolean) => siteSeo("home", filtered).catch(() => null));
const number = new Intl.NumberFormat("fa-IR");
type Favorites = ReturnType<typeof createFavoriteLookup>;

export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }) {
  return asMetadata(await homeSeo(filteredCatalog(await searchParams)));
}

async function HomeStructuredData({ query }: { query: Promise<Query> }) {
  return <SEOJsonLd seo={await homeSeo(filteredCatalog(await query))}/>;
}

function Hero() {
  return <section aria-labelledby="home-title" className="relative w-full overflow-hidden border-b border-warm-taupe min-h-[440px] sm:min-h-[480px] lg:min-h-[540px] flex items-center">
    <Image src="/home/hero.webp" alt="نشیمن مدرن وودزی هوم با شومینه، مبل کرم و میز جلو مبلی چوبی" fill priority sizes="100vw" className="object-cover object-bottom sm:object-center"/>
    <div className="absolute inset-0 bg-gradient-to-b from-[#E6E5E1]/90 via-[#E6E5E1]/45 to-transparent sm:bg-gradient-to-l sm:from-[#E6E5E1]/95 sm:via-[#E6E5E1]/70 sm:to-transparent" aria-hidden="true"/>
    <div className="relative z-10 w-full max-w-[1360px] mx-auto px-gutter-md sm:px-gutter-lg py-8 sm:py-10 lg:py-14 flex flex-col justify-between gap-gutter-lg sm:gap-gutter-xl">
      <div className="max-w-xl flex flex-col items-start gap-gutter-md">
        <span className="px-2.5 py-1.5 rounded-full bg-warm-taupe/50 text-light-on-surface font-label text-label-sm sm:text-label-md border border-warm-taupe">کالکشن جدید مبلمان و چوب طبیعی</span>
        <h1 id="home-title" className="font-display text-display-lg-mobile lg:text-display-lg text-light-on-surface text-balance">هارمونی چوب و زندگی مدرن</h1>
        <p className="hidden md:block font-body text-body-lg text-light-on-surface max-w-prose text-pretty">
          با انتخابی از جنس چوب به خانه‌تان زیبایی و اصالت ببخشید و کیفیت را در محصولات چوبی وودزی هوم تجربه کنید.
        </p>
        <div className="flex flex-col xs:flex-row gap-3">
          <Link href="/products?ordering=-newest" className={buttonClass("primary", "fluid")}>مشاهده کالکشن جدید <Icon name="arrow_back" className="hidden md:inline-block text-title-md"/></Link>
          <Link href="/custom-order" className={buttonClass("secondary", "fluid", "bg-light-surface-container-lowest/90")}><Icon name="straighten" className="hidden md:inline-block text-title-md text-walnut-brand"/>سفارش ساخت ابعاد دلخواه</Link>
        </div>
      </div>
      <div className="max-w-2xl w-full lg:w-auto pt-4"><Advantages/></div>
    </div>
  </section>;
}

async function loadShelf(path: string, favorites: Favorites, onlyFavorited = false) {
  const products = await collection(path);
  const items = onlyFavorited ? products.filter(item => (item.favorite_count ?? 0) > 0) : products;
  const saved = await favorites(items.map(item => item.id)).catch(() => null);
  return { items, saved };
}

/** "شگفت‌انگیز" band: the running Django campaign with its countdown, else the best discounts. */
async function AmazingOffers({ favorites }: { favorites: Favorites }) {
  const campaign = await amazing().catch(() => null);
  let products = campaign?.products ?? [];
  if (!campaign) {
    const { items } = await loadShelf("products/best-discounts/", favorites).catch(() => ({ items: [] as typeof products }));
    products = items.filter(item => Number(item.discount_percentage) > 0);
  }
  if (!products.length) return null;
  const saved = await favorites(products.map(item => item.id)).catch(() => null);
  return <section aria-labelledby="offers-title" className="bg-walnut-brand rounded-md sm:rounded-lg p-gutter-sm sm:p-gutter-md lg:p-gutter-lg flex flex-col md:flex-row md:items-center gap-gutter-md">
    <div className="flex md:flex-col items-center justify-between md:justify-center gap-gutter-sm md:w-40 shrink-0 text-light-on-primary text-center px-gutter-sm">
      <div className="flex md:flex-col items-center gap-gutter-sm">
        <span className="w-11 h-11 md:w-16 md:h-16 rounded-full border-2 border-light-on-primary/70 flex items-center justify-center"><Icon name="percent" className="text-headline-sm md:text-headline-lg"/></span>
        <div className="flex flex-col items-center">
          <h2 id="offers-title" className="font-headline text-title-lg md:text-headline-md">{campaign?.title || "شگفت‌انگیز"}</h2>
          {campaign && <Countdown endsAt={campaign.endsAt} className="font-title text-title-md"/>}
        </div>
      </div>
      <Link href="/products?on_sale=true&ordering=-discount" className="inline-flex items-center gap-1 rounded bg-light-surface-container-lowest text-walnut-brand px-3 py-1.5 font-label text-label-md hover:bg-sand-cream">مشاهده همه <Icon name="chevron_left" className="text-title-sm"/></Link>
    </div>
    <div className="flex-1 min-w-0">
      <Carousel label="پیشنهادهای شگفت‌انگیز" size="compact" lgCols={4}>
        {products.map(p => <div key={p.id}><ProductCard product={p} remove={saved ? saved.has(p.id) : null}/></div>)}
      </Carousel>
    </div>
  </section>;
}

async function ProductShelf({ title, text, path, href, favorites, optional = false, onlyFavorited = false }: {
  title: string; text?: string; path: string; href: string; favorites: Favorites; optional?: boolean; onlyFavorited?: boolean;
}) {
  let shelf: Awaited<ReturnType<typeof loadShelf>>;
  try {
    shelf = await loadShelf(path, favorites, onlyFavorited);
  } catch {
    if (optional) return null;
    return <section className="flex flex-col gap-gutter-sm sm:gap-gutter-lg"><Heading title={title} text={text}/><p className="empty" role="status">دریافت محصولات این بخش موقتاً امکان‌پذیر نیست.</p></section>;
  }
  if (!shelf.items.length) return optional ? null : <section className="flex flex-col gap-gutter-sm sm:gap-gutter-lg"><Heading title={title} text={text}/><p className="empty">محصولی برای نمایش پیدا نشد.</p></section>;
  return <section className="flex flex-col gap-gutter-sm sm:gap-gutter-lg">
    <Heading title={title} text={text}>
      <Link href={href} className="inline-flex items-center gap-1 text-walnut-brand hover:underline"><span className="font-label text-label-lg">مشاهده همه</span><Icon name="chevron_left" className="text-title-sm"/></Link>
    </Heading>
    <Carousel label={title} size="compact" lgCols={4} bleed>
      {shelf.items.map(p => <div key={p.id}><ProductCard product={p} remove={shelf.saved ? shelf.saved.has(p.id) : null}/></div>)}
    </Carousel>
  </section>;
}

function ShelfFallback({ title }: { title: string }) {
  return <section aria-hidden="true" className="flex flex-col gap-gutter-sm sm:gap-gutter-lg">
    <Heading title={title}/>
    <div className="flex gap-3 sm:gap-4 overflow-hidden">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-80 shrink-0 w-[44%] sm:w-[30%] lg:w-[calc((100%-3rem)/4)] rounded-md border border-warm-taupe bg-light-surface-container-lowest/70 animate-pulse"/>)}</div>
  </section>;
}

async function HomeCategories() {
  try {
    const items = (await suggestedCategories()).slice(0, 6);
    return <CategoryGrid items={items}/>;
  } catch {
    return <p className="empty" role="status">دریافت دسته‌بندی‌ها موقتاً امکان‌پذیر نیست.</p>;
  }
}

const steps = [
  ["۰۱", "ارسال طرح و فرم", "عکس نمونه ژورنالی یا اسکیس دستی دلخواه"],
  ["۰۲", "تعیین چوب و سایز", "انتخاب بین راش، بلوط و گردو با اندازه دقیق"],
  ["۰۳", "پیش‌فاکتور و ساخت", "محاسبه شفاف بها و تحویل ایمن درب منزل"],
];

export function CustomOrderBanner() {
  return <section aria-label="خدمات ساخت سفارشی" className="relative overflow-hidden rounded-3xl lg:rounded-[2.5rem] bg-gradient-to-l from-[#7A5B46] via-[#211a16] to-[#33241a] shadow-2xl">
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 p-5 sm:p-8 lg:p-14 items-center">
      <div className="flex flex-col items-start gap-5 sm:gap-6">
        <span className="inline-flex items-center gap-2 rounded-full bg-[#9a4d1f] px-4 py-2 text-white font-label text-label-md"><Icon name="edit" className="text-title-sm"/>استودیو ساخت سفارشی وودزی هوم</span>
        <h2 className="font-headline text-headline-sm sm:text-headline-md lg:text-headline-lg leading-[1.6] text-white text-balance">
          خدمات ساخت سفارشی وودزی هوم<br/><span className="text-[#ffd9c4]">دقیقاً به اندازه خانه شما</span>
        </h2>
        <p className="font-body text-body-sm sm:text-body-md text-white/60 leading-8 max-w-prose text-pretty">
          اگر ابعاد خاصی مدنظرتان است یا به رنگ چوب هماهنگ با پارکت و کابینت‌های خود نیاز دارید، نجاران و طراحان وودزی هوم ایده شما را به محصولی ماندگار تبدیل می‌کنند.
        </p>
        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 w-full">
          {steps.map(([no, title, desc]) => <li key={no} className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 sm:p-5 flex flex-row sm:flex-col items-start gap-3 sm:gap-2">
            <span className="font-headline text-title-lg sm:text-headline-sm text-[#ffd9c4] leading-none shrink-0">{no}</span>
            <div className="flex flex-col gap-1"><h3 className="font-title text-title-md text-white">{title}</h3><p className="font-body text-body-sm text-white/50 leading-6">{desc}</p></div>
          </li>)}
        </ol>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 w-full pt-1">
          <Link href="/custom-order" className="inline-flex items-center justify-center gap-3 rounded-xl bg-[#9a4d1f] hover:bg-[#b05a25] text-white px-6 py-4 transition-colors duration-state-change">
            <span className="font-label text-label-lg">ثبت رایگان درخواست استعلام قیمت سفارشی</span><Icon name="arrow_back" className="text-title-md"/>
          </Link>
          <a href={"tel:" + supportPhone.tel} className="font-body text-body-sm text-white/55 hover:text-white">مشاوره تلفنی رایگان طراحان: <span dir="ltr" className="tabular-nums">{supportPhone.display}</span></a>
        </div>
      </div>
      <div className="relative order-first lg:order-none h-72 sm:h-96 lg:h-full lg:min-h-[460px] rounded-3xl overflow-hidden">
        <Picture src="/home/workshop.webp" alt="نجار وودزی هوم در حال سمباده‌کاری چوب در کارگاه" sizes="(max-width: 1024px) 100vw, 50vw" className="absolute inset-0"/>
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"/>
        <div className="absolute inset-x-4 bottom-4 sm:inset-x-6 sm:bottom-6 flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md p-4 sm:p-5">
          <Icon name="construction" className="text-headline-md text-[#ffd9c4]"/>
          <div className="flex flex-col gap-0.5"><p className="font-title text-title-sm text-white">کارگاه اختصاصی وودزی هوم</p><p className="font-body text-body-sm text-white/65">پرداخت دستی نهایی با روغن ارگانیک</p></div>
        </div>
      </div>
    </div>
  </section>;
}

const defaultPerks = [["ثبت‌نام رایگان", "سفارش‌ها، آدرس‌ها و علاقه‌مندی‌ها در یک حساب"], ["مشاوره چیدمان", "راهنمایی طراحان برای انتخاب محصول"], ["اولویت ساخت کارگاهی", "پیگیری سریع‌تر سفارش‌های خاص"]];

async function CompanionsClub() {
  const levels = await clubLevels().catch(() => []);
  const perks = levels.length ? levels.slice(0, 3).map(level => [`سطح ${level.name}`, level.perks || (level.min_points ? `از ${number.format(level.min_points)} امتیاز` : "با اولین خرید")]) : defaultPerks;
  return <section id="companions" className="bg-walnut-warm rounded-lg p-5 sm:p-8 lg:p-12 text-light-on-primary grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center scroll-mt-40">
    <div className="lg:col-span-7 flex flex-col gap-gutter-md">
      <span className="inline-flex items-center gap-2 self-start px-3.5 py-1 rounded-full bg-light-surface-container-lowest/15 border border-light-on-primary/30"><Icon name="loyalty" className="text-title-md"/><span className="font-label text-label-md">همراهان وودزی هوم</span></span>
      <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-balance">عضویت در باشگاه همراهان استودیو وودزی</h2>
      <p className="font-body text-body-lg text-light-on-primary/90 max-w-prose">همراهان ما تنها خریدار نیستند؛ معماران، طراحان داخلی و خانواده‌هایی هستند که به اصالت چوب عشق می‌ورزند. با هر خرید امتیاز بگیرید و سطح عضویت خود را بالا ببرید:</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm sm:gap-gutter-md pt-2">
        {perks.map(([title, desc]) => <div key={title} className="bg-light-surface-container-lowest/10 border border-light-on-primary/20 rounded p-gutter-md"><p className="font-title text-title-md">{title}</p><p className="font-body text-body-sm text-light-on-primary/85">{desc}</p></div>)}
      </div>
    </div>
    <div className="lg:col-span-5 bg-light-surface-container-lowest text-light-on-surface rounded-md p-gutter-md sm:p-gutter-lg border border-warm-taupe flex flex-col gap-gutter-md">
      <h3 className="font-title text-title-lg text-walnut-brand">ثبت‌نام سریع در باشگاه همراهان</h3>
      <p className="font-body text-body-sm text-light-on-surface-variant">با شماره موبایل خود حساب بسازید تا سفارش‌ها و علاقه‌مندی‌هایتان همیشه در دسترس باشد.</p>
      <Link href="/register" className={buttonClass("primary", "md", "w-full")}>عضویت در باشگاه همراهان</Link>
      <Link href="/login" className={buttonClass("secondary", "md", "w-full")}>قبلاً عضو شده‌ام؛ ورود</Link>
    </div>
  </section>;
}

async function Journal() {
  const items = await articles(3).catch(() => []);
  if (!items.length) return null;
  return <section id="journal" className="flex flex-col gap-gutter-lg">
    <div className="flex items-center justify-between gap-gutter-md">
      <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">مجله دکوراسیون وودزی</h2>
      <Link href="/journal" className="inline-flex items-center gap-1 text-walnut-brand hover:underline"><span className="font-label text-label-lg">مشاهده همه مقالات</span><Icon name="chevron_left" className="text-title-sm"/></Link>
    </div>
    <ScrollRow lgCols={3} className="[&>*]:w-[78%] xs:[&>*]:w-[62%] sm:[&>*]:w-[45%] md:[&>*]:w-[38%]">
      {items.map(a => <Link key={a.slug} href={"/journal/" + encodeURIComponent(a.slug)} className="h-full bg-light-surface-container-lowest rounded-md border border-warm-taupe overflow-hidden flex flex-col hover:border-walnut-brand transition-colors duration-state-change">
        <div className="relative w-full h-48"><Picture src={a.image} alt={a.image_alt || a.title} sizes="(max-width: 768px) 80vw, 33vw"/></div>
        <div className="p-gutter-md flex flex-col gap-gutter-sm flex-1 justify-between">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-walnut-brand">{a.tag && a.tag + " • "}{number.format(a.read_minutes)} دقیقه مطالعه</span>
            <h3 className="font-title text-title-md text-light-on-surface">{a.title}</h3>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant text-balance">{a.excerpt}</p>
        </div>
      </Link>)}
    </ScrollRow>
  </section>;
}

/** The footer newsletter form redirects here (?store=…#newsletter) for the result and the confirmation code. */
async function NewsletterResult({ query }: { query: Promise<Query> }) {
  const result = first((await query).store);
  if (!result) return null;
  return <section id="newsletter" className="workspace-panel scroll-mt-40"><h2>خبرنامه وودزی هوم</h2><NewsletterForms result={result}/></section>;
}

export default function Home({ searchParams }: { searchParams: Promise<Query> }) {
  const favorites = createFavoriteLookup();
  return <>
    <Hero/>
    <Suspense fallback={null}><HomeStructuredData query={searchParams}/></Suspense>
    <div className="max-w-[1360px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-md sm:py-gutter-lg flex flex-col gap-gutter-xl lg:gap-section">
      <Suspense fallback={null}><NewsletterResult query={searchParams}/></Suspense>
      <Suspense fallback={null}><AmazingOffers favorites={favorites}/></Suspense>
      <section id="categories" className="flex flex-col gap-gutter-lg">
        <Heading title="دسته‌بندی محصولات وودزی هوم">
          <Link href="/categories" className="inline-flex items-center gap-1 text-walnut-brand hover:underline"><span className="font-label text-label-lg">همه دسته‌بندی‌ها</span><Icon name="chevron_left" className="text-title-sm"/></Link>
        </Heading>
        <Suspense fallback={<div className="grid grid-cols-2 lg:grid-cols-12 gap-gutter-sm sm:gap-gutter-md" aria-hidden="true">{Array.from({ length: 3 }, (_, i) => <div key={i} className={`${i ? "col-span-1 lg:col-span-3" : "col-span-2 lg:col-span-6"} h-52 lg:h-72 rounded-md bg-light-surface-container-lowest/70 border border-warm-taupe animate-pulse`}/>)}</div>}>
          <HomeCategories/>
        </Suspense>
      </section>
      <CustomOrderBanner/>
      <Suspense fallback={<ShelfFallback title="پرفروش‌ترین‌های وودزی هوم"/>}>
        <ProductShelf title="پرفروش‌ترین‌های وودزی هوم" text="انتخاب مشتریان خوش‌سلیقه با بالاترین امتیاز رضایت" path="products/best-selling/" href="/products?ordering=-score" favorites={favorites} optional/>
      </Suspense>
      <Suspense fallback={<ShelfFallback title="محصولات محبوب"/>}>
        <ProductShelf title="محصولات محبوب" text="پربازدیدترین و محبوب‌ترین انتخاب‌ها" path="products/popular/" href="/products?ordering=-score" favorites={favorites}/>
      </Suspense>
      <Suspense fallback={<ShelfFallback title="تازه‌های وودزی هوم"/>}>
        <ProductShelf title="تازه‌های وودزی هوم" path="products/?ordering=-newest" href="/products?ordering=-newest" favorites={favorites}/>
      </Suspense>
      <Suspense fallback={null}><CompanionsClub/></Suspense>
      <Suspense fallback={null}>
        <ProductShelf title="بیشترین علاقه‌مندی‌ها" path="products/most-favorited/" href="/products?ordering=-score" favorites={favorites} optional onlyFavorited/>
      </Suspense>
      <Suspense fallback={null}><Journal/></Suspense>
    </div>
  </>;
}
