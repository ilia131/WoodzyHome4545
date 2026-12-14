"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useCartQuantityQuery, useChangeCartLineMutation, useSaveCartLineMutation } from "@/features/cart/api";
import { requestError } from "@/infrastructure/api/base-api";
import { useAppDispatch, useAppSelector } from "@/state/provider";
import { refreshSession, selectAuthInitialized, selectCurrentUser, selectIsAuthenticated } from "@/features/auth/state";
import { Icon } from "@/shared/ui/icon";
import { buttonClass } from "@/shared/ui/storefront";
import { removeLine, setLine, type GuestLine } from "./state";

const number = new Intl.NumberFormat("fa-IR");
export const formatToman = (value: number) => number.format(Math.round(value)) + " تومان";

/** Bordered − n + stepper from the design. */
export function QuantityStepper({ value, onChange, max = 99, min = 1, disabled = false, name }: {
  value: number; onChange: (value: number) => void; max?: number; min?: number; disabled?: boolean; name?: string;
}) {
  const button = "w-9 h-9 flex items-center justify-center text-walnut-brand hover:bg-sand-cream disabled:opacity-40 disabled:pointer-events-none";
  return <div className="inline-flex items-center border border-warm-taupe rounded bg-light-surface-container-lowest" role="group" aria-label="تعداد">
    <button type="button" className={button} aria-label="افزایش تعداد" disabled={disabled || value >= max} onClick={() => onChange(value + 1)}><Icon name="add" className="text-title-md"/></button>
    <span className="w-10 text-center font-label text-label-lg tabular-nums" aria-live="polite">{number.format(value)}</span>
    {name && <input type="hidden" name={name} value={value}/>}
    <button type="button" className={button} aria-label="کاهش تعداد" disabled={disabled || value <= min} onClick={() => onChange(value - 1)}><Icon name="remove" className="text-title-md"/></button>
  </div>;
}

/** Shared add-to-cart logic: guest lines are kept locally, signed-in lines go to Django. */
function useAddToCart(line: Omit<GuestLine, "quantity">, inStock: boolean) {
  const dispatch = useAppDispatch();
  const [saveCartLine] = useSaveCartLineMutation();
  const router = useRouter();
  const ready = useAppSelector(selectAuthInitialized);
  const authenticated = useAppSelector(selectIsAuthenticated);
  const cart = useAppSelector(state => state.guestCart);
  const [busy, setBusy] = useState(false);
  const blockedUntil = useRef(0);
  const inFlight = useRef(false);
  const previous = useRef<{ quantity: number; key: string } | null>(null);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 5000);
    return () => window.clearTimeout(timer);
  }, [message]);
  async function add(quantity: number) {
    if (inFlight.current || Date.now() < blockedUntil.current || !ready || !cart.ready || !inStock) return false;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return false;
    blockedUntil.current = Date.now() + 350;
    setSaved(false);
    if (!authenticated) {
      const current = cart.lines.find(item => item.id === line.id);
      if (!current && cart.lines.length >= 100) { setMessage("سبد به ظرفیت خود رسیده است."); return false; }
      const total = (current?.quantity ?? 0) + quantity;
      if (total > 99) { setMessage("حداکثر تعداد این کالا در سبد مهمان ۹۹ است."); return false; }
      dispatch(setLine({ ...line, quantity: total, key: crypto.randomUUID() }));
    } else {
      inFlight.current = true;
      setBusy(true);
      if (previous.current?.quantity !== quantity) previous.current = { quantity, key: crypto.randomUUID() };
      try {
        const result = await saveCartLine({ id: line.id, ...previous.current });
        if (result.error) {
          if ("status" in result.error && typeof result.error.status === "number" && result.error.status < 500) {
            previous.current = null;
            if (result.error.status === 401) await dispatch(refreshSession());
          }
          setMessage("message" in result.error && result.error.message ? result.error.message : requestError("NETWORK").message);
          return false;
        }
        previous.current = null;
        router.refresh();
      } catch { setMessage("اتصال به فروشگاه ممکن نبود."); return false; }
      finally { inFlight.current = false; setBusy(false); }
    }
    setSaved(true);
    setMessage("محصول در سبد خرید ثبت شد");
    return true;
  }
  return { add, busy, message, saved, disabled: !inStock || !ready || !cart.ready || busy };
}

