"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ValidatedForm } from "@/components/validated-form";
import type { Field } from "@/features/operations";
import { Icon } from "@/shared/ui/icon";
import { safeDestination } from "@/lib/redirect-path";
import { useAppDispatch, useAppSelector } from "@/state/provider";
import { requestLoginCode, verifyLoginCode } from "@/app/session-actions";
import { loginUser, logoutUser, refreshSession, registerUser, selectAuthInitialized, selectCurrentUser, selectIsAuthenticated } from "@/features/auth/state";

export function RouteGate({ children, guest = false, destination, admin = false }: { children: ReactNode; guest?: boolean; destination?: string; admin?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const ready = useAppSelector(selectAuthInitialized);
  const verified = useAppSelector(selectIsAuthenticated);
  const error = useAppSelector(state => state.auth.error);
  const unavailable = useAppSelector(state => state.auth.sessionUnavailable);
  const dispatch = useAppDispatch();
  const fallback = admin ? "/admin/overview" : "/account/dashboard";
  useEffect(() => {
    if (!ready) return;
    if (guest && verified) router.replace(safeDestination(destination, fallback));
    else if (!guest && !verified && !error) {
      const next = safeDestination(pathname + window.location.search, fallback);
      router.replace("/login?next=" + encodeURIComponent(next));
    }
  }, [ready, guest, verified, router, destination, fallback, pathname, error]);
  if (error && ((!ready && unavailable) || (!guest && ready && !verified))) return <div className="container py-gutter-xl"><p role="alert" className="empty">{error} <button className="chips-button" onClick={() => void dispatch(refreshSession())}>تلاش دوباره</button></p></div>;
  return ready && guest !== verified ? children : <p className="container route-loading py-gutter-xl" role="status">در حال بررسی نشست…</p>;
}

export function LogoutButton({ admin = false }: { admin?: boolean }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const busy = useAppSelector(state => state.auth.isLoading);
  return <button type="button" className="inline-flex items-center gap-gutter-sm px-3 py-2.5 rounded font-label text-label-lg text-light-error hover:bg-light-error-container/60 shrink-0 disabled:opacity-50" disabled={busy} onClick={async () => {
    if (await dispatch(logoutUser())) {
      router.replace(admin ? "/login" : "/");
    }
  }}><Icon name="logout" className="text-title-md"/>خروج از حساب</button>;
}

/** Avatar + name block at the top of the account sidebar. */
export function AccountIdentity() {
  const user = useAppSelector(selectCurrentUser);
  if (!user) return null;
  return <div className="hidden lg:flex items-center gap-gutter-sm pb-gutter-md border-b border-sand-muted">
    <div className="w-12 h-12 rounded-full bg-walnut-brand text-light-on-primary flex items-center justify-center"><Icon name="person" className="text-title-lg"/></div>
    <div className="min-w-0">
      <p className="font-title text-title-md truncate">{[user.first_name, user.last_name].filter(Boolean).join(" ") || "همراه وودزی"}</p>
      <p dir="ltr" className="font-body text-body-sm text-light-on-surface-variant text-right">{user.phone}</p>
    </div>
  </div>;
}

/** Header account button from the design ("ورود | حساب کاربری"). */
export function AccountMenu({ mobile = false }: { mobile?: boolean }) {
  const ready = useAppSelector(selectAuthInitialized);
  const user = useAppSelector(selectCurrentUser);
  if (mobile) return null;
  const label = !ready ? "حساب کاربری" : user ? (user.first_name || "حساب کاربری") : "ورود | حساب کاربری";
  return <Link href={user ? "/account/dashboard" : "/login"} aria-busy={!ready}
    className="hidden lg:inline-flex items-center gap-gutter-xs px-3 py-2 rounded border border-warm-taupe bg-light-surface-container-lowest hover:bg-sand-cream/50 transition-colors duration-state-change">
    <Icon name="person" className="text-title-lg text-light-on-surface"/>
    <span className="font-label text-label-md text-light-on-surface">{label}</span>
  </Link>;
}

export function CredentialsForm({ mode, next, admin = false }: { mode: "login" | "register"; next?: string; admin?: boolean }) {
  const registration = mode === "register";
  const destination = safeDestination(next, admin ? "/admin/overview" : "/account/dashboard");
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [show, setShow] = useState(false);
  const passwordType = show ? undefined : "password";
  const fields: Field[] = [{ name: "phone", label: "شماره موبایل", type: "tel", autoComplete: "username", required: true }];
  if (registration) fields.push(
    { name: "first_name", label: "نام", autoComplete: "given-name" },
    { name: "last_name", label: "نام خانوادگی", autoComplete: "family-name" },
    { name: "email", label: "ایمیل", type: "email", autoComplete: "email" },
  );
  fields.push({ name: "password", label: "گذرواژه", type: passwordType, autoComplete: registration ? "new-password" : "current-password", required: true });
  if (registration) fields.push({ name: "confirmation", label: "تکرار گذرواژه", type: passwordType, autoComplete: "new-password", required: true });
  return <ValidatedForm fields={fields} registration={registration} label={registration ? "ساخت حساب" : "ورود"} submit={async form => {
    if (!registration) return dispatch(loginUser(String(form.get("phone") ?? ""), String(form.get("password") ?? "")));
    const result = await dispatch(registerUser(form));
    if (result.registered) router.replace("/login?registered=1&next=" + encodeURIComponent(destination));
    return result;
  }}>
    <button className="inline-flex items-center gap-1 self-start font-label text-label-md text-walnut-brand hover:underline sm:col-span-2" type="button" onClick={() => setShow(!show)} aria-pressed={show}>{show ? "پنهان کردن گذرواژه" : "نمایش گذرواژه"}</button>
  </ValidatedForm>;
}

export function RenewSessionButton() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  return <button className="chips-button" onClick={async () => {
    // With no cookie mutation, the action cannot replace a stale server-rendered panel.
    if (await dispatch(refreshSession()) === "unchanged") router.refresh();
  }}>تمدید نشست</button>;
}


