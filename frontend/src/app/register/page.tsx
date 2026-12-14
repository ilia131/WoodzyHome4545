import Link from "next/link";
import { CredentialsForm, RouteGate } from "@/features/auth/customer-auth";
import { first } from "@/lib/catalog";
import { safeDestination } from "@/lib/redirect-path";
import type { Query } from "@/lib/types";
import { AuthCard } from "@/components/auth-card";

export const metadata = { title: "ثبت‌نام", robots: { index: false, follow: false } };
export default async function Register({ searchParams }: { searchParams: Promise<Query> }) {
  const next = safeDestination(first((await searchParams).next));
  return <RouteGate guest destination={next}><AuthCard title="ساخت حساب وودزی هوم" subtitle="عضو باشگاه همراهان شوید و سفارش‌هایتان را یک‌جا پیگیری کنید.">
    <CredentialsForm mode="register" next={next}/>
    <p className="pt-gutter-sm border-t border-sand-muted font-body text-body-md text-light-on-surface-variant">حساب دارید؟ <Link className="inline-link" href={"/login?next=" + encodeURIComponent(next)}>ورود</Link></p>
  </AuthCard></RouteGate>;
}
