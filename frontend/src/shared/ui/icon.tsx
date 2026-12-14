import {
  Armchair, ArrowDownUp, ArrowLeft, Award, BadgeCheck, BadgePercent, Bell, Check, CheckCircle2, ChevronDown,
  ChevronLeft, ChevronRight, ChevronUp, Clock, CreditCard, Gift, Hammer, Heart, History, Home, Landmark,
  LayoutDashboard, LayoutGrid, Leaf, Lock, LogIn, LogOut, MapPin, Menu, Minus, Newspaper, Package, PenLine,
  Percent, Phone, Plus, ReceiptText, RefreshCcw, Ruler, Search, SearchX, Shapes, Shield, ShieldCheck,
  ShoppingBag, ShoppingCart, SlidersHorizontal, Sofa, Star, Store, Trash2, Trees, Truck, UserRound, Wallet,
  Wrench, X, type LucideIcon,
} from "lucide-react";

/**
 * Icon names follow the Material Symbols names used in the new design so markup ports 1:1,
 * but the glyphs come from lucide-react (already bundled) instead of a Google Fonts request.
 */
const icons: Record<string, LucideIcon> = {
  account_balance: Landmark, add: Plus, add_shopping_cart: ShoppingCart, armchair: Armchair, arrow_back: ArrowLeft,
  article: Newspaper, call: Phone, category: Shapes, check: Check, check_circle: CheckCircle2,
  chevron_left: ChevronLeft, chevron_right: ChevronRight, close: X, construction: Hammer, credit_card: CreditCard,
  credit_score: CreditCard, dashboard: LayoutDashboard, delete: Trash2, edit: PenLine, eco: Leaf,
  expand_more: ChevronDown, favorite: Heart, forest: Trees, gift: Gift, grid_view: LayoutGrid, handyman: Wrench,
  history: History, home: Home, inventory_2: Package, keyboard_arrow_up: ChevronUp, local_shipping: Truck,
  location_on: MapPin, lock: Lock, login: LogIn, logout: LogOut, loyalty: BadgePercent, menu: Menu,
  notifications: Bell, payments: Wallet, percent: Percent, person: UserRound, published_with_changes: RefreshCcw,
  receipt_long: ReceiptText, remove: Minus, schedule: Clock, search: Search, search_off: SearchX, shield: Shield,
  shopping_bag: ShoppingBag, sort: ArrowDownUp, star: Star, storefront: Store, straighten: Ruler, tune: SlidersHorizontal,
  verified: BadgeCheck, verified_user: ShieldCheck, weekend: Sofa, workspace_premium: Award,
};

export function Icon({ name, className = "", filled = false }: { name: string; className?: string; filled?: boolean }) {
  const Glyph = icons[name] ?? Shapes;
  return <Glyph aria-hidden="true" focusable="false" className={"inline-block shrink-0 align-middle " + className}
    style={{ width: "1em", height: "1em" }} strokeWidth={1.8} fill={filled ? "currentColor" : "none"}/>;
}
