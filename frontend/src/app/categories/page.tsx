import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { CategoryDirectory } from "@/features/categories/directory";
import { Advantages, PageShell, Picture, buttonClass } from "@/components/storefront";
import { categories } from "@/lib/catalog";
import { Icon } from "@/shared/ui/icon";
export const dynamic = "force-dynamic";
export const generateMetadata = pageMetadata("categories");

export default async function CategoriesPage() {
  return <PageShell crumbs={[["دسته‌بندی‌ها"]]} title="دسته‌بندی محصولات وودزی هوم" subtitle="از مبلمان نشیمن تا جزئیات دکور، بر اساس نیازتان انتخاب کنید.">
    <CategoryDirectory items={await categories()}/>
    <Advantages/>
    <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-center bg-light-surface-container-lowest border border-warm-taupe rounded-md overflow-hidden">
      <div className="flex flex-col items-start gap-gutter-md p-gutter-md sm:p-gutter-xl">
        <span className="inline-flex items-center gap-2 rounded-full bg-sand-cream px-3 py-1 font-label text-label-md text-walnut-brand"><Icon name="straighten" className="text-title-sm"/>سفارش اختصاصی</span>
        <h2 className="font-headline text-headline-sm sm:text-headline-md">مدل دلخواهتان را پیدا نکردید؟</h2>
        <p className="font-body text-body-md text-light-on-surface-variant">ابعاد، جنس چوب و رنگ را مشخص کنید تا کارشناسان وودزی هوم امکان ساخت متناسب با فضای خانه‌تان را بررسی کنند.</p>
        <Link href="/custom-order" className={buttonClass()}>درخواست ساخت اختصاصی <Icon name="arrow_back" className="text-title-md"/></Link>
      </div>
      <div className="relative h-56 md:h-full md:min-h-72"><Picture src="/home/workshop.webp" alt="کارگاه ساخت مبلمان چوبی" className="absolute inset-0"/></div>
    </section>
  </PageShell>;
}
