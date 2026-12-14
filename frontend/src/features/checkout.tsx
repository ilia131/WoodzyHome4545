import { mutate } from "@/app/account-actions";
import { PaymentSubmit } from "@/features/payment-submit";
import { PaymentCountdown } from "@/features/payment-countdown";
import { CheckoutButton, EmptyCart, OrderSummary, ServerCartRow, StickyPayBar } from "@/features/cart/guest-cart";
import { Icon } from "@/shared/ui/icon";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { authorized, list, type Row } from "@/lib/private-api";
import { first, media, toman } from "@/lib/catalog";
import type { Query } from "@/lib/types";
import { DataTable, MutationForm, Panel, ServiceIssue, value } from "@/components/workspace";
import { LinkButton } from "@/components/storefront";
import { addressFields, paymentColumns, readPage } from "./customer";

export const checkoutNav = [["cart","سبد خرید"],["details","ثبت سفارش"],["payment","انتخاب پرداخت"],["result","نتیجه پرداخت"]] as const;

const availabilityLabels: Record<string, string> = { insufficient_stock: "موجودی کافی نیست", out_of_stock: "ناموجود", not_visible: "این کالا دیگر فروخته نمی‌شود" };

async function Cart({query}: {query: Query}) {
  const page = readPage(query);
  const cart = await authorized("cart/?page=" + page);
  if (!cart.count) return <EmptyCart/>;
  const subtotal = toman(String(cart.summary.subtotal));
  const canCheckout = cart.summary.available_item_count > 0;
  return <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start">
    <section className="lg:col-span-8 flex flex-col gap-gutter-sm">
      <ul className="bg-light-surface-container-lowest border border-warm-taupe rounded-md" aria-label="اقلام سبد خرید">
        {cart.results.map((row: Row) => <ServerCartRow key={String(row.id)} id={Number(row.id)} title={String(row.product_title ?? "کالای حذف‌شده")} quantity={Number(row.quantity)}
          available={row.availability === "available"} availabilityLabel={availabilityLabels[String(row.availability)]}
          total={row.line_total != null ? toman(String(row.line_total)) : undefined} unit={row.unit_price != null ? toman(String(row.unit_price)) : undefined}
          href={row.product_slug ? "/products/" + encodeURIComponent(String(row.product_slug)) : undefined} image={media(row.product_main_image ? String(row.product_main_image) : null)}/>)}
      </ul>
      {(cart.previous || cart.next) && <nav className="pagination" aria-label="صفحه‌بندی">{cart.previous && <Link href={"?page=" + (page - 1)}>صفحه قبل</Link>}<span aria-current="page">{page}</span>{cart.next && <Link href={"?page=" + (page + 1)}>صفحه بعد</Link>}</nav>}
    </section>
    <div className="lg:col-span-4">
      <OrderSummary total={subtotal} totalLabel="جمع قابل پرداخت (بدون ارسال)" rows={[
        { label: "تعداد کالاها", value: new Intl.NumberFormat("fa-IR").format(Number(cart.summary.quantity ?? 0)) },
        { label: "جمع کالاهای قابل خرید", value: subtotal },
        { label: "هزینه ارسال", value: "در مرحله بعد", tone: "muted" },
      ]}>{canCheckout ? <CheckoutButton/> : <p className="form-error">سبد شما کالای قابل سفارش ندارد.</p>}</OrderSummary>
    </div>
    {canCheckout && <StickyPayBar total={subtotal} href="/checkout/details"/>}
  </div>;
}
type Quote = { subtotal: string; discount_amount: string; shipping_amount: string | null; total_amount: string; coupon_code: string; coupon_description: string; coupon_error: string | null };

