import Link from "next/link";
import Image from "next/image";
import { CartLink } from "@/features/cart/guest-cart";
import { AccountMenu } from "@/features/auth/customer-auth";
import { HeaderSearch } from "@/features/search/header-search";
import { submitStoreForm } from "@/app/store-actions";
import { categories, demo } from "@/lib/catalog";
import { Icon } from "@/shared/ui/icon";
import { MainNav, MobileMenu } from "./layout/navigation";
import { supportPhone } from "./layout/nav";

function Logo({ size = 80, className = "" }: { size?: number; className?: string }) {
  const logoPath = process.env.WOODZY_LOGO_PATH;
  const src = logoPath?.startsWith("/") && !logoPath.startsWith("//") ? logoPath : "/home/logo.webp";
  return <Image src={src} alt="وودزی هوم" width={size} height={size} className={"rounded object-contain " + className} priority unoptimized={src.endsWith(".svg")}/>;
}

export function PromoBar() {
  return <div className="bg-walnut-brand text-light-on-primary">
    <div className="max-w-[1360px] mx-auto px-gutter-md sm:px-gutter-lg py-2 flex items-center justify-between gap-gutter-md">
      <p className="font-body text-body-sm truncate">{demo ? "پیش‌نمایش فروشگاه · کاتالوگ نمایشی" : "امکان خرید اقساطی از طریق ترب‌پی، اسنپ‌پی و دیجی‌پی"}</p>
      <a href={"tel:" + supportPhone.tel} className="hidden md:inline-flex items-center gap-gutter-xs hover:opacity-90 transition-opacity duration-state-change">
        <span className="font-label text-label-md tabular-nums" dir="ltr">{supportPhone.display}</span>
        <Icon name="call" className="text-title-md"/>
      </a>
    </div>
  </div>;
}

async function menuCategories() {
  try {
    return (await categories()).filter(c => c.parent === null).slice(0, 10).map(({ slug, name }) => ({ slug, name }));
  } catch {
    return [];
  }
}

export async function Header() {
  return <header className="bg-[#E6E5E1] border-b border-light-outline-variant sticky top-0 z-40">
    <div className="max-w-[1360px] mx-auto px-gutter-md sm:px-gutter-lg">
      <div className="py-2.5 lg:py-3 flex flex-wrap items-center justify-between gap-x-gutter-sm sm:gap-x-gutter-md lg:gap-x-gutter-lg gap-y-2">
        <MobileMenu categories={await menuCategories()}/>
        <Link href="/" aria-label="وودزی هوم، صفحه نخست" className="flex items-center gap-gutter-sm shrink-0">
          <Logo size={80} className="w-14 h-14 lg:w-20 lg:h-20"/>
        </Link>
        <HeaderSearch/>
        <div className="flex items-center gap-gutter-sm sm:gap-gutter-md shrink-0 ms-auto sm:ms-0">
          <AccountMenu/>
          <Link href="/favorites" aria-label="علاقه‌مندی‌ها" className="hidden sm:inline-flex items-center justify-center w-11 h-11 rounded bg-[#DBD6CF] hover:bg-[#dbd6cf8a] transition-colors duration-state-change">
            <Icon name="favorite" className="text-title-lg text-light-on-surface"/>
          </Link>
          <CartLink/>
        </div>
      </div>
      <div className="hidden lg:flex py-2.5 items-center justify-between gap-gutter-md border-t border-warm-taupe/40">
        <MainNav/>
        <span className="hidden xl:inline-flex items-center gap-1.5 text-light-on-surface-variant shrink-0">
          <Icon name="location_on" className="text-title-md text-walnut-brand"/>
          <span className="font-body text-body-sm">شوروم: نیاوران، باهنر</span>
        </span>
      </div>
    </div>
  </header>;
}

export const trustPillars = [
  { icon: "local_shipping", title: "ارسال ضدضربه سراسری", desc: "بسته‌بندی چندلایه" },
  { icon: "credit_score", title: "امکان خرید اقساطی", desc: "ترب‌پی، اسنپ‌پی، دیجی‌پی" },
  { icon: "workspace_premium", title: "ضمانت کیفیت", desc: "کیفیت چوب و اتصالات" },
  { icon: "straighten", title: "ساخت ابعاد دلخواه", desc: "سفارش اختصاصی" },
  { icon: "published_with_changes", title: "ضمانت سلامت کالا", desc: "تضمین سلامت فیزیکی" },
];