const field = "w-full rounded border border-warm-taupe bg-light-surface-container-low px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-walnut-brand focus:ring-0";

/** Passwordless sign-in / sign-up with an SMS code (design flow), with a switch to the password form. */
export function LoginMethods({ next }: { next?: string }) {
  const [method, setMethod] = useState<"code" | "password">("code");
  const tab = (active: boolean) => `flex-1 py-2 rounded font-label text-label-md transition-colors duration-state-change ${active ? "bg-light-surface-container-lowest text-walnut-brand shadow-sm" : "text-light-on-surface-variant hover:text-walnut-brand"}`;
  return <div className="flex flex-col gap-gutter-md">
    <div role="tablist" aria-label="روش ورود" className="flex gap-1 p-1 rounded bg-sand-cream/70">
      <button type="button" role="tab" aria-selected={method === "code"} className={tab(method === "code")} onClick={() => setMethod("code")}>ورود با کد پیامکی</button>
      <button type="button" role="tab" aria-selected={method === "password"} className={tab(method === "password")} onClick={() => setMethod("password")}>ورود با گذرواژه</button>
    </div>
    {method === "code" ? <OtpForm/> : <CredentialsForm mode="login" next={next}/>}
  </div>;
}

function OtpForm() {
  const dispatch = useAppDispatch();
  const [phase, setPhase] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [length, setLength] = useState(5);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (!wait) return;
    const timer = window.setTimeout(() => setWait(value => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);
  async function send() {
    setBusy(true); setError("");
    try {
      const result = await requestLoginCode(phone);
      if (result.sent) { setPhase("code"); setLength(result.codeLength ?? 5); setCode(""); }
      if (result.resendIn) setWait(result.resendIn);
      if (result.error) setError(result.error);
    } catch { setError("ارسال کد موقتاً در دسترس نیست."); }
    finally { setBusy(false); }
  }
  async function verify() {
    setBusy(true); setError("");
    try {
      const result = await verifyLoginCode(phone, code);
      if (result.user) { await dispatch(refreshSession()); return; }
      setError(result.fields?.code ?? result.error ?? "ورود انجام نشد.");
    } catch { setError("ورود موقتاً در دسترس نیست."); }
    finally { setBusy(false); }
  }
  const count = new Intl.NumberFormat("fa-IR");
  return phase === "phone" ? <form className="flex flex-col gap-gutter-md" noValidate onSubmit={event => { event.preventDefault(); void send(); }}>
    <label className="flex flex-col gap-1.5 font-label text-label-md">شماره موبایل
      <input value={phone} onChange={event => setPhone(event.target.value)} inputMode="tel" autoComplete="tel" dir="ltr" placeholder="09123456789" required className={field + " text-right"} autoFocus/>
    </label>
    {error && <p role="alert" className="form-error">{error}</p>}
    <button className="button" disabled={busy || wait > 0}>{busy ? "در حال ارسال…" : wait ? `ارسال دوباره تا ${count.format(wait)} ثانیه` : "دریافت کد تأیید"}</button>
    <p className="font-body text-body-sm text-light-on-surface-variant">اگر حساب ندارید، با تأیید شماره حساب شما ساخته می‌شود.</p>
  </form> : <form className="flex flex-col gap-gutter-md" noValidate onSubmit={event => { event.preventDefault(); void verify(); }}>
    <p className="font-body text-body-md text-light-on-surface-variant">کد {count.format(length)} رقمی ارسال‌شده به <b dir="ltr">{phone}</b> را وارد کنید.</p>
    <label className="flex flex-col gap-1.5 font-label text-label-md">کد تأیید
      <input value={code} onChange={event => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={8} required className={field + " text-center tracking-[0.5em]"} autoFocus/>
    </label>
    {error && <p role="alert" className="form-error">{error}</p>}
    <button className="button" disabled={busy}>{busy ? "در حال بررسی…" : "ورود"}</button>
    <div className="flex flex-wrap items-center justify-between gap-gutter-sm font-label text-label-md">
      <button type="button" className="text-walnut-brand hover:underline" onClick={() => { setPhase("phone"); setError(""); }}>ویرایش شماره</button>
      <button type="button" className="text-walnut-brand hover:underline disabled:opacity-50" disabled={busy || wait > 0} onClick={() => void send()}>{wait ? `ارسال دوباره (${count.format(wait)})` : "ارسال دوباره کد"}</button>
    </div>
  </form>;
}
