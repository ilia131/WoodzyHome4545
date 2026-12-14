import { submitCustomOrder } from "@/app/store-actions";
import { StoreFeedback } from "@/components/store-forms";
import { Card, PageShell, Picture, buttonClass } from "@/components/storefront";
import { supportPhone } from "@/components/layout/nav";
import { demo, first } from "@/lib/catalog";
import type { Query } from "@/lib/types";
import { Icon } from "@/shared/ui/icon";

export const metadata = { title: "سفارش ساخت اختصاصی | وودزی هوم", description: "ثبت درخواست ساخت مبلمان چوبی با ابعاد، جنس چوب و رنگ دلخواه." };

const types = ["میز جلو مبلی / عسلی", "میز ناهارخوری", "میز تلویزیون", "کنسول / آینه", "کتابخانه و شلف", "سایر (توضیح می‌دهم)"];
const woods = ["راش", "بلوط", "گردو", "پیشنهاد کارشناس"];
const finishes = ["طبیعی (روغن مات)", "عسلی", "گردویی تیره", "سفیدشویی"];
const steps = [
  ["edit", "ثبت درخواست", "ابعاد، جنس و توضیحات را ثبت کنید."],
  ["call", "بررسی کارشناس", "کارشناس برای نهایی‌کردن جزئیات تماس می‌گیرد."],
  ["straighten", "طرح و پیش‌فاکتور", "پیش از ساخت، طرح و هزینه برای تأیید ارسال می‌شود."],
  ["payments", "تأیید و پیش‌پرداخت", "با تأیید طرح، ساخت آغاز می‌شود."],
  ["handyman", "ساخت در کارگاه", "ساخت دست‌ساز با چوب خشک‌شده."],
  ["local_shipping", "ارسال", "بسته‌بندی ضدضربه و ارسال به آدرس شما."],
] as const;

const control = "w-full rounded border border-warm-taupe bg-light-surface-container-low px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-walnut-brand focus:ring-0";
const labelCls = "flex flex-col gap-1.5 font-label text-label-md text-light-on-surface";

function Select({ name, label, options }: { name: string; label: string; options: string[] }) {
  return <label className={labelCls}>{label}<select name={name} className={control} defaultValue={options[0]}>{options.map(o => <option key={o}>{o}</option>)}</select></label>;
}
function Dimension({ name, label, value }: { name: string; label: string; value: number }) {
  return <label className={labelCls}>{label}<input name={name} type="number" min={20} max={400} step={1} defaultValue={value} required inputMode="numeric" dir="ltr" className={control + " text-right"}/></label>;
}

