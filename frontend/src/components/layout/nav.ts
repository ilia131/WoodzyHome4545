export type NavItem = {
  href: string;
  label: string;
  icon: string;
  badge?: string;
  /** 'exact' for "/", 'prefix' for sections; anchors never show an active state. */
  match?: "exact" | "prefix" | "none";
  /** Extra path prefixes that belong to the same section. */
  also?: string[];
};

/** Single source for the desktop sub-nav and the mobile drawer. */
export const mainNav: NavItem[] = [
  { href: "/", label: "نخست", match: "exact", icon: "home" },
  { href: "/products", label: "فروشگاه و محصولات", match: "prefix", icon: "storefront", also: ["/search"] },
  { href: "/categories", label: "دسته‌بندی‌ها", match: "prefix", icon: "grid_view" },
  { href: "/custom-order", label: "سفارش ساخت اختصاصی", badge: "سفارشی", match: "prefix", icon: "straighten" },
  { href: "/journal", label: "مجله دکوراسیون و ژورنال", match: "prefix", icon: "article" },
  { href: "/#companions", label: "باشگاه همراهان", match: "none", icon: "loyalty" },
  { href: "/about", label: "درباره ما", match: "prefix", icon: "location_on" },
];

export const supportPhone = { display: "۰۹۳۵ ۲۵۰ ۵۳۵۳", tel: "09352505353" };

/** Routes where the mobile tab bar would cover a page-specific sticky action bar. */
export const hideBottomNavOn = ["/products/", "/checkout"];

export const isActive = (item: NavItem, pathname: string) => {
  if (item.match === "exact") return pathname === item.href;
  if (item.match !== "prefix") return false;
  return [item.href, ...(item.also ?? [])].some(prefix => pathname === prefix || pathname.startsWith(prefix + "/"));
};
