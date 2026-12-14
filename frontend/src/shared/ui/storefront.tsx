import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icon";

export { Icon };

/** Same visual language as the WoodzyHome design (walnut / sand palette). */
export const buttonStyles = {
  primary: "bg-walnut-brand text-light-on-primary hover:bg-walnut-warm",
  secondary: "bg-light-surface-container-lowest text-light-on-surface border border-warm-taupe hover:bg-sand-cream",
  ghost: "text-walnut-brand hover:bg-sand-cream",
  danger: "text-light-error border border-light-error/40 hover:bg-light-error-container",
} as const;
export type ButtonVariant = keyof typeof buttonStyles;
const sizes = { md: "px-6 py-3", sm: "px-4 py-2", fluid: "px-3 py-2 sm:px-4 sm:py-2.5 lg:px-6 lg:py-3" } as const;

export function buttonClass(variant: ButtonVariant = "primary", size: keyof typeof sizes = "md", extra = "") {
  return `inline-flex items-center justify-center gap-gutter-sm rounded font-label text-label-lg transition-colors duration-state-change disabled:opacity-50 disabled:pointer-events-none ${buttonStyles[variant]} ${sizes[size]} ${extra}`;
}

export function LinkButton({ href, children, secondary = false, variant, size = "md", icon = "arrow_back", className = "", prefetch }: {
  href: string; children: ReactNode; secondary?: boolean; variant?: ButtonVariant; size?: keyof typeof sizes;
  icon?: string | null; className?: string; prefetch?: boolean;
}) {
  return <Link href={href} prefetch={prefetch} className={buttonClass(variant ?? (secondary ? "secondary" : "primary"), size, className)}>
    {children}{icon && <Icon name={icon} className="text-title-md"/>}
  </Link>;
}

export function Crumbs({ trail }: { trail: [string, string?][] }) {
  return <nav aria-label="مسیر صفحه" className="flex flex-wrap items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant">
    <Link href="/" className="hover:text-walnut-brand">نخست</Link>
    {trail.map(([label, href], index) => <span key={index} className="inline-flex items-center gap-1.5">
      <Icon name="chevron_left" className="text-title-sm"/>
      {href ? <Link href={href} className="hover:text-walnut-brand">{label}</Link> : <span aria-current="page" className="text-light-on-surface">{label}</span>}
    </span>)}
  </nav>;
}

/** Standard page container from the design: breadcrumb, heading, actions. */
export function PageShell({ crumbs, title, subtitle, actions, children, className = "" }: {
  crumbs?: [string, string?][]; title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string;
}) {
  return <div className={`max-w-[1360px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-md sm:py-gutter-lg flex flex-col gap-gutter-md sm:gap-gutter-lg ${className}`}>
    {crumbs && <Crumbs trail={crumbs}/>}
    {(title || actions) && <div className="flex flex-wrap items-end justify-between gap-gutter-md">
      <div>
        {title && <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">{title}</h1>}
        {subtitle && <p className="font-body text-body-md text-light-on-surface-variant">{subtitle}</p>}
      </div>
      {actions}
    </div>}
    {children}
  </div>;
}

export function Card({ title, actions, children, className = "", id }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={`bg-light-surface-container-lowest border border-warm-taupe rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md min-w-0 ${className}`}>
    {(title || actions) && <div className="flex items-center justify-between gap-gutter-md">
      {title && <h2 className="font-title text-title-lg text-light-on-surface">{title}</h2>}
      {actions}
    </div>}
    {children}
  </section>;
}

export function EmptyState({ icon, title, desc, action }: { icon: string; title: string; desc?: ReactNode; action?: ReactNode }) {
  return <div className="flex flex-col items-center text-center gap-gutter-md py-gutter-xl sm:py-section px-gutter-md sm:px-gutter-lg bg-light-surface-container-lowest border border-warm-taupe rounded-md">
    <div className="w-14 h-14 rounded-full bg-sand-cream text-walnut-brand flex items-center justify-center"><Icon name={icon} className="text-headline-md"/></div>
    <h2 className="font-title text-title-lg text-light-on-surface">{title}</h2>
    {desc && <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">{desc}</p>}
    {action}
  </div>;
}

const localImages: Record<string, readonly [number, number]> = {
  "/images/chair.jpg": [850, 1274],
  "/images/console.jpg": [850, 567],
  "/images/decor.jpg": [850, 569],
  "/images/interior.jpg": [850, 478],
  "/images/room.jpg": [1600, 1200],
  "/images/sofa.jpg": [850, 567],
  "/images/table.jpg": [850, 1273],
  "/images/vase.jpg": [850, 567],
  "/home/hero.webp": [1919, 820],
  "/home/workshop.webp": [1200, 1208],
  "/home/console-room.webp": [1500, 599],
  "/home/living-room.webp": [1500, 510],
  "/home/console-mirror.webp": [1500, 619],
  "/home/round-table.webp": [254, 318],
  "/home/coffee-table.webp": [584, 320],
};

/** Covers its box. Local assets go through next/image; Django media stays a plain <img>. */
export function Picture({ src, alt, className = "", sizes = "(max-width: 760px) 50vw, 33vw", priority = false }: {
  src?: string | null; alt: string; className?: string; sizes?: string; priority?: boolean;
}) {
  const dimensions = src ? localImages[src] : undefined;
  const classes = "w-full h-full object-cover " + className;
  const loading = priority ? "eager" : "lazy";
  if (src && dimensions) return <Image className={classes} src={src} alt={alt} width={dimensions[0]} height={dimensions[1]} sizes={sizes} loading={loading} fetchPriority={priority ? "high" : undefined}/>;
  if (src) return <img className={classes} src={src} alt={alt} loading={loading} fetchPriority={priority ? "high" : undefined} decoding="async"/>;
  return <div className={"w-full h-full flex items-center justify-center bg-sand-cream text-walnut-brand/60 " + className} role={alt ? "img" : undefined} aria-label={alt || undefined}>
    <Icon name="eco" className="text-headline-lg"/>
  </div>;
}

export function Heading({ kicker, title, text, children }: { kicker?: string; title: string; text?: string; children?: ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-gutter-md">
    <div>
      {kicker && <span className="font-label text-label-md text-walnut-brand">{kicker}</span>}
      <h2 className="font-headline text-title-lg sm:text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">{title}</h2>
      {text && <p className="font-body text-label-md sm:text-body-md text-light-on-surface-variant">{text}</p>}
    </div>
    {children}
  </div>;
}

/** Horizontal snap row on touch widths, grid from `lg` (Digikala-style rows in the design). */
export function ScrollRow({ children, lgCols = 4, bleed = true, className = "" }: { children: ReactNode; lgCols?: 3 | 4; bleed?: boolean; className?: string }) {
  const lgGrid = lgCols === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4";
  const bleedCls = bleed ? "-mx-gutter-md px-gutter-md sm:-mx-gutter-lg sm:px-gutter-lg lg:mx-0 lg:px-0" : "";
  return <div className={`flex gap-gutter-sm sm:gap-gutter-md overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 lg:pb-0 lg:grid ${lgGrid} lg:overflow-visible [&>*]:snap-start [&>*]:shrink-0 [&>*]:w-[44%] xs:[&>*]:w-[38%] sm:[&>*]:w-[30%] md:[&>*]:w-[25%] lg:[&>*]:w-auto ${bleedCls} ${className}`}>
    {children}
  </div>;
}
