import type { GuestLine } from "./state";

function isCartLine(value: unknown): value is GuestLine {
  if (!value || typeof value !== "object") return false;
  const line = value as Partial<GuestLine>;
  return typeof line.id === "number" && Number.isSafeInteger(line.id) && line.id > 0 &&
    typeof line.title === "string" && typeof line.slug === "string" && typeof line.quantity === "number" &&
    Number.isInteger(line.quantity) && line.quantity >= 1 && line.quantity <= 99 &&
    (line.key === undefined || (typeof line.key === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(line.key))) &&
    (line.unitPriceToman === undefined || (typeof line.unitPriceToman === "number" &&
      Number.isFinite(line.unitPriceToman) && line.unitPriceToman >= 0)) &&
    (line.image === undefined || (typeof line.image === "string" && line.image.length <= 500 && /^(\/(?!\/)|https?:\/\/)/.test(line.image)));
}

export function savedGuestLines(value: unknown): GuestLine[] {
  if (!Array.isArray(value)) return [];
  const lines = new Map<number, GuestLine>();
  for (const entry of value as unknown[]) {
    if (isCartLine(entry)) lines.set(entry.id, entry);
    if (lines.size === 100) break;
  }
  return [...lines.values()];
}
