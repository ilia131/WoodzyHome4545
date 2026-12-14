import { cache } from "react";
import { cookies } from "next/headers";
import { showcaseCategories, showcaseProducts } from "./showcase";
import type { Article, Category, ClubLevel, Listing, Product, Query, Review, SEOMetadata } from "./types";
import { showcaseArticles } from "@/content/journal";

const apiBase = process.env.DJANGO_API_URL?.replace(/\/+$/, "");
export const demo = !apiBase && process.env.NODE_ENV !== "production" && process.env.WOODZY_SHOWCASE === "1";
export const first = (value?: string | string[]) => Array.isArray(value) ? value[0] ?? "" : value ?? "";
export const normalize = (s: string) => s.replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ").replace(/\s+/g, " ").trim().toLocaleLowerCase("fa");
export const number = new Intl.NumberFormat("fa-IR");
export const priceInToman = (price: string) => Number(price) / (demo || (process.env.STORE_CURRENCY ?? "IRR") === "IRR" ? 10 : 1);
export const toman = (price: string) => number.format(priceInToman(price)) + " تومان";

export async function api(path: string, init?: RequestInit): Promise<Response> {
  if (!apiBase) throw new Error("Django API is not configured.");
  return fetch(apiBase + "/" + path, { ...init, cache: init?.cache ?? "no-store", signal: init?.signal ?? AbortSignal.timeout(6000) });
}

async function readData<T>(response: Response): Promise<T | null> {
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("خطا در دریافت اطلاعات فروشگاه (" + response.status + ")");
  return response.json() as Promise<T>;
}

async function data<T>(path: string): Promise<T | null> {
  return readData<T>(await api(path));
}

async function publicData<T>(path: string): Promise<T | null> {
  return readData<T>(await api(path, { cache: "force-cache", next: { revalidate: 30 } }));
}

async function personalData<T>(path: string): Promise<T | null> {
  const access = (await cookies()).get("woodzy-access")?.value;
  if (!access) return data<T>(path);
  const response = await api(path, { headers: { Authorization: "Bearer " + access } });
  if (response.status === 401) return data<T>(path);
  return readData<T>(response);
}

export async function favoriteIds(ids: number[]) {
  const jar = await cookies();
  if (demo) return new Set((jar.get("woodzy-demo-favorites")?.value ?? "").split(",").filter(Boolean).map(Number));
  const access = jar.get("woodzy-access")?.value;
  if (!access || !ids.length) return new Set<number>();
  const response = await api("favorites/status/?" + new URLSearchParams({ ids: ids.join(",") }), {
    headers: { Authorization: "Bearer " + access },
  });
  if (response.status === 401) return new Set<number>();
  if (!response.ok) throw new Error("دریافت وضعیت علاقه‌مندی‌ها امکان‌پذیر نبود.");
  const result: { ids: number[] } = await response.json();
  return new Set(result.ids);
}

export async function recentSearches() {
  if (demo) return [];
  const access = (await cookies()).get("woodzy-access")?.value;
  if (!access) return [];
  const response = await api("search/recent/?page_size=8", { headers: { Authorization: "Bearer " + access } });
  if (response.status === 401) return [];
  if (!response.ok) throw new Error("دریافت جست‌وجوهای اخیر امکان‌پذیر نبود.");
  const result: Listing<{ term: string }> = await response.json();
  return result.results;
}

export async function popularSearches() {
  if (demo) return [];
  return (await publicData<Listing<{ term: string; count: number }>>("search/popular/?page_size=8"))?.results ?? [];
}

