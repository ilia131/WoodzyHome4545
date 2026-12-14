export type Page<T> = { count: number; results: T[] };
export type DashboardOverview = {
  profile: { id: number; first_name: string; phone: string; email: string };
  favorite_count: number;
  reviews: { count: number };
  notifications: { unread_count: number };
};
export type OrderPreview = { id: number; order_number: string; status: string; total_amount: string; currency: string; created_at: string };
export type PaymentPreview = { id: number; order: number; provider: string; amount: string; currency: string; status: string };
export type AddressPreview = { id: number; city: string; address_line: string; is_default: boolean };
export type DashboardPreviews = {
  orders: Page<OrderPreview> | null;
  payments: Page<PaymentPreview> | null;
  addresses: Page<AddressPreview> | null;
  notifications: Page<{ id: number; title: string; body: string; is_read: boolean }> | null;
  searches: Page<{ term: string }> | null;
  favorites: Page<{ id: number; slug: string; title: string }> | null;
  views: Page<{ id: number; product: { title: string }; viewed_at: string }> | null;
};

export type DashboardData = DashboardPreviews & { overview: DashboardOverview };
