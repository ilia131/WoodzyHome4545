"use client";

import { Picture } from "@/shared/ui/storefront";
import { Icon } from "@/shared/ui/icon";
import { useState } from "react";
import type { GalleryImage } from "@/lib/types";

export function Gallery({ images, title }: { images: GalleryImage[]; title: string }) {
  const [active, setActive] = useState(0);
  const image = images[active];
  return <div className="flex flex-col gap-gutter-sm min-w-0">
    <div className="relative aspect-[4/3] md:aspect-[16/10] lg:aspect-[4/3] rounded-md overflow-hidden border border-warm-taupe bg-sand-cream">
      {image ? <Picture src={image.image} alt={image.alt_text || title} sizes="(max-width: 1024px) 100vw, 50vw" priority/>
        : <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-light-on-surface-variant font-body text-body-md"><Icon name="eco" className="text-headline-lg text-walnut-brand/60"/>تصویری ثبت نشده است.</div>}
    </div>
    {images.length > 1 && <div className="grid grid-cols-4 gap-gutter-xs sm:gap-gutter-sm">
      {images.map(({ id, image: src, alt_text }, index) => <button type="button" key={id} aria-pressed={index === active} aria-label={"نمایش تصویر " + (index + 1)} onClick={() => setActive(index)}
        className={`relative aspect-square rounded overflow-hidden border-2 ${index === active ? "border-walnut-brand" : "border-transparent hover:border-warm-taupe"}`}>
        <Picture src={src} alt={alt_text || ""} sizes="120px"/>
      </button>)}
    </div>}
  </div>;
}