type FooterLink = [label: string, href: string];
const siteLinks: FooterLink[] = [["فروشگاه و محصولات", "/products"], ["دسته‌بندی‌ها", "/categories"], ["سفارش ساخت اختصاصی", "/custom-order"], ["سبد خرید و تسویه‌حساب", "/checkout/cart"], ["حساب کاربری", "/account/dashboard"]];
const guideLinks: FooterLink[] = [["نحوه ثبت سفارش", "/info/how-to-order"], ["شرایط خرید اقساطی", "/info/installments"], ["شیوه‌های ارسال و بسته‌بندی", "/info/shipping"], ["نگهداری از چوب طبیعی", "/info/wood-care"]];
const serviceLinks: FooterLink[] = [["پرسش‌های متداول", "/info/faq"], ["حریم خصوصی کاربران", "/info/privacy"], ["همکاری با معماران", "/info/architects"], ["تماس با ما", "/about#contact"]];

function LinkColumn({ title, links }: { title: string; links: FooterLink[] }) {
  return <div className="lg:col-span-2 flex flex-col gap-gutter-sm">
    <h3 className="font-title text-title-sm text-light-on-surface">{title}</h3>
    {links.map(([label, href]) => <Link key={href} href={href} prefetch={false} className="font-body text-body-sm text-light-on-surface-variant hover:text-walnut-brand">{label}</Link>)}
  </div>;
}

function NewsletterForm() {
  if (demo) return <p className="font-body text-body-sm text-light-on-surface-variant">خبرنامه پس از اتصال به سرویس فروشگاه فعال می‌شود.</p>;
  return <form action={submitStoreForm.bind(null, "newsletter")} className="flex items-center gap-gutter-xs">
    <input type="hidden" name="action" value="subscribe"/>
    <input type="email" name="email" required dir="ltr" aria-label="ایمیل برای خبرنامه" placeholder="ایمیل شما..."
      className="flex-1 min-w-0 rounded border border-warm-taupe bg-light-surface-container-low px-3 py-2 font-body text-body-sm text-light-on-surface text-right placeholder:text-right focus:border-walnut-brand focus:ring-0"/>
    <button className="px-4 py-2 rounded bg-walnut-brand text-light-on-primary font-label text-label-md hover:bg-walnut-warm transition-colors duration-state-change">ثبت</button>
  </form>;
}