/** Purchase controls of the product page: stepper, add button, quick-buy and the mobile sticky bar. */
export function AddToCart({ line, inStock, priceLabel, oldPriceLabel, favorite }: {
  line: Omit<GuestLine, "quantity">; inStock: boolean; priceLabel?: string; oldPriceLabel?: string; favorite?: ReactNode;
}) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const cart = useAddToCart(line, inStock);
  const label = !inStock ? "ناموجود" : cart.busy ? "در حال افزودن…" : "افزودن به سبد خرید";
  return <div className="flex flex-col gap-gutter-sm sm:gap-gutter-md">
    <div className="flex flex-wrap items-center gap-gutter-sm sm:gap-gutter-md">
      <QuantityStepper value={quantity} onChange={setQuantity} disabled={!inStock}/>
      <button type="button" onClick={() => void cart.add(quantity)} className={buttonClass("primary", "fluid", "hidden lg:inline-flex flex-1 min-w-48")} disabled={cart.disabled}>
        <Icon name="add_shopping_cart" className="text-title-md"/>{label}
      </button>
      {favorite}
    </div>
    <button type="button" className={buttonClass("secondary", "md", "hidden lg:inline-flex w-full")} disabled={cart.disabled}
      onClick={async () => { if (await cart.add(quantity)) router.push("/checkout/cart"); }}>خرید سریع و رفتن به سبد</button>
    {cart.message && <p className="store-toast flex flex-wrap items-center justify-between gap-2" role="status">
      {cart.message}{cart.saved && <Link href="/checkout/cart" className="inline-link">مشاهده سبد خرید <Icon name="chevron_left" className="text-title-sm"/></Link>}
    </p>}
    {/* Phones/tablets: sticky buy bar (the tab bar is hidden on product pages). */}
    <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-light-surface-bright border-t border-light-outline-variant px-gutter-md py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] flex items-center gap-gutter-md">
      {priceLabel && <div className="flex flex-col min-w-0">
        {oldPriceLabel && <span className="font-body text-label-sm text-light-on-surface-variant line-through tabular-nums">{oldPriceLabel}</span>}
        <span className="font-title text-title-sm xs:text-title-md text-walnut-brand tabular-nums">{priceLabel}</span>
      </div>}
      <button type="button" onClick={() => void cart.add(quantity)} className={buttonClass("primary", "fluid", "flex-1 min-w-0")} disabled={cart.disabled}>
        <Icon name="add_shopping_cart" className="text-title-md"/>{inStock ? "افزودن به سبد" : "ناموجود"}
      </button>
    </div>
  </div>;
}

/** Compact one-tap add button used on product cards. */
export function QuickAdd({ line, inStock }: { line: Omit<GuestLine, "quantity">; inStock: boolean }) {
  const cart = useAddToCart(line, inStock);
  return <div className="flex flex-col gap-1">
    <button type="button" onClick={() => void cart.add(1)} disabled={cart.disabled} className={buttonClass("primary", "fluid", "w-full")}>
      <Icon name="add_shopping_cart" className="text-title-md"/>
      {!inStock ? "ناموجود" : cart.saved ? <><span className="sm:hidden">افزوده شد</span><span className="hidden sm:inline">به سبد اضافه شد</span></>
        : <><span className="sm:hidden">افزودن</span><span className="hidden sm:inline">افزودن به سبد</span></>}
    </button>
    {cart.message && !cart.saved && <p role="status" className="font-body text-body-sm text-light-error">{cart.message}</p>}
  </div>;
}

function LineImage({ src, title }: { src?: string | null; title: string }) {
  return src ? <img src={src} alt={title} className="w-full h-full object-cover" loading="lazy" decoding="async"/>
    : <span className="w-full h-full flex items-center justify-center text-walnut-brand/60"><Icon name="eco" className="text-headline-md"/></span>;
}

