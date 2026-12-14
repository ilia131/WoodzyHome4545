import type { ReactNode } from "react";
import type { Row } from "@/lib/private-api";

const number = new Intl.NumberFormat("fa-IR");
export type Columns = [key: string, label: string][];
const status: Record<string, string> = { pending_payment: "در انتظار پرداخت", paid: "پرداخت‌شده", processing: "در حال آماده‌سازی", cancelled: "لغوشده", expired: "منقضی‌شده", completed: "تکمیل‌شده", succeeded: "موفق", failed: "ناموفق", pending: "در انتظار", requires_review: "نیاز به بررسی", available: "موجود", out_of_stock: "ناموجود", not_visible: "پنهان", insufficient_stock: "موجودی ناکافی" };
const currencies: Record<string, string> = { IRR: "ریال", IRT: "تومان" };
export function value(row: Row, key: string): string {
  const item = key.split(".").reduce<unknown>((current, part) => current && typeof current === "object" ? (current as Row)[part] : undefined, row);
  if (item == null || item === "") return "—";
  if (typeof item === "boolean") return item ? "بله" : "خیر";
  if (typeof item === "number") return number.format(item);
  if (typeof item === "string") {
    const field = key.split(".").pop() ?? key;
    if (/(^|_)(amount|total|subtotal|price)$/.test(field) && /^-?\d+(\.\d+)?$/.test(item)) return number.format(Number(item));
    if (field.endsWith("_at") && !Number.isNaN(Date.parse(item))) return new Date(item).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" });
    if (field === "currency") return currencies[item] ?? item;
    return status[item] ?? item;
  }
  return "—";
}
export function DataTable({ rows, columns, actions, caption }: { rows: Row[]; columns: Columns; actions?: (row: Row) => ReactNode; caption?: string }) {
  if (!rows.length) return <p className="empty">موردی برای نمایش وجود ندارد.</p>;
  return <div className="table-scroll" tabIndex={0}><table>
    {caption && <caption>{caption}</caption>}
    <thead><tr>{columns.map(([key, label]) => <th scope="col" key={key}>{label}</th>)}{actions && <th scope="col">عملیات</th>}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={String(row.id ?? index)}>{columns.map(([key]) => <td key={key}>{value(row, key)}</td>)}{actions && <td>{actions(row)}</td>}</tr>)}</tbody>
  </table></div>;
}
