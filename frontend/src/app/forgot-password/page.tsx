import Link from "next/link";
import { RouteGate } from "@/features/auth/customer-auth";
import { RecoveryForms, StoreFeedback } from "@/components/store-forms";
import { Panel } from "@/components/workspace";
import { first } from "@/lib/catalog";
import type { Query } from "@/lib/types";
export const metadata = { title: "بازیابی گذرواژه", robots: { index: false, follow: false } };
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <RouteGate guest><div className="container auth-screen"><Panel title="بازیابی گذرواژه">
    <StoreFeedback result={first((await searchParams).store)}/>
    <RecoveryForms authenticated={false} mode="recovery"/>
    <Link href="/reset-password">مرحله دیگر بازیابی</Link>{" · "}<Link href="/login">بازگشت به ورود</Link>
  </Panel></div></RouteGate>;
}
