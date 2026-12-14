"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Drawer from "@/shared/ui/drawer";
import { Icon } from "@/shared/ui/icon";
import { useCartCount } from "@/features/cart/guest-cart";
import { useAppSelector } from "@/state/provider";
import { selectCurrentUser } from "@/features/auth/state";
import { hideBottomNavOn, isActive, mainNav, supportPhone } from "./nav";

const number = new Intl.NumberFormat("fa-IR");
const base = "inline-flex items-center gap-1.5 pb-1 shrink-0 transition-colors duration-state-change";

export function MainNav() {
  const pathname = usePathname();
  return <nav aria-label="منوی اصلی" className="flex items-center gap-gutter-md xl:gap-gutter-lg overflow-x-auto no-scrollbar min-w-0">
    {mainNav.map(item => {
      const active = isActive(item, pathname);
      return <Link key={item.href} href={item.href} prefetch={item.href === "/about" ? false : undefined} aria-current={active ? "page" : undefined}
        className={`${base} ${active ? "text-walnut-brand border-b-2 border-walnut-brand" : "text-light-on-surface hover:text-walnut-brand"}`}>
        <span className={active ? "font-label text-label-lg" : "font-body text-body-md"}>{item.label}</span>
        {item.badge && <span className="px-2 py-0.5 rounded-sm bg-sand-cream text-walnut-brand font-label text-label-sm">{item.badge}</span>}
      </Link>;
    })}
  </nav>;
}

export function MobileMenu({ categories }: { categories: { slug: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const user = useAppSelector(selectCurrentUser);
  useEffect(() => setOpen(false), [pathname]);
  const row = "flex items-center gap-gutter-sm px-2 py-3 rounded font-body text-body-md hover:bg-sand-cream/60";
  return <>
    <button type="button" aria-label="باز کردن منو" aria-expanded={open} onClick={() => setOpen(true)} className="lg:hidden w-11 h-11 -ms-2 rounded flex items-center justify-center hover:bg-sand-cream">
      <Icon name="menu" className="text-headline-sm"/>
    </button>
    <Drawer open={open} onClose={() => setOpen(false)} title="منو">
      <nav aria-label="منوی موبایل" className="flex flex-col gap-1">
        {mainNav.map(item => <Link key={item.href} href={item.href} className={row}>
          <Icon name={item.icon} className="text-title-lg text-walnut-brand"/>
          <span className="flex-1">{item.label}</span>
          {item.badge && <span className="px-2 py-0.5 rounded-sm bg-sand-cream text-walnut-brand font-label text-label-sm">{item.badge}</span>}
        </Link>)}
        <Link href="/favorites" className={row}><Icon name="favorite" className="text-title-lg text-walnut-brand"/>علاقه‌مندی‌ها</Link>
        <Link href={user ? "/account/dashboard" : "/login"} className={row}><Icon name="person" className="text-title-lg text-walnut-brand"/>{user ? "حساب کاربری" : "ورود | ثبت‌نام"}</Link>
        {categories.length > 0 && <>
          <p className="px-2 pt-gutter-md pb-1 font-label text-label-md text-light-on-surface-variant">دسته‌بندی‌ها</p>
          {categories.map(c => <Link key={c.slug} href={"/categories/" + encodeURIComponent(c.slug)} className={row}>
            <Icon name="category" className="text-title-lg text-walnut-brand"/>{c.name}
          </Link>)}
        </>}
        <a href={"tel:" + supportPhone.tel} className={`${row} mt-gutter-md border-t border-sand-muted`}>
          <Icon name="call" className="text-title-lg text-walnut-brand"/>
          <span dir="ltr" className="tabular-nums">{supportPhone.display}</span>
        </a>
      </nav>
    </Drawer>
  </>;
}

/** Mobile/tablet tab bar (hidden from `lg`). */
export function BottomNav() {
  const pathname = usePathname();
  const user = useAppSelector(selectCurrentUser);
  const count = useCartCount();
  if (hideBottomNavOn.some(prefix => pathname === prefix || pathname.startsWith(prefix.endsWith("/") ? prefix : prefix + "/"))) return null;
  const tabs = [
    { href: "/", label: "خانه", icon: "home", active: pathname === "/" },
    { href: "/categories", label: "دسته‌بندی", icon: "grid_view", active: pathname.startsWith("/categories") || pathname.startsWith("/products") },
    { href: "/checkout/cart", label: "سبد خرید", icon: "shopping_bag", active: pathname.startsWith("/checkout"), badge: count },
    { href: user ? "/account/dashboard" : "/login", label: user ? "حساب من" : "ورود", icon: "person", active: pathname.startsWith("/account") || pathname === "/login" },
  ];
  return <nav aria-label="پیمایش اصلی" className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-light-surface-bright border-t border-light-outline-variant pb-[env(safe-area-inset-bottom)]">
    <ul className="grid grid-cols-4 max-w-xl mx-auto">
      {tabs.map(tab => <li key={tab.label}>
        <Link href={tab.href} aria-current={tab.active ? "page" : undefined} className={`relative flex flex-col items-center gap-0.5 py-2 font-label text-label-sm ${tab.active ? "text-walnut-brand" : "text-light-on-surface-variant"}`}>
          <span className="relative">
            <Icon name={tab.icon} className="text-title-lg"/>
            {!!tab.badge && <span className="absolute -top-1.5 -end-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-walnut-brand text-light-on-primary text-[10px] leading-[18px] text-center tabular-nums">{number.format(tab.badge)}</span>}
          </span>
          {tab.label}
        </Link>
      </li>)}
    </ul>
  </nav>;
}
