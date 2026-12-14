"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function PaymentCountdown({
  expiresAt,
}: {
  expiresAt: string;
}) {
  const router = useRouter();
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    const deadline = Date.parse(expiresAt);

    const update = () => {
      setRemaining(
        Number.isFinite(deadline)
          ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
          : 0
      );
    };

    update();

    const timer = window.setInterval(update, 1000);

    return () => window.clearInterval(timer);
  }, [expiresAt]);

  useEffect(() => {
    if (remaining === 0) {
      router.refresh();
    }
  }, [remaining, router]);

  if (remaining === null) return null;

  if (remaining === 0) {
    return (
      <p role="status" style={{ color: "#b91c1c" }}>
        مهلت پرداخت به پایان رسیده است.
        وضعیت سفارش در حال به‌روزرسانی است.
      </p>
    );
  }

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;

  return (
    <div
      dir="rtl"
      style={{
        padding: "16px",
        border: "1px solid #d97706",
        borderRadius: "12px",
        marginBlock: "16px",
      }}
    >
      <span>زمان باقی‌مانده برای پرداخت: </span>

      <strong dir="ltr">
        {String(minutes).padStart(2, "0")}:
        {String(seconds).padStart(2, "0")}
      </strong>
    </div>
  );
}