/** Design cart row: image, title, stepper, remove, price. */
export function CartRow({ title, href, image, note, quantity, onQuantity, onRemove, total, busy, max = 99, warning }: {
  title: string; href?: string; image?: string | null; note?: ReactNode; quantity: number; onQuantity: (value: number) => void;
  onRemove: () => void; total?: string; busy?: boolean; max?: number; warning?: string;
}) {
  const titleNode = href ? <Link href={href} className="font-title text-title-md hover:text-walnut-brand">{title}</Link> : <span className="font-title text-title-md">{title}</span>;
  const picture = <span className="relative block w-24 h-24 sm:w-32 sm:h-32 rounded overflow-hidden bg-sand-cream shrink-0"><LineImage src={image} title={title}/></span>;
  return <li className="flex gap-gutter-sm sm:gap-gutter-md p-gutter-sm sm:p-gutter-md border-b border-sand-muted last:border-0" aria-busy={busy}>
    {href ? <Link href={href} tabIndex={-1} aria-hidden="true">{picture}</Link> : picture}
    <div className="flex-1 min-w-0 flex flex-col gap-1.5">
      {titleNode}
      {note && <p className="font-body text-body-sm text-light-on-surface-variant">{note}</p>}
      {warning && <p className="font-body text-body-sm text-warning inline-flex items-center gap-1"><Icon name="inventory_2" className="text-title-sm"/>{warning}</p>}
      {total && <span className="sm:hidden font-title text-title-sm text-walnut-brand tabular-nums">{total}</span>}
      <div className="flex flex-wrap items-center gap-gutter-sm sm:gap-gutter-md mt-auto pt-1 sm:pt-2">
        <QuantityStepper value={quantity} onChange={onQuantity} max={max} disabled={busy}/>
        <button type="button" onClick={onRemove} disabled={busy} className="inline-flex items-center gap-1 font-label text-label-md text-light-error hover:underline disabled:opacity-50">
          <Icon name="delete" className="text-title-md"/>حذف
        </button>
      </div>
    </div>
    {total && <div className="hidden sm:flex flex-col items-end justify-end gap-0.5">
      <span className="font-title text-title-md text-walnut-brand tabular-nums">{total}</span>
    </div>}
  </li>;
}

export function OrderSummary({ rows, total, totalLabel = "مبلغ قابل پرداخت", children }: {
  rows: { label: string; value: string; tone?: "discount" | "muted" }[]; total?: string; totalLabel?: string; children?: ReactNode;
}) {
  return <aside className="bg-light-surface-container-lowest border border-warm-taupe rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md lg:sticky lg:top-40">
    <h2 className="font-title text-title-lg">خلاصه سفارش</h2>
    <dl className="flex flex-col gap-gutter-sm">
      {rows.map(row => <div key={row.label} className="flex justify-between gap-gutter-md font-body text-body-md">
        <dt className="text-light-on-surface-variant">{row.label}</dt>
        <dd className={`tabular-nums ${row.tone === "discount" ? "text-discount-badge" : row.tone === "muted" ? "text-light-on-surface-variant" : ""}`}>{row.value}</dd>
      </div>)}
    </dl>
    {total && <div className="flex justify-between items-center pt-gutter-md border-t border-sand-muted">
      <span className="font-title text-title-md">{totalLabel}</span>
      <span className="font-headline text-headline-sm text-walnut-brand tabular-nums">{total}</span>
    </div>}
    {children}
  </aside>;
}

export function StickyPayBar({ total, href, label = "تسویه حساب" }: { total?: string; href: string; label?: string }) {
  return <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-light-surface-bright border-t border-light-outline-variant px-gutter-md py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] flex items-center gap-gutter-md">
    {total && <div className="flex flex-col min-w-0">
      <span className="font-body text-label-sm text-light-on-surface-variant">جمع قابل پرداخت</span>
      <span className="font-title text-title-sm xs:text-title-md text-walnut-brand tabular-nums">{total}</span>
    </div>}
    <Link href={href} className={buttonClass("primary", "fluid", "flex-1 min-w-0")}>{label}</Link>
  </div>;
}

