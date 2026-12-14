"use server";

import { cookies } from "next/headers";
import { markDashboardChanged } from "@/lib/dashboard-revision";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { authorized, BackendError } from "@/lib/private-api";
import { backendFieldErrors, type FormResult } from "@/features/form-validation";
import { operations, type OperationKey } from "@/features/operations";

const routes = /^\/(?:account\/(?:auth|recovery|dashboard|profile|orders|activity|club|custom-orders)|checkout\/(?:cart|details|payment|result)|admin\/(?:overview|products|editor|categories|inventory|orders|customers|payments|custom-orders|settings))(?:\?[^#]*)?$/;
export async function mutate(op: OperationKey, id: string, returnTo: string, form: FormData): Promise<void> {
  await submitMutation(op, id, returnTo, form, false);
}

export async function mutateCustomer(op: OperationKey, id: string, returnTo: string, form: FormData): Promise<FormResult> {
  return submitMutation(op, id, returnTo, form, true);
}

async function submitMutation(op: OperationKey, id: string, returnTo: string, form: FormData, inline: boolean): Promise<FormResult> {
  if (!Object.hasOwn(operations, op) || !routes.test(returnTo) || (id && !/^\d{1,16}$/.test(id))) redirect("/");
  if (process.env.WOODZY_TEST_PAYMENTS !== "1" &&
    (op === "simulate" || ((op === "payment" || op === "paymentGroup") && form.get("provider") === "mock"))) {
    redirect("/checkout/payment?feedback=unavailable");
  }
  const operation: (typeof operations)[OperationKey] = operations[op];
  const integers = "integers" in operation ? operation.integers : [];
  const booleans = "booleans" in operation ? operation.booleans : [];
  const nullables: string[] = "nullables" in operation ? operation.nullables : [];
  const multipart = "multipart" in operation && operation.multipart;
  const json: Record<string, unknown> = {};
  const fileForm = new FormData();
  let outcome = "saved";
  let destination: string | undefined;
  try {
    for (const field of operation.fields) {
      if (op === "paymentGroup" && field === "order_ids") {
        const ids = form.getAll(field).map(String);

        if (
          ids.length < 2 ||
          ids.length > 20 ||
          new Set(ids).size !== ids.length ||
          ids.some(id => !/^[1-9][0-9]{0,15}$/.test(id))
        ) throw new BackendError(400);

        json[field] = ids;
        continue;
      }

      const raw = form.get(field);
      if (raw instanceof File) {
        if (raw.size > 5 * 1024 * 1024) throw new BackendError(400);
        if (multipart && raw.size > 0) fileForm.set(field, raw);
      } else if (booleans.includes(field)) {
        json[field] = raw === "true" || raw === "on";
        if (multipart) fileForm.set(field, String(json[field]));
      } else if (raw !== null && raw === "" && nullables.includes(field)) {
        json[field] = null;
        if (multipart) fileForm.set(field, "");
      } else if (raw !== null) {
        json[field] = integers.includes(field) && raw !== "" ? Number(raw) : raw;
        if (multipart) fileForm.set(field, raw);
      }
    }
    const attributionToken = op === "order"
      ? (await cookies()).get("woodzy_torob_attribution")?.value
      : undefined;
    const extraHeaders = attributionToken
      ? { "X-Woodzy-Torob-Attribution": attributionToken }
      : undefined;
    const result = await authorized(
      operation.path(id),
      operation.method,
      operation.method === "DELETE" ? undefined : multipart ? fileForm : json,
      undefined,
      extraHeaders,
    );
    const paymentResult = op === "paymentGroup"
      ? (result as { payment?: unknown })?.payment
      : result;

    if (
      (op === "payment" || op === "paymentGroup") &&
      paymentResult &&
      typeof paymentResult === "object" &&
      "payment_url" in paymentResult
    ) {
      const paymentUrl = (paymentResult as { payment_url?: unknown }).payment_url;
      const payment = paymentResult as {
        status?: unknown;
        expires_at?: unknown;
      };
      if (
        typeof paymentUrl === "string" &&
        paymentUrl.length > 0 &&
        payment.status === "pending" &&
        Date.parse(String(payment.expires_at)) > Date.now()
      ) {
        const target = new URL(paymentUrl);
        if (
          target.protocol !== "https:" ||
          target.host !== "gateway.zibal.ir" ||
          target.username ||
          target.password ||
          target.search ||
          target.hash ||
          !/^\/start\/\d+$/.test(target.pathname)
        ) throw new BackendError(502);
        destination = target.toString();
      }
    }
    if (["profile", "addAddress", "editAddress", "removeAddress", "order", "cancelOrder", "payment", "paymentGroup", "cancelPaymentGroup", "simulate", "addReview", "editReview", "removeReview"].includes(op)) await markDashboardChanged();
    if (!destination && "result" in operation) destination = operation.result(result);
  } catch (error) {
    outcome = error instanceof BackendError ? String(error.status) : "unavailable";
    if (inline && outcome !== "401") {
      if (error instanceof BackendError && outcome === "400") return backendFieldErrors(error.details, operation.fields);
      const isPayment = ["payment", "paymentGroup"].includes(op);
      return { error: outcome === "409" ? (
        isPayment
          ? "این سفارش در وضعیت فعلی قابل پرداخت نیست. ابتدا وضعیت پرداخت و مهلت سفارش را بررسی کنید."
          : "وضعیت یا موجودی تغییر کرده است. سبد را بررسی کنید."
      ) :
        outcome === "429" ? "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کنید." :
        outcome === "404" && op === "order" ? "آدرس انتخاب‌شده در دسترس نیست." :
        "درخواست انجام نشد. دوباره تلاش کنید." };
    }
  }
  if (outcome === "401") redirect("/login?next=" + encodeURIComponent(returnTo));
  if (destination) redirect(destination);
  const path = new URL(returnTo, "https://woodzy.invalid");
  const paymentOperation = ["payment", "paymentGroup"].includes(op);
  const feedback = paymentOperation && outcome === "409"
    ? "payment_conflict"
    : paymentOperation && ["unavailable", "502", "503"].includes(outcome)
      ? "payment_unavailable"
      : outcome;

  path.searchParams.set("feedback", feedback);
  revalidatePath(path.pathname);
  redirect(path.pathname + path.search);
}
