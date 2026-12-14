"use client";

import { useState } from "react";
import { PaymentSubmit } from "@/features/payment-submit";
import { mutate } from "@/app/account-actions";

type PayableOrder = {
  id: string;
  number: string;
  amount: string;
};

export function GroupPayment({
  orders,
  idempotencyKey,
}: {
  orders: PayableOrder[];
  idempotencyKey: string;
}) {
  const [selected, setSelected] = useState<string[]>([]);

  const total = orders
    .filter(order => selected.includes(order.id))
    .reduce((sum, order) => sum + Number(order.amount), 0);

  const format = (amount: number) =>
    new Intl.NumberFormat("fa-IR").format(amount / 10) + " تومان";

  if (orders.length < 2) return null;

  return (
    <section dir="rtl" className="panel group-payment-panel">
      <h3>پرداخت هم‌زمان سفارش‌ها</h3>

      <p>
        سفارش‌های پرداخت‌نشده موردنظر را انتخاب کنید.
      </p>

      <form
        action={mutate.bind(
          null,
          "paymentGroup",
          "",
          "/account/orders"
        )}
      >
        <input
          type="hidden"
          name="provider"
          value="zibal"
        />

        <input
          type="hidden"
          name="idempotency_key"
          value={idempotencyKey}
        />

        {orders.map(order => (
          <label
            key={order.id}
            className="group-payment-order"
          >
            <input
              type="checkbox"
              name="order_ids"
              value={order.id}
              checked={selected.includes(order.id)}
              disabled={
                selected.length >= 20 &&
                !selected.includes(order.id)
              }
              onChange={event => {
                setSelected(previous =>
                  event.target.checked
                    ? [...previous, order.id]
                    : previous.filter(id => id !== order.id)
                );
              }}
            />

            <span className="group-payment-number">سفارش {order.number}</span>

            <strong className="group-payment-amount">
              {format(Number(order.amount))}
            </strong>
          </label>
        ))}

        <p>
          تعداد سفارش‌های انتخاب‌شده:
          {" "}
          {selected.length.toLocaleString("fa-IR")}
        </p>

        <h3 className="group-payment-total">مبلغ قابل پرداخت: {format(total)}</h3>

        <PaymentSubmit
          label="پرداخت تجمیعی سفارش‌ها"
          disabled={selected.length < 2}
        />
      </form>
    </section>
  );
}
