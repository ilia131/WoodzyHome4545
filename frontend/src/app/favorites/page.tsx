import Link from "next/link";
import { RouteGate } from "@/features/auth/customer-auth";
import { EmptyState, LinkButton, PageShell, ProductCard, ProductGrid } from "@/components/storefront";
import { collection, demo, favoriteProducts, first, number, recommendationsFromFavorites } from "@/lib/catalog";
import type { Query } from "@/lib/types";
export const metadata = { title: "علاقه‌مندی‌ها", robots: { index: false } };
export default async function FavoritesPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const page = Math.max(1, parseInt(first(query.page), 10) || 1);
  const { items, authenticated } = await favoriteProducts(page);
  const fromFavorites = authenticated && items.count ? await recommendationsFromFavorites() : [];
  const suggested = fromFavorites.length ? fromFavorites : await collection("products/recommended/");
  const content = <PageShell crumbs={[["حساب کاربری", "/account/dashboard"], ["علاقه‌مندی‌ها"]]} title="علاقه‌مندی‌های من"
    subtitle={authenticated ? number.format(items.count) + " محصول ذخیره‌شده" : "محصولاتی را که برای چیدمان خانه در نظر دارید اینجا مرور کنید."}
    actions={<LinkButton href="/products" secondary size="sm">مرور محصولات</LinkButton>}>
    {authenticated && <section>
      {items.results.length ? <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-gutter-sm sm:gap-gutter-md items-stretch">{items.results.map(p => <ProductCard key={p.id} product={p} remove/>)}</div>
        : <EmptyState icon="favorite" title="هنوز محصولی به علاقه‌مندی‌ها اضافه نشده است" desc="روی نماد قلب در کارت یا صفحه محصول بزنید تا اینجا ذخیره شود." action={<LinkButton href="/products">مشاهده فروشگاه</LinkButton>}/>}
      {(items.next || items.previous) && <nav className="pagination" aria-label="صفحه‌بندی">{items.previous && <Link href={"?page=" + (page - 1)}>صفحه قبل</Link>}<span aria-current="page">{number.format(page)}</span>{items.next && <Link href={"?page=" + (page + 1)}>صفحه بعد</Link>}</nav>}
    </section>}
    {suggested.length > 0 && <section className="flex flex-col gap-gutter-md"><h2 className="font-headline text-headline-sm sm:text-headline-md">محصولات پیشنهادی</h2>
      <ProductGrid items={suggested}/></section>}
  </PageShell>;
  return demo ? content : <RouteGate>{content}</RouteGate>;
}