export default async function CustomOrderPage({ searchParams }: { searchParams: Promise<Query> }) {
  const result = first((await searchParams).store);
  return <PageShell crumbs={[["سفارش ساخت اختصاصی"]]} title="سفارش ساخت اختصاصی" subtitle="ابعاد، جنس چوب و رنگ دلخواهتان را ثبت کنید؛ کارشناسان ما برای پیش‌فاکتور تماس می‌گیرند.">
    <section className="relative overflow-hidden rounded-lg bg-gradient-to-l from-[#7A5B46] via-[#211a16] to-[#33241a] grid grid-cols-1 md:grid-cols-2 items-stretch">
      <div className="flex flex-col gap-gutter-md p-gutter-md sm:p-gutter-xl text-white">
        <span className="inline-flex items-center gap-2 self-start rounded-full bg-[#9a4d1f] px-4 py-2 font-label text-label-md"><Icon name="edit" className="text-title-sm"/>استودیو ساخت سفارشی</span>
        <h2 className="font-headline text-headline-sm sm:text-headline-md leading-[1.6]">دقیقاً به اندازه خانه شما</h2>
        <p className="font-body text-body-md text-white/65">اگر ابعاد خاصی مدنظرتان است یا به رنگ چوب هماهنگ با پارکت و کابینت‌ها نیاز دارید، ایده‌تان را با ما در میان بگذارید.</p>
        <a href={"tel:" + supportPhone.tel} className="inline-flex items-center gap-2 self-start font-body text-body-sm text-white/70 hover:text-white"><Icon name="call" className="text-title-md"/>مشاوره تلفنی رایگان: <span dir="ltr" className="tabular-nums">{supportPhone.display}</span></a>
      </div>
      <div className="relative min-h-56"><Picture src="/home/workshop.webp" alt="کارگاه ساخت وودزی هوم" className="absolute inset-0" sizes="(max-width: 768px) 100vw, 50vw"/></div>
    </section>

    <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-gutter-sm sm:gap-gutter-md">
      {steps.map(([icon, title, desc], index) => <li key={title} className="bg-light-surface-container-lowest border border-warm-taupe rounded-md p-gutter-md flex flex-col gap-1.5">
        <span className="flex items-center gap-2 text-walnut-brand"><Icon name={icon} className="text-title-lg"/><span className="font-label text-label-sm tabular-nums">{new Intl.NumberFormat("fa-IR").format(index + 1)}</span></span>
        <h3 className="font-title text-title-sm">{title}</h3><p className="font-body text-body-sm text-light-on-surface-variant">{desc}</p>
      </li>)}
    </ol>

    <Card id="request" title="فرم درخواست" className="scroll-mt-40">
      <StoreFeedback result={result}/>
      {demo ? <p className="empty">ثبت درخواست پس از اتصال فروشگاه به سرور فعال می‌شود.</p> :
      <form action={submitCustomOrder} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
        <Select name="product_type" label="نوع محصول" options={types}/>
        <Select name="wood" label="جنس چوب" options={woods}/>
        <Select name="finish" label="رنگ و پوشش" options={finishes}/>
        <Dimension name="width_cm" label="عرض (سانتی‌متر)" value={120}/>
        <Dimension name="depth_cm" label="عمق (سانتی‌متر)" value={60}/>
        <Dimension name="height_cm" label="ارتفاع (سانتی‌متر)" value={45}/>
        <label className={labelCls}>تعداد<input name="quantity" type="number" min={1} max={20} defaultValue={1} required dir="ltr" className={control + " text-right"}/></label>
        <label className={labelCls}>نام و نام خانوادگی *<input name="name" required minLength={2} maxLength={120} autoComplete="name" className={control}/></label>
        <label className={labelCls}>شماره موبایل *<input name="phone" type="tel" required pattern="0?9[0-9]{9}" autoComplete="tel" dir="ltr" placeholder="09123456789" className={control + " text-right"}/></label>
        <label className={labelCls}>ایمیل (اختیاری)<input name="email" type="email" autoComplete="email" dir="ltr" className={control + " text-right"}/></label>
        <label className={labelCls}>شهر<input name="city" maxLength={60} defaultValue="تهران" className={control}/></label>
        <label className={labelCls + " sm:col-span-2 lg:col-span-3"}>تصویر نمونه یا اسکیس (تا ۳ تصویر، هرکدام حداکثر ۵ مگابایت)
          <input name="images" type="file" multiple accept="image/jpeg,image/png,image/webp" className="font-body text-body-sm file:me-3 file:rounded file:border-0 file:bg-sand-cream file:px-3 file:py-2 file:font-label file:text-walnut-brand"/></label>
        <label className={labelCls + " sm:col-span-2 lg:col-span-3"}>توضیحات طرح *<textarea name="description" required minLength={10} maxLength={2000} rows={4} placeholder="کاربرد، فضای نصب، نمونه طرح مدنظر و هر نکته دیگر…" className={control + " min-h-28"}/></label>
        <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-gutter-sm">
          <p className="font-body text-body-sm text-light-on-surface-variant">هزینهٔ نهایی پس از بررسی کارشناس اعلام می‌شود. وضعیت درخواست در حساب کاربری شما (بخش سفارش‌های اختصاصی) نمایش داده می‌شود.</p>
          <button className={buttonClass()}><Icon name="check" className="text-title-md"/>ثبت درخواست</button>
        </div>
      </form>}
    </Card>
  </PageShell>;
}