export function Footer() {
  return <footer id="footer" className="bg-light-surface-container-lowest border-t border-warm-taupe mt-section">
    <div className="max-w-[1360px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg sm:py-gutter-xl flex flex-col gap-gutter-lg sm:gap-gutter-xl">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md pb-gutter-lg border-b border-sand-muted">
        <div className="flex items-center gap-gutter-sm">
          <Logo size={56} className="w-12 h-12"/>
          <div>
            <p className="font-title text-title-md sm:text-title-lg text-walnut-brand">وودزی هوم | استودیو تخصصی مبلمان چوب</p>
            <a href={"tel:" + supportPhone.tel} className="font-body text-body-sm text-light-on-surface-variant tabular-nums hover:text-walnut-brand">
              تلفن پشتیبانی و مشاوره: <span dir="ltr">{supportPhone.display}</span>
            </a>
          </div>
        </div>
        <a href="#top" className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded border border-warm-taupe text-light-on-surface hover:bg-sand-cream transition-colors duration-state-change">
          <span className="font-label text-label-md">بازگشت به بالا</span><Icon name="keyboard_arrow_up" className="text-title-md"/>
        </a>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-gutter-md py-gutter-md bg-sand-cream/60 rounded-md px-gutter-md sm:px-gutter-lg border border-sand-muted">
        {trustPillars.map(p => <div key={p.title} className="flex items-center gap-gutter-sm last:col-span-2 lg:last:col-span-1">
          <Icon name={p.icon} className="text-headline-md text-walnut-brand"/>
          <div>
            <p className="font-title text-title-sm text-light-on-surface">{p.title}</p>
            <p className="font-body text-body-sm text-light-on-surface-variant">{p.desc}</p>
          </div>
        </div>)}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-12 gap-x-gutter-md gap-y-gutter-lg lg:gap-gutter-xl">
        <div className="col-span-2 sm:col-span-3 lg:col-span-3 flex flex-col gap-gutter-sm">
          <h3 className="font-title text-title-md text-walnut-brand">درباره وودزی هوم</h3>
          <p className="font-body text-body-sm text-light-on-surface-variant text-balance">
            ما در وودزی هوم باور داریم که خانه، شایسته بهترین‌هاست. با تکیه بر طراحی اصولی، متریال باکیفیت و دقت در جزئیات، محصولاتی خلق می‌کنیم که ترکیبی از زیبایی، کارایی و دوام هستند؛ تا با اطمینان، بخشی از خانه شما باشند.
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant pt-1">شوروم مرکزی: نیاوران، باهنر</p>
        </div>
        <LinkColumn title="بخش‌های سایت" links={siteLinks}/>
        <LinkColumn title="راهنمای خرید" links={guideLinks}/>
        <LinkColumn title="خدمات مشتریان" links={serviceLinks}/>
        <div id="newsletter-signup" className="col-span-2 sm:col-span-3 lg:col-span-3 flex flex-col gap-gutter-md">
          <h3 className="font-title text-title-sm text-light-on-surface">همراه ما باشید و از تخفیف‌ها باخبر شوید</h3>
          <NewsletterForm/>
          <a referrerPolicy="origin" target="_blank" rel="noopener noreferrer" className="self-start"
            href="https://trustseal.enamad.ir/?id=8953813&Code=dy9C0iv9hpteOkV5ClzIvfXaF7S1MACI">
            <img referrerPolicy="origin" src="https://trustseal.enamad.ir/logo.aspx?id=8953813&Code=dy9C0iv9hpteOkV5ClzIvfXaF7S1MACI"
              alt="نماد اعتماد الکترونیکی وودزی هوم" loading="lazy" decoding="async" width="88" height="88" className="rounded border border-warm-taupe bg-light-surface-container-lowest"/>
          </a>
        </div>
      </div>

      <div className="pt-gutter-md border-t border-sand-muted flex flex-wrap items-center justify-between gap-gutter-md">
        <p className="font-body text-body-sm text-light-on-surface-variant">تمامی حقوق مادی و معنوی این وب‌سایت متعلق به فروشگاه و کارگاه وودزی هوم (Woodzy Home) است.</p>
        <b dir="ltr" className="font-label text-label-md tracking-widest text-walnut-brand">WOODZY HOME</b>
      </div>
    </div>
  </footer>;
}

/** Small feature strip (shipping, warranty, installments) used under the hero and on directory pages. */
export function Advantages() {
  return <div className="grid grid-cols-3 gap-gutter-sm sm:gap-gutter-md bg-light-surface-container-lowest/95 border border-warm-taupe rounded-md p-gutter-sm sm:p-gutter-md">
    {[["local_shipping", "ارسال ضدضربه", "بسته‌بندی چندلایه"], ["verified", "ضمانت کیفیت", "کیفیت چوب و اتصالات"], ["payments", "امکان پرداخت اقساطی", "ترب‌پی، اسنپ‌پی، دیجی‌پی"]].map(([icon, title, desc]) =>
      <div key={title} className="flex flex-col sm:flex-row items-center text-center sm:text-start gap-1 sm:gap-gutter-sm">
        <span className="w-10 h-10 rounded text-walnut-brand flex items-center justify-center shrink-0"><Icon name={icon} className="text-title-lg"/></span>
        <div><p className="font-title text-label-md sm:text-title-sm text-light-on-surface">{title}</p><p className="hidden sm:block font-body text-body-sm text-light-on-surface-variant">{desc}</p></div>
      </div>)}
  </div>;
}

export { Crumbs, LinkButton, Picture, Heading, PageShell, Card, EmptyState, ScrollRow, Icon, buttonClass } from "@/shared/ui/storefront";
export { ProductCard, ProductGrid } from "@/features/products/cards";
export { CategoryGrid } from "@/features/categories/grid";
export { FavoriteButton } from "@/features/favorites/button";
