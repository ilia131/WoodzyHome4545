import Link from "next/link";
import { EmptyState, PageShell, Picture } from "@/components/storefront";
import { articles } from "@/lib/catalog";

export const metadata = { title: "مجله دکوراسیون | وودزی هوم", description: "راهنمای خرید، شناخت چوب و ایده‌های چیدمان خانه." };
const number = new Intl.NumberFormat("fa-IR");

export default async function JournalPage() {
  const items = await articles(30).catch(() => null);
  return <PageShell crumbs={[["مجله"]]} title="مجله دکوراسیون وودزی" subtitle="راهنمای خرید، شناخت چوب و ایده‌های چیدمان">
    {!items ? <p className="empty" role="status">دریافت مقاله‌ها موقتاً امکان‌پذیر نیست.</p>
      : !items.length ? <EmptyState icon="article" title="هنوز مقاله‌ای منتشر نشده است" desc="به‌زودی راهنماهای خرید و ایده‌های چیدمان اینجا منتشر می‌شوند."/>
      : <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
        {items.map(a => <Link key={a.slug} href={"/journal/" + encodeURIComponent(a.slug)} className="h-full bg-light-surface-container-lowest rounded-md border border-warm-taupe overflow-hidden flex flex-col hover:border-walnut-brand transition-colors duration-state-change">
          <div className="relative w-full h-48"><Picture src={a.image} alt={a.image_alt || a.title} sizes="(max-width: 768px) 100vw, 33vw"/></div>
          <div className="p-gutter-md flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm text-walnut-brand">{a.tag && a.tag + " • "}{number.format(a.read_minutes)} دقیقه مطالعه</span>
            <h2 className="font-title text-title-md">{a.title}</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">{a.excerpt}</p>
          </div>
        </Link>)}
      </div>}
  </PageShell>;
}
