'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './icon';

type Props = {
  children: ReactNode;
  /** Visible cards from `lg` up (below that the width steps down, Digikala-style). */
  lgCols?: 3 | 4;
  /** `card`: large cards (offers). `compact`: small product cards, ~2.2 visible at 320px like the Digikala app. */
  size?: 'card' | 'compact';
  /** Let the row bleed to the screen edge on touch widths (when the parent is the page container). */
  bleed?: boolean;
  label?: string;
  className?: string;
};

// At lg the gap is 1rem, so N cards = (100% - (N-1)rem) / N.
const lgWidth = {
  3: 'lg:[&>*]:w-[calc((100%-2rem)/3)]',
  4: 'lg:[&>*]:w-[calc((100%-3rem)/4)]',
} as const;

// Item width per breakpoint (320 / 440 / 675 / 768). Static strings so Tailwind can see them.
const baseWidth = {
  card: '[&>*]:w-[72%] xs:[&>*]:w-[58%] sm:[&>*]:w-[40%] md:[&>*]:w-[32%]',
  compact: '[&>*]:w-[44%] xs:[&>*]:w-[38%] sm:[&>*]:w-[30%] md:[&>*]:w-[25%]',
} as const;

export default function Carousel({ children, lgCols = 4, size = 'card', bleed = false, label = 'اسلایدر', className = '' }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    // RTL: scrollLeft is 0 at the start and negative afterwards, so use its absolute value.
    const pos = Math.abs(el.scrollLeft);
    setAtStart(pos < 4);
    setAtEnd(pos + el.clientWidth >= el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update]);

  const go = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === 'rtl';
    const step = el.clientWidth * 0.85;
    el.scrollBy({ left: (rtl ? -1 : 1) * dir * step, behavior: 'smooth' });
  };

  const bleedCls = bleed
    ? '-mx-gutter-md px-gutter-md scroll-px-gutter-md sm:-mx-gutter-lg sm:px-gutter-lg sm:scroll-px-gutter-lg lg:mx-0 lg:px-0'
    : '';

  const arrow =
    'hidden lg:flex absolute top-1/2 -translate-y-1/2 z-10 w-10 h-10 items-center justify-center rounded-full bg-light-surface-container-lowest text-light-on-surface border border-warm-taupe shadow-md hover:bg-sand-cream transition-opacity duration-state-change';

  return (
    <div className={`relative ${className}`} role="region" aria-roledescription="carousel" aria-label={label}>
      <div
        ref={ref}
        onScroll={update}
        className={`flex gap-3 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth
          [&>*]:snap-start [&>*]:shrink-0 ${baseWidth[size]} ${lgWidth[lgCols]} ${bleedCls}`}
      >
        {children}
      </div>

      <button
        type="button"
        aria-label="قبلی"
        onClick={() => go(-1)}
        disabled={atStart}
        className={`${arrow} start-0 ${atStart ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
      >
        <Icon name="chevron_right" className="text-title-lg" />
      </button>
      <button
        type="button"
        aria-label="بعدی"
        onClick={() => go(1)}
        disabled={atEnd}
        className={`${arrow} end-0 ${atEnd ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
      >
        <Icon name="chevron_left" className="text-title-lg" />
      </button>
    </div>
  );
}