async function CheckoutDetails({ query }: { query: Query }) {
  const [cart, addresses] = await Promise.all([authorized("cart/"), list("addresses/?page_size=50")]);
  const requested = first(query.address);
  const chosen = addresses.rows.find(row => String(row.id) === requested) ?? addresses.rows.find(row => row.is_default) ?? addresses.rows[0];
  const couponInput = first(query.coupon).trim().slice(0, 32);
  const quoteParams = new URLSearchParams();
  if (chosen) quoteParams.set("address_id", String(chosen.id));
  if (couponInput) quoteParams.set("coupon_code", couponInput);
  const quote: Quote | null = await authorized("checkout/quote/?" + quoteParams).catch(() => null);
  const coupon = quote?.coupon_code ?? "";
  const link = (params: Record<string, string>) => "/checkout/details?" + new URLSearchParams({ ...(chosen ? { address: String(chosen.id) } : {}), ...(coupon ? { coupon } : {}), ...params });
  const discount = Number(quote?.discount_amount ?? 0);
  const rows: { label: string; value: string; tone?: "discount" | "muted" }[] = [
    ...cart.results.filter((row: Row) => row.availability === "available").map((row: Row) => ({ label: String(row.product_title) + " × " + new Intl.NumberFormat("fa-IR").format(Number(row.quantity)), value: toman(String(row.line_total)) })),
    ...(discount > 0 ? [{ label: "کد تخفیف " + coupon, value: "−" + toman(String(quote?.discount_amount)), tone: "discount" as const }] : []),
    { label: "هزینه ارسال", value: !quote || quote.shipping_amount === null ? "پس از انتخاب آدرس" : Number(quote.shipping_amount) ? toman(quote.shipping_amount) : "رایگان", tone: quote?.shipping_amount === null ? "muted" as const : undefined },
  ];
  return <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start">
    <div className="lg:col-span-8 flex flex-col gap-gutter-md">
      {cart.summary.available_item_count > 0 ? <>
        <Panel title="آدرس تحویل">
          {addresses.rows.length > 0 && <div role="radiogroup" aria-label="آدرس تحویل" className="flex flex-col gap-gutter-sm">
            {addresses.rows.map(row => {
              const selected = row.id === chosen?.id;
              return <Link key={String(row.id)} role="radio" aria-checked={selected} scroll={false} href={link({ address: String(row.id) })}
                className={`text-start p-gutter-md rounded border flex gap-gutter-md ${selected ? "border-walnut-brand bg-sand-cream/60" : "border-warm-taupe hover:bg-sand-cream/40"}`}>
                <Icon name="location_on" className="text-title-lg text-walnut-brand"/>
                <span className="flex flex-col gap-0.5"><span className="font-title text-title-sm">{row.label ? String(row.label) + " — " : ""}{String(row.recipient_name)}</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">{String(row.province)}، {String(row.city)}، {String(row.address_line)}</span></span>
              </Link>;
            })}
          </div>}
          <details open={!addresses.rows.length}><summary className="inline-flex items-center gap-2"><Icon name="add" className="text-title-md text-walnut-brand"/>افزودن آدرس تحویل جدید</summary>
            <MutationForm operation="addAddress" returnTo="/checkout/details" label="ذخیره آدرس" fields={addressFields({}, true)}/>
          </details>
        </Panel>
        <Panel title="کد تخفیف">
          <form action="/checkout/details" className="flex gap-gutter-sm">
            {chosen && <input type="hidden" name="address" value={String(chosen.id)}/>}
            <input name="coupon" defaultValue={couponInput} maxLength={32} dir="ltr" placeholder="کد تخفیف" aria-label="کد تخفیف" className="field-control flex-1 text-left"/>
            <button className="chips-button">اعمال</button>
          </form>
          {quote?.coupon_error && <p role="alert" className="form-error">{quote.coupon_error}</p>}
          {coupon && <p className="workspace-feedback flex flex-wrap items-center justify-between gap-2">کد «{coupon}» اعمال شد{quote?.coupon_description ? " — " + quote.coupon_description : ""}
            <Link className="inline-link" scroll={false} href={"/checkout/details?" + new URLSearchParams(chosen ? { address: String(chosen.id) } : {})}>حذف</Link></p>}
        </Panel>
        {chosen && <Panel title="ثبت سفارش"><MutationForm operation="order" returnTo="/checkout/details" label="ثبت سفارش" fields={[
          { name: "address_id", label: "", type: "hidden", value: String(chosen.id) },
          { name: "coupon_code", label: "", type: "hidden", value: coupon },
          { name: "checkout_key", label: "", type: "hidden", value: randomUUID() },
          { name: "notes", label: "توضیحات سفارش (اختیاری)", type: "textarea" },
        ]}/></Panel>}
      </> : <p className="empty">سبد شما کالای قابل سفارش ندارد.</p>}
    </div>
    <div className="lg:col-span-4">
      <OrderSummary total={toman(String(quote?.total_amount ?? cart.summary.subtotal))} rows={rows}>
        <Link href="/checkout/cart" className="inline-link">ویرایش سبد خرید</Link>
      </OrderSummary>
    </div>
  </div>;
}
const mockCheckout = process.env.WOODZY_TEST_PAYMENTS === "1";
const validId = (query: Query, field: string) => /^[1-9]\d{0,15}$/.test(first(query[field])) ? first(query[field]) : "";
async function PaymentSelection({ query }: { query: Query }) {
  const orderId = validId(query, "order");
  if (!orderId) return <Panel title="سفارش برای پرداخت"><LinkButton href="/account/orders">انتخاب از سفارش‌ها</LinkButton></Panel>;
  const order: Row = await authorized("orders/" + orderId + "/");
  return <Panel title={"پرداخت سفارش " + order.order_number}><p>{toman(String(order.total_amount))}</p>
    {order.status === "pending_payment" ? <MutationForm operation="payment" returnTo={"/checkout/payment?order=" + orderId} label="ادامه و پرداخت آنلاین" fields={[
      { name: "order_id", label: "", type: "hidden", value: orderId },
      { name: "idempotency_key", label: "", type: "hidden", value: randomUUID() },
      { name: "provider", label: "درگاه پرداخت", type: "select", options: [
        ["zibal", "پرداخت آنلاین با زیبال"],
        ...(mockCheckout ? [["mock", "درگاه آزمایشی"] as [string, string]] : []),
      ], value: "zibal" },
    ]}/> : <p>وضعیت سفارش: {value(order, "status")}</p>}</Panel>;
}
async function GroupPaymentResult({ groupId }: { groupId: string }) {
  const group = await authorized("payments/groups/" + groupId + "/");
  const payment = group.payment;
  const allocations = group.allocations ?? [];
  const status = String(payment?.status ?? "");

  const active = ["created", "pending", "processing"].includes(status);
  const cancellable = active || status === "expired";

  const locked = allocations.length > 0 &&
    allocations.every((row: Row) => row.is_locked === true);

  const canResumeGroup =
    status === "pending" &&
    locked &&
    Boolean(payment?.payment_url) &&
    Date.parse(String(group.expires_at)) > Date.now();

  const messages: Record<string, string> = {
    succeeded: "پرداخت تمامی سفارش‌های گروه با موفقیت انجام شد.",
    pending: "پرداخت هنوز تکمیل نشده است.",
    processing: "تراکنش در حال بررسی است. دوباره پرداخت نکنید.",
    failed: "پرداخت ناموفق بود.",
    cancelled: "پرداخت لغو شده است.",
    expired: "مهلت پرداخت به پایان رسیده است.",
    requires_review: "تراکنش نیازمند بررسی مالی است.",
    created: "درخواست پرداخت در حال آماده‌سازی است.",
  };

  return <Panel title="نتیجه پرداخت تجمیعی">
    <div className="group-payment-result" dir="rtl">
    <h3>{messages[status] ?? "وضعیت پرداخت را بررسی کنید."}</h3>

    <p>مبلغ کل: {toman(String(group.amount))}</p>

    {active && <PaymentCountdown expiresAt={String(group.expires_at)}/>}

    <div className="group-payment-allocations">
      {allocations.map((row: Row) => (
        <article className="group-payment-allocation" key={String(row.order)}>
          <span>سفارش {String(row.order)}</span>
          <strong>{toman(String(row.amount))}</strong>
          <Link className="inline-link" href={"/account/orders?id=" + row.order}>
            جزئیات سفارش
          </Link>
        </article>
      ))}
    </div>

    <div className="actions group-payment-actions">
      <LinkButton href={"/checkout/result?group=" + groupId}>
        بررسی دوباره وضعیت
      </LinkButton>

      {canResumeGroup && (
        <form action={mutate.bind(
          null,
          "paymentGroup",
          "",
          "/checkout/result?group=" + groupId
        )}>
          {allocations.map((row: Row) => (
            <input
              key={String(row.order)}
              type="hidden"
              name="order_ids"
              value={String(row.order)}
            />
          ))}
          <input type="hidden" name="provider"
            value={String(payment.provider)}/>
          <input type="hidden" name="idempotency_key"
            value={randomUUID()}/>
          <PaymentSubmit
            label="تکمیل پرداخت سفارش‌های گروه"
            expiresAt={String(group.expires_at)}
          />
        </form>
      )}

      {cancellable && locked && <details>
        <summary>انصراف از سفارش‌های گروه</summary>
        <p>
          با تأیید، سفارش‌های این گروه لغو می‌شوند.
          تراکنش بانکی احتمالی همچنان بررسی خواهد شد.
        </p>
        <MutationForm
          operation="cancelPaymentGroup"
          id={groupId}
          returnTo={"/checkout/result?group=" + groupId}
          label="تأیید لغو سفارش‌ها"
        />
      </details>}

      <LinkButton href="/account/orders">
        سفارش‌های من
      </LinkButton>

      <LinkButton href="/">
        ادامه خرید
      </LinkButton>
    </div>
    </div>
  </Panel>;
}