export function media(url: string | null) {
  if (!url || !apiBase) return url;
  // Order items store the bare storage name (e.g. "products/x.jpg"); resolve it under /media/.
  if (!/^(https?:)?\/\//.test(url) && !url.startsWith("/")) url = "/media/" + url;
  const resolved = new URL(url, apiBase);
  if (!["http:", "https:"].includes(resolved.protocol)) return null;
  const browserMedia = process.env.DJANGO_MEDIA_URL?.replace(/\/+$/, "");
  if (browserMedia && resolved.origin === new URL(apiBase).origin && resolved.pathname.startsWith("/media/")) {
    return browserMedia + resolved.pathname.slice("/media".length) + resolved.search;
  }
  return resolved.href;
}
const productMedia = (p: Product): Product => ({
  ...p, main_image: media(p.main_image),
  gallery: p.gallery.flatMap(image => {
    const url = media(image.image);
    return url ? [{ ...image, image: url }] : [];
  }),
});

export const categories = cache(async (): Promise<Category[]> => {
  if (demo) return showcaseCategories;
  const list: Category[] = [];
  let page = 1;
  while (true) {
    const batch = await publicData<Listing<Category>>("categories/?page=" + page);
    if (!batch) return list;
    list.push(...batch.results.map(c => ({ ...c, image: media(c.image) })));
    if (!batch.next) return list;
    page += 1;
  }
});
export const category = cache(async (slug: string, filtered = false): Promise<Category | undefined> => {
  const target = slug === "living" ? process.env.LIVING_CATEGORY_SLUG || slug : slug;
  if (demo) return showcaseCategories.find(c => c.slug === target);
  const found = await publicData<Category>("categories/" + encodeURIComponent(target) + "/" + (filtered ? "?filtered=1" : ""));
  if (found) return { ...found, image: media(found.image) };
  if (slug === "living") {
    const alias = (await categories()).find(c => c.name === "نشیمن" && c.slug !== target);
    if (alias) return category(alias.slug, filtered);
  }

});
export async function categoryChildren(slug: string) {
  const group = await category(slug);
  if (!group) return [];
  if (demo) return showcaseCategories.filter(c => c.parent === group.id);
  return (await publicData<Listing<Category>>("categories/" + encodeURIComponent(group.slug) + "/children/?page_size=100"))?.results ?? [];
}
export async function suggestedCategories() {
  if (demo) return showcaseCategories.slice(0, 6);
  return (await personalData<Listing<Category>>("categories/suggested/?page_size=6"))?.results.map(c => ({ ...c, image: media(c.image) })) ?? [];
}
export const product = cache(async (slug: string) => {
  if (demo) return showcaseProducts.find(p => p.slug === slug) ?? null;
  const found = await personalData<Product>("products/" + encodeURIComponent(slug) + "/");
  return found ? productMedia(found) : null;
});

const allowed = ["category", "q", "ordering", "in_stock", "on_sale", "wood_type", "min_price", "max_price", "page"] as const;
export const woodTypes = ["راش", "گردو", "بلوط", "ام‌دی‌اف روکش‌دار"] as const;
/** Preset price ranges of the filter panel, in toman ("min-max", either side may be empty). */
export const priceRanges = [
  ["", "همه قیمت‌ها"], ["-10000000", "تا ۱۰ میلیون تومان"], ["10000000-30000000", "۱۰ تا ۳۰ میلیون تومان"],
  ["30000000-60000000", "۳۰ تا ۶۰ میلیون تومان"], ["60000000-", "بالای ۶۰ میلیون تومان"],
] as const;
const storeUnitsPerToman = () => demo || (process.env.STORE_CURRENCY ?? "IRR") === "IRR" ? 10 : 1;
export function queryParams(query: Query) {
  const params = new URLSearchParams();
  for (const key of allowed) {
    const raw = query[key];
    const value = key === "wood_type" && Array.isArray(raw) ? raw.map(item => item.trim()).filter(Boolean).join(",") : first(raw).trim();
    if (value) params.set(key, value);
  }
  const range = first(query.price_range).trim();
  const match = /^(\d{0,12})-(\d{0,12})$/.exec(range);
  if (match && priceRanges.some(([value]) => value === range)) {
    if (match[1]) params.set("min_price", String(Number(match[1]) * storeUnitsPerToman()));
    if (match[2]) params.set("max_price", String(Number(match[2]) * storeUnitsPerToman()));
  }
  return params;
}
function paginate(items: Product[], page: number): Listing<Product> {
  const size = 6;
  return { count: items.length, results: items.slice((page - 1) * size, page * size),
    previous: page > 1 ? String(page - 1) : null, next: page * size < items.length ? String(page + 1) : null };
}
export async function products(query: Query = {}, search = false): Promise<Listing<Product>> {
  const params = queryParams(query);
  const phrase = normalize(params.get("q") ?? "");
  const page = Math.max(1, parseInt(params.get("page") ?? "1", 10) || 1);
  const empty = paginate([], 1);
  if (search && (phrase.length < 2 || phrase.length > 120 || !/[\p{L}\p{N}]/u.test(phrase))) return empty;
  if (!demo) {
    const list = await (search ? personalData<Listing<Product>>("search/products/?" + params) : publicData<Listing<Product>>("products/?" + params));
    return list ? { ...list, results: list.results.map(productMedia) } : empty;
  }
  const slug = params.get("category");
  const parent = showcaseCategories.find(c => c.slug === slug)?.id;
  const allowedCategories = showcaseCategories.filter(c => c.slug === slug || c.parent === parent).map(c => c.slug);
  const result = showcaseProducts.filter(p =>
    (!slug || allowedCategories.includes(p.category)) &&
    (!search || normalize([p.title, p.short_description, showcaseCategories.find(c => c.slug === p.category)?.name].join(" ")).includes(phrase)) &&
    (params.get("in_stock") !== "true" || p.in_stock) &&
    (!params.has("on_sale") || (params.get("on_sale") === "true") === Boolean(p.discount_price)) &&
    (!params.has("wood_type") || (params.get("wood_type") ?? "").split(",").includes(p.wood_type ?? "")) &&
    (!params.has("min_price") || Number(p.effective_price) >= Number(params.get("min_price"))) &&
    (!params.has("max_price") || Number(p.effective_price) <= Number(params.get("max_price")))
  );
  const order = params.get("ordering");
  if (order === "price" || order === "-price") result.sort((a, b) => (Number(a.effective_price) - Number(b.effective_price)) * (order === "price" ? 1 : -1));
  if (order === "-newest") result.reverse();
  return paginate(result, page);
}

export async function collection(path: string, excludes?: string) {
  if (demo) {
    const items = showcaseProducts.filter(p => p.slug !== excludes);
    return (path.includes("newest") ? items.reverse() : items).slice(0, 4);
  }
  const load = path === "products/recommended/" ? personalData<Listing<Product>> :
    path.endsWith("/related/") ? data<Listing<Product>> : publicData<Listing<Product>>;
  const listing = await load(path);
  return listing?.results.map(productMedia).slice(0, 4) ?? [];
}

export async function recommendationsFromFavorites() {
  if (demo) return collection("products/recommended/");
  const access = (await cookies()).get("woodzy-access")?.value;
  if (!access) return [];
  const response = await api("recommendations/from-favorites/", { headers: { Authorization: "Bearer " + access } });
  if (response.status === 401) return [];
  if (!response.ok) throw new Error("دریافت پیشنهادهای علاقه‌مندی امکان‌پذیر نبود.");
  const result: Listing<Product> = await response.json();
  return result.results.map(productMedia).slice(0, 4);
}

export async function favoriteProducts(page = 1): Promise<{ items: Listing<Product>; authenticated: boolean }> {
  const jar = await cookies();
  const key = demo ? "woodzy-demo-favorites" : "woodzy-access";
  const value = jar.get(key)?.value;
  if (demo) {
    const ids = value?.split(",") ?? [];
    return { items: paginate(showcaseProducts.filter(p => ids.includes(String(p.id))), page), authenticated: true };
  }
  if (!value) return { items: paginate([], 1), authenticated: false };
  const response = await api("favorites/?page=" + page, { headers: { Authorization: "Bearer " + value } });
  if ([401, 403].includes(response.status)) return { items: paginate([], 1), authenticated: false };
  if (!response.ok) throw new Error("دریافت علاقه‌مندی‌ها امکان‌پذیر نبود.");
  const list: Listing<Product> = await response.json();
  return { items: { ...list, results: list.results.map(productMedia) }, authenticated: true };
}

export async function reviews(id: number) {
  if (demo) return [];
  return (await data<Listing<Review>>("products/" + id + "/reviews/"))?.results ?? [];
}


export const siteSeo = cache(async (page: string, filtered = false) => {
  if (demo || !apiBase) return null;
  return publicData<SEOMetadata>("seo/site/?" + new URLSearchParams({ page, filtered: filtered ? "1" : "0" }));
});

export async function seoDocument(path: "robots.txt" | "sitemap.xml", search = "") {
  if (!apiBase) return new Response("SEO document unavailable", { status: 503 });
  try {
    const url = new URL(apiBase);
    url.pathname = "/" + path;
    url.search = search;
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    return new Response(response.body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "text/plain" },
    });
  } catch {
    return new Response("SEO document unavailable", { status: 503 });
  }
}


/** Running «شگفت‌انگیز» campaign (title, end time, products), or null when none is running. */
export async function amazing(): Promise<{ title: string; endsAt: string; products: Product[] } | null> {
  if (demo) return null;
  const data = await publicData<{ campaign: { title: string; ends_at: string } | null; results: Product[] }>("products/amazing/");
  if (!data?.campaign || !data.results.length) return null;
  return { title: data.campaign.title, endsAt: data.campaign.ends_at, products: data.results.map(productMedia) };
}

const articleMedia = (a: Article): Article => ({ ...a, image: media(a.image) });

export async function articles(limit = 12): Promise<Article[]> {
  if (demo) return showcaseArticles.slice(0, limit);
  return (await publicData<Listing<Article>>("articles/?page_size=" + limit))?.results.map(articleMedia) ?? [];
}

export const article = cache(async (slug: string): Promise<Article | null> => {
  if (demo) return showcaseArticles.find(a => a.slug === slug) ?? null;
  const found = await publicData<Article>("articles/" + encodeURIComponent(slug) + "/");
  return found ? articleMedia(found) : null;
});

export async function clubLevels(): Promise<ClubLevel[]> {
  if (demo) return [];
  return (await publicData<ClubLevel[]>("club/levels/")) ?? [];
}
