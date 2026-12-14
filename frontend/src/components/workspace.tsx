export { Panel } from "@/shared/ui/panel";
import { DataTable, type Columns } from "@/shared/ui/data-table";
export { DataTable, value } from "@/shared/ui/data-table";
import Link from "next/link";
import { AccountIdentity, LogoutButton, RenewSessionButton } from "@/features/auth/customer-auth";
import { Icon } from "@/shared/ui/icon";
import type { ReactNode } from "react";
import { FieldInput, ValidatedMutation } from "./validated-form";
export { FieldInput } from "./validated-form";
import { mutate } from "@/app/account-actions";
import { PaymentSubmit } from "@/features/payment-submit";
import { LinkButton, PageShell } from "@/shared/ui/storefront";
import type { Field, OperationKey } from "@/features/operations";
import { BackendError, list, type Row } from "@/lib/private-api";
import { first, number } from "@/lib/catalog";
import type { Query } from "@/lib/types";

export type Nav = readonly (readonly [slug: string, label: string])[];
export function Feedback({ query }: { query: Query }) {
  const messages: Record<string, string> = {
    payment_conflict: "این سفارش در وضعیت فعلی قابل پرداخت نیست. وضعیت سفارش و مهلت پرداخت را بررسی کنید.",
    payment_unavailable: "نتیجه درخواست پرداخت مشخص نیست. پیش از تلاش مجدد، وضعیت تراکنش را بررسی کنید.",
    saved: "تغییرات ثبت شد.", registered: "حساب ساخته شد. اکنون وارد شوید.", "400": "اطلاعات فرم پذیرفته نشد. مقادیر را بررسی کنید.", "403": "مجوز انجام این عملیات را ندارید.", "404": "مورد درخواستی در دسترس نیست.", "409": "عملیات با وضعیت فعلی سازگار نیست. اطلاعات را دوباره بررسی کنید.", "429": "تعداد درخواست‌ها بیش از حد مجاز است.", "503": "این سرویس اکنون در دسترس نیست.", unavailable: "اتصال به سرویس برقرار نشد." };
  const key = first(query.feedback);
  return key ? <p className="workspace-feedback" role="status">{messages[key] ?? "درخواست انجام نشد."}</p> : null;
}
const navIcons: Record<string, string> = {
  auth: "login", recovery: "lock", dashboard: "dashboard", profile: "person", orders: "receipt_long", activity: "history",
  "custom-orders": "straighten", club: "loyalty",
  cart: "shopping_bag", details: "location_on", payment: "credit_card", result: "check_circle",
};

/** Checkout progress (design Stepper). */
function CheckoutSteps({ nav, section }: { nav: Nav; section: string }) {
  const current = Math.max(0, nav.findIndex(([slug]) => slug === section));
  return <ol className="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar" aria-label="مراحل خرید">
    {nav.map(([slug, text], index) => {
      const done = index < current;
      const active = index === current;
      const badge = <span className={`w-8 h-8 rounded-full flex items-center justify-center font-label text-label-md ${done ? "bg-success text-on-success" : active ? "bg-walnut-brand text-light-on-primary" : "bg-sand-cream text-light-on-surface-variant"}`}>
        {done ? <Icon name="check" className="text-title-sm"/> : number.format(index + 1)}
      </span>;
      const label = <span className={`font-label text-label-md ${active ? "text-light-on-surface" : "hidden xs:inline text-light-on-surface-variant"}`}>{text}</span>;
      return <li key={slug} className="flex items-center gap-gutter-sm shrink-0" aria-current={active ? "step" : undefined}>
        {done || slug === "cart" ? <Link href={"/checkout/" + slug} className="flex items-center gap-gutter-sm hover:opacity-80">{badge}{label}</Link> : <>{badge}{label}</>}
        {index < nav.length - 1 && <span className="w-4 sm:w-8 h-px bg-warm-taupe"/>}
      </li>;
    })}
  </ol>;
}

