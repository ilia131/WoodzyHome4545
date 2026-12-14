export function safeDestination(input: string | null | undefined, fallback = "/account/dashboard") {
  if (!input?.startsWith("/") || /[\\\x00-\x20\x7f]/.test(input) || input.startsWith("//")) return fallback;
  const url = new URL(input, "https://woodzy.invalid");
  if (url.origin !== "https://woodzy.invalid" || url.pathname.startsWith("//") || /^\/(login|register|forgot-password|reset-password|account\/auth)(\/|$)/.test(url.pathname)) return fallback;
  return url.pathname + url.search + url.hash;
}
