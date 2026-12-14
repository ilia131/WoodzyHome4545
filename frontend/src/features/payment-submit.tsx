"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

export function PaymentSubmit({
  label,
  expiresAt,
  disabled = false,
}: {
  label: string;
  expiresAt?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  const [expired, setExpired] = useState(Boolean(expiresAt));

  useEffect(() => {
    if (!expiresAt) {
      setExpired(false);
      return;
    }

    const deadline = Date.parse(expiresAt);

    const update = () => {
      setExpired(
        !Number.isFinite(deadline) ||
        Date.now() >= deadline
      );
    };

    update();

    const timer = window.setInterval(update, 500);

    return () => window.clearInterval(timer);
  }, [expiresAt]);

  return (
    <button
      type="submit"
      className="button"
      disabled={disabled || pending || expired}
      aria-busy={pending}
    >
      {expired
        ? "مهلت پرداخت به پایان رسیده"
        : pending
          ? "در حال بررسی پرداخت..."
          : label}
    </button>
  );
}