export function Workspace({ root, section, title, nav, children, query }: { root: string; section: string; title: string; nav: Nav; children: ReactNode; query: Query }) {
  if (root === "/checkout") {
    return <PageShell crumbs={section === "cart" ? [[title]] : [["سبد خرید", "/checkout/cart"], [title]]} title={title}>
      <CheckoutSteps nav={nav} section={section}/>
      <div className="flex flex-col gap-gutter-md min-w-0"><Feedback query={query}/>{children}</div>
    </PageShell>;
  }
  const link = "inline-flex items-center gap-gutter-sm px-3 py-2.5 rounded font-label text-label-lg shrink-0 transition-colors duration-state-change";
  return <PageShell crumbs={[["حساب کاربری", "/account/dashboard"], [title]]}>
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      <aside className="lg:col-span-3 min-w-0 bg-light-surface-container-lowest border border-warm-taupe rounded-md p-gutter-sm lg:p-gutter-md flex flex-col gap-gutter-md lg:sticky lg:top-40">
        <AccountIdentity/>
        <nav aria-label="منوی حساب" className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
          {nav.map(([slug, text]) => <Link key={slug} aria-current={section === slug ? "page" : undefined} href={root + "/" + slug}
            className={`${link} ${section === slug ? "bg-sand-cream text-walnut-brand" : "hover:bg-sand-cream/50"}`}>
            <Icon name={navIcons[slug] ?? "category"} className="text-title-md"/>{text}
          </Link>)}
          {section !== "auth" && <Link href="/favorites" className={`${link} hover:bg-sand-cream/50`}><Icon name="favorite" className="text-title-md"/>علاقه‌مندی‌ها</Link>}
          {section !== "auth" && <LogoutButton/>}
        </nav>
      </aside>
      <div className="lg:col-span-9 flex flex-col gap-gutter-lg min-w-0">
        <h1 className="font-headline text-headline-md text-light-on-surface">{title}</h1>
        <Feedback query={query}/>{children}
      </div>
    </div>
  </PageShell>;
}
export function ServiceIssue({ error }: { error: unknown }) {
  if (error instanceof BackendError && error.status === 401) return <div className="empty">برای دسترسی به اطلاعات حساب <Link href="/login" className="inline-link">وارد شوید</Link>. <RenewSessionButton/></div>;
  if (error instanceof BackendError && error.status === 403) return <p className="empty">حساب شما مجوز مشاهدهٔ این بخش را ندارد.</p>;
  if (error instanceof BackendError && error.status === 404) return <p className="empty">اطلاعات درخواستی پیدا نشد.</p>;
  return <p className="empty">اتصال به سرویس برقرار نشد. کمی بعد دوباره تلاش کنید.</p>;
}
export async function ApiTable({ endpoint, columns, actions, page = 1, route }: { endpoint: string; columns: Columns; actions?: (row: Row) => ReactNode; page?: number; route?: string }) {
  try {
    const { rows, next, previous } = await list(endpoint + (route ? (endpoint.includes("?") ? "&" : "?") + "page=" + page : ""));
    return <><DataTable rows={rows} columns={columns} actions={actions}/>{route && (next || previous) && <nav className="pagination" aria-label="صفحه‌بندی"><span>{number.format(page)}</span>{previous && <Link href={route + (route.includes("?") ? "&" : "?") + "page=" + (page - 1)}>صفحه قبل</Link>}{next && <Link href={route + (route.includes("?") ? "&" : "?") + "page=" + (page + 1)}>صفحه بعد</Link>}</nav>}</>;
  } catch (error) { return <ServiceIssue error={error}/>; }
}
export function MutationForm({ operation, id = "", returnTo, fields = [], label, expiresAt }: { operation: OperationKey; id?: string; returnTo: string; fields?: Field[]; label: string; expiresAt?: string }) {
  if (["profile", "password", "addAddress", "editAddress", "order"].includes(operation)) {
    return <ValidatedMutation operation={operation} id={id} returnTo={returnTo} fields={fields} label={label}/>;
  }
  return <form action={mutate.bind(null, operation, id, returnTo)} className={fields.some(f => f.type !== "hidden") ? "workspace-form" : "inline-form"}>{fields.map(field => <FieldInput field={field} key={field.name}/>)}{operation === "payment" || operation === "paymentGroup"
      ? <PaymentSubmit label={label} expiresAt={expiresAt}/>
      : <button className="button">{label}</button>}</form>;
}
export function ConnectionRequired() {
  return <div className="empty">برای استفاده از امکانات حساب، فروشگاه باید به بک‌اند متصل باشد.<LinkButton href="/products" secondary>مرور محصولات</LinkButton></div>;
}
