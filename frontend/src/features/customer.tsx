import { randomUUID } from "node:crypto";
import { GroupPayment } from "@/features/group-payment";
import { Dashboard } from "@/features/dashboard/dashboard";
import { dashboardRevision } from "@/lib/dashboard-revision";
import { orderColumns, paymentColumns } from "@/features/dashboard/columns";
export { orderColumns, paymentColumns } from "@/features/dashboard/columns";
import Link from "next/link";
import { RecoveryForms, StoreFeedback } from "@/components/store-forms";
import { CredentialsForm } from "@/features/auth/customer-auth";
import { ApiTable, DataTable, MutationForm, Panel, ServiceIssue, value } from "@/components/workspace";
import type { Field } from "./operations";
import { authorized, list, type Row } from "@/lib/private-api";
import { first, media, number, toman } from "@/lib/catalog";
import { Icon } from "@/shared/ui/icon";
import type { Query } from "@/lib/types";

export const accountNav = [["auth", "ورود و ثبت‌نام"], ["recovery", "بازیابی گذرواژه"], ["dashboard", "داشبورد"], ["profile", "پروفایل و آدرس‌ها"], ["orders", "سفارش‌ها"], ["custom-orders", "سفارش‌های اختصاصی"], ["club", "باشگاه همراهان"], ["activity", "پرداخت‌ها و دیدگاه‌ها"]] as const;

