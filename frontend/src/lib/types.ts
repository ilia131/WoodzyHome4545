export interface Category { seo?: SEOMetadata; id: number; name: string; slug: string; description: string; image: string | null; parent: number | null; product_count?: number }
export interface GalleryImage { id: number; image: string; alt_text: string; position: number }
export interface Product {
  id: number; title: string; slug: string; short_description: string; description?: string;
  main_image: string | null; gallery: GalleryImage[]; price: string; discount_price: string | null;
  effective_price: string; discount_percentage: string; category: string; sku: string;
  favorite_count?: number;
  material?: string; wood_type?: string; lead_time_days?: number | null; stock_remaining?: number | null;
  specs?: { name: string; value: string }[];
  variant_group?: string; variant_color?: string; variant_size?: string;
  variants?: { id: number; slug: string; title: string; variant_color: string; variant_size: string; effective_price: string; in_stock: boolean }[];
  in_stock: boolean; average_rating: number | null; review_count: number;
  seo?: SEOMetadata;
  main_image_alt_text?: string;
}
export interface Listing<T> { count: number; next: string | null; previous: string | null; results: T[] }
export type Query = Record<string, string | string[] | undefined>;
export interface Review { id: number; title: string; comment: string; rating: number; author_name?: string; created_at?: string; replies: { id: number; parent: number | null; comment: string; created_at: string }[] }


export interface SEOMetadata {
  meta_title: string; meta_description: string; meta_keywords: string;
  focus_keyword: string; secondary_keywords: string;
  canonical_url: string; og_title: string; og_description: string; og_image: string | null;
  robots_index: boolean; robots_follow: boolean;
  structured_data: Record<string, unknown>;
  breadcrumb_data?: Record<string, unknown>;
  open_graph: { type: string; url: string; title: string; description: string; image: string | null };
  twitter: { card: "summary" | "summary_large_image"; title: string; description: string; image: string | null };
}

export interface Article { id: number; title: string; slug: string; tag: string; excerpt: string; image: string | null; image_alt: string; read_minutes: number; published_at: string; body?: string; meta_title?: string; meta_description?: string }
export interface ClubLevel { id: number; name: string; min_points: number; perks: string }
