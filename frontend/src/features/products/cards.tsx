import Link from "next/link";
import { Picture } from "@/shared/ui/storefront";
import { Icon } from "@/shared/ui/icon";
import { FavoriteButton } from "@/features/favorites/button";
import { QuickAdd } from "@/features/cart/guest-cart";
import { favoriteIds, number, priceInToman, toman } from "@/lib/catalog";
import type { Product } from "@/lib/types";

/** Design product card: compact on phones (2-up grid / scroll rows), roomy from `sm`. */
export function ProductCard({ product, remove = false }: { product: Product; remove?: boolean | null }) {
  const href = "/products/" + encodeURIComponent(product.slug);
  const discount = Number(product.discount_percentage);
  return <article className="h-full bg-light-surface-container-lowest rounded-md border border-warm-taupe p-gutter-sm sm:p-gutter-md flex flex-col justify-between gap-gutter-sm sm:gap-gutter-md hover:border-walnut-brand transition-colors duration-state-change min-w-0">
    <div className="flex flex-col gap-gutter-xs sm:gap-gutter-sm">
      <div className="relative">
        <Link prefetch={false} href={href} aria-label={product.title} className="relative block w-full h-32 xs:h-40 sm:h-48 rounded-sm overflow-hidden bg-sand-cream">
          <Picture src={product.main_image} alt={product.title} sizes="(max-width: 675px) 50vw, (max-width: 1024px) 33vw, 25vw"/>
          {discount > 0 && <span className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 px-1.5 sm:px-2 py-0.5 rounded-sm font-label text-label-sm bg-discount-badge text-on-discount-badge tabular-nums">{number.format(discount)}٪ تخفیف</span>}
          {discount <= 0 && !product.in_stock && <span className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 px-1.5 sm:px-2 py-0.5 rounded-sm font-label text-label-sm bg-light-surface-container-lowest/95 text-light-on-surface-variant">ناموجود</span>}
        </Link>
        {remove !== null && <FavoriteButton id={product.id} remove={remove} className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2"/>}
      </div>
      <div className="flex items-center justify-between gap-1 min-h-4">
        <span className={`font-label text-label-sm truncate ${product.stock_remaining ? "text-warning" : "text-light-on-surface-variant"}`}>
          {!product.in_stock ? "ناموجود" : product.stock_remaining ? `تنها ${number.format(product.stock_remaining)} عدد باقی مانده` : product.material || "موجود در انبار"}
        </span>
        {product.average_rating != null && product.review_count > 0 && <span className="inline-flex items-center gap-0.5 text-warning shrink-0">
          <Icon name="star" filled className="text-title-sm"/>
          <span className="font-label text-label-sm text-light-on-surface tabular-nums">{number.format(Number(product.average_rating.toFixed(1)))}</span>
        </span>}
      </div>
      <h3 className="font-title text-title-sm sm:text-title-md text-light-on-surface line-clamp-2 min-h-[2.75rem] sm:min-h-[3rem]">
        <Link prefetch={false} href={href} className="hover:text-walnut-brand">{product.title}</Link>
      </h3>
    </div>
    <div className="flex flex-col gap-gutter-sm pt-2 border-t border-sand-muted">
      <div className="flex flex-col gap-0.5">
        <span className="hidden sm:block font-body text-body-sm text-light-on-surface-variant truncate">{product.short_description}</span>
        <div className="flex flex-col">
          <span className="font-title text-title-sm sm:text-title-md text-walnut-brand tabular-nums">{toman(product.effective_price)}</span>
          {product.discount_price && <s className="font-body text-body-sm text-light-on-surface-variant tabular-nums">{toman(product.price)}</s>}
        </div>
      </div>
      <QuickAdd inStock={product.in_stock} line={{ id: product.id, slug: product.slug, title: product.title, unitPriceToman: priceInToman(product.effective_price), image: product.main_image ?? undefined }}/>
    </div>
  </article>;
}

export async function ProductGrid({ items, saved, className = "grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-gutter-sm sm:gap-gutter-md items-stretch" }: {
  items: Product[]; saved?: ReadonlySet<number> | null; className?: string;
}) {
  const favorites = saved === undefined ? await favoriteIds(items.map(p => p.id)) : saved;
  return items.length ? <div className={className}>{items.map(p => <ProductCard key={p.id} product={p} remove={favorites ? favorites.has(p.id) : null}/>)}</div>
    : <div className="empty">محصولی برای نمایش پیدا نشد.</div>;
}