export function AuthForms({ query }: { query: Query }) {
  return <>
    <Panel title="ورود"><CredentialsForm mode="login" next={first(query.next)}/>
      <Link href="/forgot-password">گذرواژه را فراموش کرده‌اید؟</Link></Panel>
    <Panel title="ثبت‌نام"><CredentialsForm mode="register" next={first(query.next)}/></Panel>
  </>;
}
export async function Recovery({ query }: { query: Query }) {
  let loggedIn = false;
  try { await authorized("auth/me/"); loggedIn = true; } catch {}
  return <Panel title="گذرواژه حساب"><StoreFeedback result={first(query.store)}/><RecoveryForms authenticated={loggedIn}/>{loggedIn ? <MutationForm operation="password" returnTo="/account/recovery" label="تغییر گذرواژه" fields={[
    { name: "old_password", label: "گذرواژه فعلی", type: "password", required: true },
    { name: "password", label: "گذرواژه جدید", type: "password", required: true },
  ]}/> : <Link href="/account/auth" className="inline-link">ورود به حساب</Link>}</Panel>;
}
export const addressFields = (row: Row = {}, checkout = false): Field[] => [
  { name: "label", label: "عنوان آدرس" }, { name: "recipient_name", label: checkout ? "نام و نام خانوادگی گیرنده" : "گیرنده", required: true },
  { name: "recipient_phone", label: checkout ? "شماره موبایل" : "شماره گیرنده", type: "tel", required: true }, { name: "province", label: "استان", required: true },
  { name: "city", label: "شهر", required: true }, { name: "postal_code", label: "کد پستی", required: true },
  { name: "address_line", label: checkout ? "آدرس کامل" : "نشانی", type: "textarea", required: true }, { name: "is_default", label: "آدرس پیش‌فرض", type: "checkbox" },
].map(f => ({ ...f, value: row[f.name] as string | boolean | undefined })) as Field[];
export async function Profile({ query }: { query: Query }) {
  const page = readPage(query);
  const [person, addresses] = await Promise.all([authorized("auth/me/"), list("addresses/?page=" + page)]);
  return <><Panel title="مشخصات حساب"><p dir="ltr">{person.phone}</p><MutationForm operation="profile" returnTo="/account/profile" label="ذخیره مشخصات" fields={[
    { name: "first_name", label: "نام", value: person.first_name }, { name: "last_name", label: "نام خانوادگی", value: person.last_name },
    { name: "email", label: "ایمیل", type: "email", value: person.email },
  ]}/></Panel><Panel title="آدرس‌ها">
    {addresses.rows.map(a => <details key={String(a.id)}><summary>{String(a.label || a.city)} · {String(a.address_line)} {Boolean(a.is_default) && " (پیش‌فرض)"}</summary>
      <MutationForm operation="editAddress" id={String(a.id)} returnTo="/account/profile" label="ذخیره آدرس" fields={addressFields(a)}/>
      <MutationForm operation="removeAddress" id={String(a.id)} returnTo="/account/profile" label="حذف آدرس"/></details>)}
    {(addresses.previous || addresses.next) && <nav className="pagination" aria-label="صفحه‌بندی آدرس‌ها">
      {addresses.previous && <Link href={"?page=" + (page - 1)}>صفحه قبل</Link>}
      {addresses.next && <Link href={"?page=" + (page + 1)}>صفحه بعد</Link>}
    </nav>}<h3 id="addresses">آدرس جدید</h3><MutationForm operation="addAddress" returnTo="/account/profile" label="ثبت آدرس" fields={addressFields()}/>
  </Panel></>;
}
export async function Orders({ query }: { query: Query }) {
  const id = first(query.id);
  if (!/^\d+$/.test(id)) {
    const page = readPage(query);
    const orders = await list("orders/?page=" + page);

    const payable = orders.rows
      .filter(order =>
        order.status === "pending_payment" &&
        order.currency === "IRR" &&
        Number(order.total_amount) > 0
      )
      .map(order => ({
        id: String(order.id),
        number: String(order.order_number),
        amount: String(order.total_amount),
      }));

    return <>
      <GroupPayment
        orders={payable}
        idempotencyKey={randomUUID()}
      />

      <Panel title="سفارش‌های من">
        <ApiTable
          endpoint="orders/"
          columns={orderColumns}
          page={page}
          route="/account/orders"
          actions={order => <>
            <Link
              className="inline-link"
              href={"/account/orders?id=" + order.id}
            >
              جزئیات
            </Link>

            {order.status === "pending_payment" &&
              <Link
                className="button"
                href={"/checkout/payment?order=" + order.id}
              >
                پرداخت مستقل
              </Link>
            }
          </>}
        />
      </Panel>
    </>;
  }
  const order = await authorized("orders/" + id + "/");
  const timeline = (order.timeline ?? []) as { key: string; done: boolean; at: string | null }[];
  const items = (order.items ?? []) as Row[];
  const amount = (key: string) => toman(String(order[key] ?? 0));
  return <>
    <Panel title={"سفارش " + order.order_number}>
      <div className="flex flex-wrap items-center gap-gutter-sm font-body text-body-sm text-light-on-surface-variant">
        <span className="rounded-full bg-sand-cream px-2.5 py-1 font-label text-label-sm text-walnut-brand">{value(order, "status")}</span>
        <span>{value(order, "created_at")}</span>
        {Boolean(order.tracking_code) && <span>کد رهگیری مرسوله: <b dir="ltr" className="text-light-on-surface">{String(order.tracking_code)}</b></span>}
      </div>
      {timeline.length > 0 && <ol className="grid grid-cols-1 sm:grid-cols-5 gap-gutter-sm" aria-label="پیگیری سفارش">
        {timeline.map(step => <li key={step.key} className={`flex sm:flex-col items-center sm:items-start gap-gutter-sm rounded border p-gutter-sm ${step.done ? "border-success/40 bg-success/10" : "border-sand-muted"}`}>
          <span className={`w-8 h-8 rounded-full flex items-center justify-center ${step.done ? "bg-success text-on-success" : "bg-sand-cream text-light-on-surface-variant"}`}><Icon name={timelineIcons[step.key] ?? "check"} className="text-title-sm"/></span>
          <span className="flex flex-col"><span className="font-label text-label-md text-light-on-surface">{timelineLabels[step.key] ?? step.key}</span>
            {step.at && <span className="font-body text-body-sm text-light-on-surface-variant">{new Date(step.at).toLocaleDateString("fa-IR", { dateStyle: "medium" })}</span>}</span>
        </li>)}
      </ol>}
      <ul className="flex flex-col divide-y divide-sand-muted">
        {items.map(item => <li key={String(item.id)} className="flex items-center gap-gutter-md py-gutter-sm">
          <span className="relative block w-16 h-16 rounded overflow-hidden bg-sand-cream shrink-0">{item.product_main_image ? <img src={media(String(item.product_main_image)) ?? ""} alt="" className="w-full h-full object-cover"/> : null}</span>
          <span className="flex-1 min-w-0 flex flex-col">{item.product_slug ? <Link className="font-title text-title-sm hover:text-walnut-brand" href={"/products/" + encodeURIComponent(String(item.product_slug))}>{String(item.product_title)}</Link> : <span className="font-title text-title-sm">{String(item.product_title)}</span>}
            <span className="font-body text-body-sm text-light-on-surface-variant">{new Intl.NumberFormat("fa-IR").format(Number(item.quantity))} عدد</span></span>
          <span className="font-title text-title-sm text-walnut-brand tabular-nums">{toman(String(item.line_total))}</span>
        </li>)}
      </ul>
      <dl className="flex flex-col gap-1.5 border-t border-sand-muted pt-gutter-sm font-body text-body-md">
        <div className="flex justify-between"><dt className="text-light-on-surface-variant">جمع کالاها</dt><dd className="tabular-nums">{amount("subtotal")}</dd></div>
        {Number(order.discount_amount) > 0 && <div className="flex justify-between"><dt className="text-light-on-surface-variant">تخفیف {String(order.coupon_code ?? "")}</dt><dd className="tabular-nums text-discount-badge">−{amount("discount_amount")}</dd></div>}
        <div className="flex justify-between"><dt className="text-light-on-surface-variant">هزینه ارسال</dt><dd className="tabular-nums">{Number(order.shipping_amount) ? amount("shipping_amount") : "رایگان"}</dd></div>
        <div className="flex justify-between font-title text-title-md"><dt>مبلغ کل</dt><dd className="tabular-nums text-walnut-brand">{amount("total_amount")}</dd></div>
      </dl>
      {Boolean(order.notes) && <p>توضیحات سفارش: {String(order.notes)}</p>}
      <p>{value(order,"shipping_address_snapshot.city")} · {value(order,"shipping_address_snapshot.address_line")}</p>
      {order.status === "pending_payment" && <div className="actions"><Link className="button" href={"/checkout/payment?order=" + id}>پرداخت</Link><MutationForm operation="cancelOrder" id={id} returnTo={"/account/orders?id=" + id} label="لغو سفارش"/></div>}
    </Panel>
  </>;
}
const timelineLabels: Record<string, string> = { placed: "ثبت سفارش", paid: "پرداخت", workshop: "آماده‌سازی در کارگاه", shipped: "ارسال شده", delivered: "تحویل شده" };
const timelineIcons: Record<string, string> = { placed: "receipt_long", paid: "payments", workshop: "handyman", shipped: "local_shipping", delivered: "inventory_2" };