export function GuestCart({ children }: { children: ReactNode }) {
  const ready = useAppSelector(selectAuthInitialized);
  const authenticated = useAppSelector(selectIsAuthenticated);
  const cart = useAppSelector(state => state.guestCart);
  const dispatch = useAppDispatch();
  function setQuantity(line: GuestLine, quantity: number) {
    if (Number.isInteger(quantity) && quantity >= 1 && quantity <= 99 && quantity !== line.quantity) {
      dispatch(setLine({ ...line, quantity, key: crypto.randomUUID() }));
    }
  }
  if (!ready || !cart.ready) return <div className="min-h-[40vh]" role="status" aria-busy="true"><span className="sr-only">در حال آماده‌سازی سبد…</span></div>;
  const priced = cart.lines.every(line => line.unitPriceToman !== undefined);
  const total = cart.lines.reduce((sum, line) => sum + (line.unitPriceToman ?? 0) * line.quantity, 0);
  const count = cart.lines.reduce((sum, line) => sum + line.quantity, 0);
  const next = authenticated ? "/checkout/details" : "/login?next=/checkout/details";
  return <div className="flex flex-col gap-gutter-lg">
    {cart.lines.length > 0 && <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start">
      <section className="lg:col-span-8 flex flex-col gap-gutter-sm">
        {authenticated && <p className="workspace-feedback">این کالاها پیش از ثبت سفارش به سبد حساب شما منتقل می‌شوند.</p>}
        <ul className="bg-light-surface-container-lowest border border-warm-taupe rounded-md" aria-label="کالاهای سبد">
          {cart.lines.map(line => <CartRow key={line.id} title={line.title} href={"/products/" + encodeURIComponent(line.slug)} image={line.image}
            quantity={line.quantity} onQuantity={value => setQuantity(line, value)} onRemove={() => dispatch(removeLine(line.id))}
            total={line.unitPriceToman !== undefined ? formatToman(line.unitPriceToman * line.quantity) : undefined}
            note="قیمت و موجودی هنگام ثبت سفارش از فروشگاه بررسی می‌شود."/>)}
        </ul>
      </section>
      <div className="lg:col-span-4">
        <OrderSummary total={priced ? formatToman(total) : undefined} totalLabel="جمع تقریبی (بدون ارسال)" rows={[
          { label: `تعداد کالاها (${number.format(count)})`, value: priced ? formatToman(total) : "پس از بررسی قیمت" },
          { label: "هزینه ارسال", value: "در مرحله بعد", tone: "muted" },
        ]}>
          <Link className={buttonClass("primary", "md", "w-full")} href={next}>ادامه و تسویه حساب <Icon name="arrow_back" className="text-title-md"/></Link>
        </OrderSummary>
      </div>
      <StickyPayBar total={priced ? formatToman(total) : undefined} href={next}/>
    </div>}
    {authenticated ? children : cart.lines.length === 0 && <EmptyCart/>}
  </div>;
}

export function EmptyCart() {
  return <div className="flex flex-col items-center text-center gap-gutter-md py-gutter-xl sm:py-section px-gutter-md bg-light-surface-container-lowest border border-warm-taupe rounded-md">
    <div className="w-14 h-14 rounded-full bg-sand-cream text-walnut-brand flex items-center justify-center"><Icon name="shopping_bag" className="text-headline-md"/></div>
    <h2 className="font-title text-title-lg">سبد خرید شما خالی است</h2>
    <p className="font-body text-body-md text-light-on-surface-variant">از فروشگاه، محصولات چوب طبیعی را به سبد اضافه کنید.</p>
    <Link href="/products" className={buttonClass()}>مشاهده فروشگاه</Link>
  </div>;
}

export function CheckoutButton({ className = "w-full" }: { className?: string }) {
  const authenticated = useAppSelector(selectIsAuthenticated);
  return <Link className={buttonClass("primary", "md", className)} href={authenticated ? "/checkout/details" : "/login?next=/checkout/details"}>
    ادامه و تسویه حساب <Icon name="arrow_back" className="text-title-md"/>
  </Link>;
}

