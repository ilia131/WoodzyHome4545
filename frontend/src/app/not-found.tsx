import { EmptyState, LinkButton, PageShell } from "@/components/storefront";
export default function NotFound() {
  return <PageShell title="این صفحه پیدا نشد"><EmptyState icon="search_off" title="نشانی موردنظر وجود ندارد" desc="ممکن است نشانی تغییر کرده باشد. از فروشگاه دیدن کنید." action={<LinkButton href="/products">مرور محصولات</LinkButton>}/></PageShell>;
}