const stageLabels: Record<string, string> = { submitted: "ثبت درخواست", reviewing: "بررسی کارشناس", design: "ارسال طرح", awaiting_deposit: "در انتظار پیش‌پرداخت", in_production: "ساخت در کارگاه", shipped: "ارسال شده", closed: "تحویل / بسته شده", rejected: "امکان ساخت ندارد" };
const stageOrder = ["submitted", "reviewing", "design", "awaiting_deposit", "in_production", "shipped", "closed"];

export async function CustomOrders({ query }: { query: Query }) {
  const page = readPage(query);
  const data = await list("custom-orders/?page=" + page);
  if (!data.rows.length) return <div className="empty">هنوز درخواست ساخت اختصاصی ثبت نکرده‌اید.<Link className="button" href="/custom-order">ثبت درخواست ساخت</Link></div>;
  return <>{data.rows.map(row => {
    const stage = String(row.stage);
    const position = stageOrder.indexOf(stage);
    const quote = row.quote_min ? (row.quote_max && row.quote_max !== row.quote_min ? toman(String(row.quote_min)) + " تا " + toman(String(row.quote_max)) : toman(String(row.quote_min))) : null;
    return <Panel key={String(row.id)} title={String(row.product_type) + " — درخواست #" + new Intl.NumberFormat("fa-IR").format(Number(row.id))}>
      <p>{[row.wood, row.finish].map(String).join(" • ")} • <span dir="ltr">{[row.width_cm, row.depth_cm, row.height_cm].map(n => new Intl.NumberFormat("fa-IR").format(Number(n))).join(" × ")}</span> سانتی‌متر • {new Intl.NumberFormat("fa-IR").format(Number(row.quantity))} عدد</p>
      {stage === "rejected" ? <p className="form-error">{stageLabels[stage]}</p> : <>
        <div className="h-2 rounded-full bg-sand-cream overflow-hidden"><div className="h-full bg-walnut-brand" style={{ width: `${Math.round(((Math.max(0, position) + 1) / stageOrder.length) * 100)}%` }}/></div>
        <p className="font-label text-label-md text-walnut-brand">{stageLabels[stage] ?? stage}</p>
      </>}
      {quote && <p>برآورد هزینه: <b className="text-light-on-surface">{quote}</b></p>}
      {Boolean(row.customer_note) && <p className="workspace-feedback">{String(row.customer_note)}</p>}
    </Panel>;
  })}
  {(data.previous || data.next) && <nav className="pagination" aria-label="صفحه‌بندی">{data.previous && <Link href={"?page=" + (page - 1)}>صفحه قبل</Link>}{data.next && <Link href={"?page=" + (page + 1)}>صفحه بعد</Link>}</nav>}</>;
}

