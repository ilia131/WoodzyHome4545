import { saveFavorite } from "@/app/actions";
import { favoriteIds } from "@/lib/catalog";
import { Icon } from "@/shared/ui/icon";

export async function FavoriteButton({ id, remove, className = "", withLabel = false }: { id: number; remove?: boolean; className?: string; withLabel?: boolean }) {
  const saved = remove ?? (await favoriteIds([id])).has(id);
  const label = saved ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها";
  return <form action={saveFavorite} className={className}>
    <input name="product" type="hidden" value={id}/><input name="remove" type="hidden" value={String(saved)}/>
    <button aria-pressed={saved} aria-label={label}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-light-surface-container-lowest/95 hover:bg-sand-cream transition-colors duration-state-change ${withLabel ? "h-11 px-4 border border-warm-taupe font-label text-label-md" : "w-8 h-8 sm:w-9 sm:h-9"}`}>
      <Icon name="favorite" filled={saved} className={`text-title-md ${saved ? "text-discount-badge" : "text-light-on-surface-variant"}`}/>
      {withLabel && <span aria-hidden="true">{saved ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}</span>}
    </button>
  </form>;
}