export function ReconcileCart({ children }: { children: ReactNode }) {
  const cart = useAppSelector(state => state.guestCart);
  const dispatch = useAppDispatch();
  const [saveCartLine] = useSaveCartLineMutation();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const merging = useRef(false);
  async function merge() {
    if (merging.current) return;
    merging.current = true;
    setBusy(true);
    setError(false);
    try {
      for (const line of cart.lines) {
        if (line.key && !(await saveCartLine({ id: line.id, quantity: line.quantity, key: line.key })).error) dispatch(removeLine(line.id));
        else setError(true);
      }
      router.refresh();
    } catch { setError(true); }
    finally { merging.current = false; setBusy(false); }
  }
  if (!cart.ready || busy) return <p role="status" className="font-body text-body-md text-light-on-surface-variant">در حال بررسی سبد خرید…</p>;
  if (cart.lines.length) return <section className="workspace-panel">
    <h2>انتقال سبد مهمان</h2><p>پیش از ثبت سفارش، کالاهای سبد مهمان را به حساب اضافه کنید.</p>
    {error && <p role="alert" className="form-error">برخی کالاها منتقل نشدند. در سبد مهمان تعداد و موجودی آن‌ها را بررسی کنید.</p>}
    <div className="actions"><button className="button" onClick={() => void merge()}>انتقال کالاها و ادامه</button>
      <Link href="/checkout/cart" className="inline-link">ویرایش سبد مهمان</Link></div>
  </section>;
  return children;
}

/** Number of items across the guest cart and the signed-in Django cart. */
export function useCartCount() {
  const user = useAppSelector(selectCurrentUser);
  const lines = useAppSelector(state => state.guestCart.lines);
  const pathname = usePathname();
  const { currentData, refetch, isUninitialized } = useCartQuantityQuery(user?.id ?? 0, { skip: !user });
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (pathname !== lastPath.current && !isUninitialized && pathname.startsWith("/checkout/")) void refetch();
    lastPath.current = pathname;
  }, [pathname, isUninitialized, refetch]);
  return (currentData ?? 0) + lines.reduce((total, line) => total + line.quantity, 0);
}

export function CartLink() {
  const quantity = useCartCount();
  return <Link href="/checkout/cart" aria-label={quantity ? "سبد خرید، " + number.format(quantity) + " کالا" : "سبد خرید"}
    className="relative inline-flex items-center justify-center w-11 h-11 rounded bg-[#DBD6CF] hover:bg-[#dbd6cf8a] transition-colors duration-state-change">
    <Icon name="shopping_bag" className="text-title-lg text-light-on-surface"/>
    {quantity > 0 && <span aria-hidden="true" className="absolute -top-1 -left-1 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-sm bg-walnut-brand text-light-on-primary tabular-nums font-label text-label-sm">{number.format(quantity)}</span>}
  </Link>;
}

/** Signed-in cart row (server data) with Django-backed quantity changes. */
export function ServerCartRow({ id, title, quantity, available, availabilityLabel, total, unit, href, image }: {
  id: number; title: string; quantity: number; available: boolean; availabilityLabel?: string; total?: string; unit?: string; href?: string; image?: string | null;
}) {
  const [change, { isLoading }] = useChangeCartLineMutation();
  const pending = useRef(false);
  const [error, setError] = useState("");
  async function update(next?: number) {
    if (pending.current) return;
    pending.current = true;
    setError("");
    try {
      const result = await change({ id, quantity: next });
      if (result.error) setError("message" in result.error && result.error.message || "به‌روزرسانی سبد انجام نشد.");
    } finally { pending.current = false; }
  }
  return <>
    <CartRow title={title} href={href} image={image} quantity={quantity} busy={isLoading} max={available ? 2147483647 : quantity}
      onQuantity={value => void update(value)} onRemove={() => void update()} total={total}
      note={unit ? "قیمت واحد " + unit : undefined} warning={available ? undefined : availabilityLabel}/>
    {error && <li role="alert" className="px-gutter-md pb-gutter-sm font-body text-body-sm text-light-error">{error}</li>}
  </>;
}

/** Kept for compatibility with older imports. */
export function CartLineControls({ id, quantity, available }: { id: number; quantity: number; available: boolean }) {
  const [change, { isLoading }] = useChangeCartLineMutation();
  return <div className="inline-flex items-center gap-gutter-sm">
    <QuantityStepper value={quantity} disabled={isLoading} max={available ? 2147483647 : quantity} onChange={value => void change({ id, quantity: value })}/>
    <button type="button" className="chips-button" disabled={isLoading} onClick={() => void change({ id })}>حذف</button>
  </div>;
}