async function PaymentResult({ query }: { query: Query }) {
  const groupId = validId(query, "group");
  if (groupId) return await GroupPaymentResult({ groupId });

  const id = validId(query, "id");
  if (!id) return <Panel title="پیگیری پرداخت"><LinkButton href="/account/activity">تاریخچه پرداخت‌ها</LinkButton></Panel>;
  const payment: Row = await authorized("payments/" + id + "/status/");
  const paymentGroupId = String(payment.group_id ?? "");

  if (/^[1-9][0-9]{0,15}$/.test(paymentGroupId)) {
    return await GroupPaymentResult({ groupId: paymentGroupId });
  }

  const orderId = String(payment.order ?? "");
  const order = /^[1-9]\d{0,15}$/.test(orderId)
    ? await authorized("orders/" + orderId + "/")
    : null;
  const paymentStatus = String(payment.status);
  const canResume = order?.status === "pending_payment"
    && paymentStatus === "pending"
    && Date.parse(String(payment.expires_at)) > Date.now();
  const canRetry = order?.status === "pending_payment"
    && ["failed", "cancelled"].includes(paymentStatus);

  return <Panel title="وضعیت تأییدشده توسط فروشگاه"><DataTable rows={[payment]} columns={paymentColumns}/>
    {canResume && <PaymentCountdown expiresAt={String(payment.expires_at)}/>}
    <Link className="inline-link" href={"/checkout/result?id=" + id}>بررسی دوباره وضعیت</Link>
    {order && <div className="actions">
      {(canResume || canRetry) && (
        <MutationForm
          operation="payment"
          returnTo={"/checkout/result?id=" + id}
          label="تکمیل پرداخت سفارش"
          expiresAt={canResume ? String(payment.expires_at) : undefined}
          fields={[
            { name: "order_id", label: "", type: "hidden", value: orderId },
            { name: "idempotency_key", label: "", type: "hidden", value: randomUUID() },
            { name: "provider", label: "", type: "hidden", value: String(payment.provider) },
          ]}
        />
      )}
      {order.status === "pending_payment" &&
        ["pending", "failed", "cancelled", "expired"].includes(paymentStatus) &&
        <details>
          <summary>انصراف از سفارش</summary>
          <p>
            با تأیید، سفارش شما لغو می‌شود.
            تراکنش بانکی احتمالی همچنان بررسی خواهد شد.
          </p>
          <MutationForm
            operation="cancelOrder"
            id={orderId}
            returnTo={"/checkout/result?id=" + id}
            label="تأیید لغو سفارش"
          />
        </details>
      }

      <LinkButton href={"/account/orders?id=" + orderId}>
        مشاهده جزئیات سفارش
      </LinkButton>
      <LinkButton href="/account/orders">
        سایر سفارش‌های من
      </LinkButton>
      <LinkButton href="/">
        ادامه خرید
      </LinkButton>
    </div>}
    {paymentStatus === "processing" && <p>پرداخت در حال بررسی است. لطفاً تا مشخص شدن نتیجه دوباره پرداخت نکنید.</p>}
    {order?.status === "expired" && <p>مهلت پرداخت سفارش به پایان رسیده است. سفارش در تاریخچه شما محفوظ است.</p>}

    {mockCheckout && payment.provider === "mock" && ["pending","created","processing"].includes(String(payment.status)) && <MutationForm operation="simulate" id={id} returnTo={"/checkout/result?id=" + id} label="ارسال سناریوی آزمایشی" fields={[
      { name: "scenario", label: "سناریوی درگاه آزمایشی", type: "select", options: [["success","موفق"],["failure","ناموفق"],["cancel","لغو"],["timeout","اتمام مهلت"]], value: "success" },
    ]}/>}
  </Panel>;
}
export async function checkoutSection(section: string, query: Query) {
  try {
    switch (section) {
      case "cart": return await Cart({ query });
      case "details": return await CheckoutDetails({ query });
      case "payment": return await PaymentSelection({ query });
      case "result": return await PaymentResult({ query });
    }
  } catch (error) { return <ServiceIssue error={error}/>; }
}
