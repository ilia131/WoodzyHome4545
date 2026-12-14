import { pageMetadata } from "@/lib/seo";
import { ContactForm } from "@/components/store-forms";
import { first } from "@/lib/catalog";
import type { Query } from "@/lib/types";
import { Card, LinkButton, PageShell, Picture } from "@/components/storefront";
import { Icon } from "@/shared/ui/icon";
import { supportPhone } from "@/components/layout/nav";

const values = [["eco", "متریال طبیعی", "چوب و پوشش‌هایی که با گذر زمان زیباتر می‌شوند."], ["handyman", "توجه به ساخت", "اتصالات دقیق و پرداخت دستی در کارگاه."], ["armchair", "راحتی و کاربرد", "طراحی برای زندگی روزمره، نه فقط ویترین."], ["verified_user", "همراهی در انتخاب", "مشاوره پیش از خرید و پشتیبانی پس از آن."]] as const;
const questions = [
  ["چطور مشخصات یک محصول را بررسی کنم؟", "در صفحهٔ محصول، بخش مشخصات را باز کنید. گالری، قیمت و وضعیت موجودی همان‌جا دیده می‌شوند."],
  ["کالاهای موجود را چگونه پیدا کنم؟", "در صفحهٔ محصولات، گزینهٔ «فقط کالاهای موجود» را در بخش فیلترها انتخاب کنید."],
  ["چطور محصولات مورد علاقه‌ام را ذخیره کنم؟", "نماد قلب را روی کارت یا صفحهٔ محصول انتخاب کنید. فهرست ذخیره‌شده از سربرگ قابل دسترسی است."],
];
export const generateMetadata = pageMetadata("about");

export default async function AboutPage({ searchParams }: { searchParams: Promise<Query> }) {
  const result = first((await searchParams).store);
  return <PageShell crumbs={[["درباره ما و تماس"]]} title="داستان وودزی هوم" subtitle="مبلمان و دکور برای خانه‌ای که با زندگی شما شکل می‌گیرد.">
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-center bg-light-surface-container-lowest border border-warm-taupe rounded-md overflow-hidden">
      <div className="relative h-64 lg:h-full lg:min-h-96"><Picture src="/home/living-room.webp" alt="نشیمن با مبلمان چوبی وودزی هوم" className="absolute inset-0" sizes="(max-width: 1024px) 100vw, 50vw"/></div>
      <div className="flex flex-col items-start gap-gutter-md p-gutter-md sm:p-gutter-xl">
        <h2 className="font-headline text-headline-sm sm:text-headline-md">چوب، بافت و خانه</h2>
        <p className="font-body text-body-lg text-light-on-surface-variant">ما در وودزی هوم باور داریم که خانه، شایسته بهترین‌هاست. با تکیه بر طراحی اصولی، متریال باکیفیت و دقت در جزئیات، محصولاتی خلق می‌کنیم که ترکیبی از زیبایی، کارایی و دوام هستند.</p>
        <LinkButton href="/categories" secondary>مرور مجموعه‌ها</LinkButton>
      </div>
    </section>
    <section className="flex flex-col gap-gutter-md">
      <h2 className="font-headline text-headline-sm sm:text-headline-md">ارزش‌های وودزی هوم</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm sm:gap-gutter-md">
        {values.map(([icon, title, desc]) => <div key={title} className="bg-light-surface-container-lowest border border-warm-taupe rounded-md p-gutter-md flex flex-col gap-gutter-sm">
          <span className="w-11 h-11 rounded bg-sand-cream text-walnut-brand flex items-center justify-center"><Icon name={icon} className="text-title-lg"/></span>
          <h3 className="font-title text-title-md">{title}</h3><p className="font-body text-body-sm text-light-on-surface-variant">{desc}</p>
        </div>)}
      </div>
    </section>
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      <Card id="contact" title="تماس و شوروم" className="lg:col-span-7 scroll-mt-40">
        <ul className="flex flex-col gap-gutter-sm font-body text-body-md">
          <li className="inline-flex items-center gap-gutter-sm"><Icon name="location_on" className="text-title-lg text-walnut-brand"/>شوروم مرکزی: نیاوران، باهنر</li>
          <li className="inline-flex items-center gap-gutter-sm"><Icon name="call" className="text-title-lg text-walnut-brand"/><a href={"tel:" + supportPhone.tel} dir="ltr" className="tabular-nums hover:text-walnut-brand">{supportPhone.display}</a></li>
        </ul>
        <ContactForm result={result}/>
      </Card>
      <Card id="faq" title="پرسش‌های متداول" className="lg:col-span-5 scroll-mt-40">
        <div className="flex flex-col divide-y divide-sand-muted">
          {questions.map(([q, a]) => <details key={q} className="group py-gutter-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-gutter-sm font-title text-title-sm">{q}<Icon name="expand_more" className="text-title-md transition-transform group-open:rotate-180"/></summary>
            <p className="pt-gutter-sm font-body text-body-md text-light-on-surface-variant">{a}</p>
          </details>)}
        </div>
      </Card>
    </div>
  </PageShell>;
}