export async function Club() {
  const data = await authorized("club/");
  const level = data.level as { name: string; perks: string } | null;
  const next = data.next_level as { name: string; min_points: number } | null;
  const levels = (data.levels ?? []) as { id: number; name: string; min_points: number; perks: string }[];
  const target = next?.min_points ?? Math.max(1, Number(data.points));
  const progress = Math.min(100, Math.round((Number(data.points) / target) * 100));
  return <>
    <Panel title="امتیاز شما">
      <div className="flex items-center justify-between font-body text-body-md"><span>سطح <b className="text-light-on-surface">{level?.name ?? "—"}</b></span><span className="tabular-nums">{new Intl.NumberFormat("fa-IR").format(Number(data.points))} امتیاز</span></div>
      <div className="h-2 rounded-full bg-sand-cream overflow-hidden"><div className="h-full bg-walnut-brand" style={{ width: progress + "%" }}/></div>
      <p>{next ? `${new Intl.NumberFormat("fa-IR").format(Number(data.points_to_next))} امتیاز تا سطح ${next.name}` : "بالاترین سطح را دارید."}</p>
      <p>به ازای هر {toman(String(data.point_unit))} خرید پرداخت‌شده، یک امتیاز می‌گیرید.</p>
    </Panel>
    {levels.length > 0 && <Panel title="سطح‌های باشگاه"><ul className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
      {levels.map(item => <li key={item.id} className={`rounded border p-gutter-md flex flex-col gap-1 ${item.name === level?.name ? "border-walnut-brand bg-sand-cream/60" : "border-sand-muted"}`}>
        <span className="font-title text-title-md">{item.name}</span><span className="font-body text-body-sm text-light-on-surface-variant">از {new Intl.NumberFormat("fa-IR").format(item.min_points)} امتیاز</span>
        {item.perks && <span className="font-body text-body-sm">{item.perks}</span>}
      </li>)}
    </ul></Panel>}
  </>;
}

const reviewFields = (r: Row = {}): Field[] => [{ name: "title", label: "عنوان", value: String(r.title ?? ""), required: true },
  { name: "rating", label: "امتیاز", type: "select", options: [1,2,3,4,5].map(n => [String(n), number.format(n)]), value: Number(r.rating || 5) },
  { name: "comment", label: "دیدگاه", type: "textarea", value: String(r.comment ?? ""), required: true }];
export async function Activity({ query }: { query: Query }) {
  const productId = first(query.product);
  return <><Panel title="پرداخت‌ها"><ApiTable endpoint="payments/" columns={paymentColumns} page={readPage(query)} route="/account/activity" actions={row => <Link href={"/checkout/result?id=" + row.id}>جزئیات</Link>}/></Panel>
    <Panel title="دیدگاه‌های من">
      <ApiTable endpoint="dashboard/reviews/" columns={[["title","عنوان"],["rating","امتیاز"],["is_approved","تأیید شده"]]} actions={row => <details><summary>ویرایش</summary><MutationForm operation="editReview" id={String(row.id)} returnTo="/account/activity" label="ذخیره" fields={reviewFields(row)}/><MutationForm operation="removeReview" id={String(row.id)} returnTo="/account/activity" label="حذف"/></details>}/>
      {/^[1-9]\d*$/.test(productId) && <MutationForm operation="addReview" id={productId} returnTo="/account/activity" fields={reviewFields()} label="ثبت دیدگاه"/>}
    </Panel></>;
}
export const readPage = (query: Query) => Math.min(100000, Math.max(1, parseInt(first(query.page), 10) || 1));
export async function customerSection(section: string, query: Query) {
  try {
    switch (section) {
      case "auth": return <AuthForms query={query}/>;
      case "recovery": return await Recovery({ query });
      case "dashboard": return <Dashboard version={await dashboardRevision()}/>;
      case "profile": return await Profile({ query });
      case "orders": return await Orders({ query });
      case "activity": return await Activity({ query });
      case "custom-orders": return await CustomOrders({ query });
      case "club": return await Club();
    }
  } catch (error) { return <ServiceIssue error={error}/>; }
}
