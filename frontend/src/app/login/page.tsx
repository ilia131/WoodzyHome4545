import Link from "next/link";
import { CredentialsForm, LoginMethods, RouteGate } from "@/features/auth/customer-auth";
import { first } from "@/lib/catalog";
import { safeDestination } from "@/lib/redirect-path";
import type { Query } from "@/lib/types";
import { AuthCard } from "@/components/auth-card";

export const metadata = { title: "ورود", robots: { index: false, follow: false } };
// SMS-code sign-in stays off until WOODZY_OTP_LOGIN=1 (and Django SMS_BACKEND) are configured.
const otpLogin = process.env.WOODZY_OTP_LOGIN === "1";
export default async function Login({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const next = safeDestination(first(query.next));
  return <RouteGate guest destination={next}><AuthCard title="ورود به وودزی هوم" subtitle={otpLogin ? "با شماره موبایل وارد شوید یا حساب بسازید." : "با شماره موبایل و گذرواژه وارد حساب خود شوید."}>
    {(next === "/checkout" || next.startsWith("/checkout/")) && <p className="workspace-feedback">برای ادامه خرید و ثبت سفارش، ابتدا وارد حساب کاربری خود شوید.</p>}
    {query.registered === "1" && <p role="status" className="workspace-feedback">حساب ایجاد شد. وارد شوید.</p>}
    {otpLogin ? <LoginMethods next={next}/> : <CredentialsForm mode="login" next={next}/>}
    <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-sand-muted font-body text-body-md">
      <span className="text-light-on-surface-variant">حساب ندارید؟ <Link className="inline-link" href={"/register?next=" + encodeURIComponent(next)}>ثبت‌نام</Link></span>
      <Link className="inline-link" href="/forgot-password">فراموشی گذرواژه</Link>
    </div>
  </AuthCard></RouteGate>;
}
