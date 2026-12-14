"use client";

import { useEffect, useState } from "react";

const digits = (value: number) => new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2 }).format(value);

/** hh:mm:ss until `endsAt` (campaign end). Renders nothing once it has passed. */
export function Countdown({ endsAt, className = "" }: { endsAt: string; className?: string }) {
  const end = Date.parse(endsAt);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  if (now === null || Number.isNaN(end)) return <span className={className} aria-hidden="true">&nbsp;</span>;
  const left = Math.max(0, Math.floor((end - now) / 1000));
  if (!left) return null;
  const hours = Math.floor(left / 3600), minutes = Math.floor((left % 3600) / 60), seconds = left % 60;
  return <span className={"tabular-nums " + className} dir="ltr" role="timer" aria-label="زمان باقی‌مانده">
    {digits(hours)}:{digits(minutes)}:{digits(seconds)}
  </span>;
}
