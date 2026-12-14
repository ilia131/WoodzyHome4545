import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageShell, Picture } from "@/components/storefront";
import { ArticleBody } from "@/components/article-body";
import { article } from "@/lib/catalog";

type Props = { params: Promise<{ slug: string }> };
const number = new Intl.NumberFormat("fa-IR");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await article((await params).slug).catch(() => null);
  return a ? { title: a.meta_title || `${a.title} | مجله وودزی هوم`, description: a.meta_description || a.excerpt } : {};
}

export default async function ArticlePage({ params }: Props) {
  const item = await article((await params).slug);
  if (!item) notFound();
  return <PageShell crumbs={[["مجله", "/journal"], [item.title]]}>
    <article className="max-w-3xl mx-auto w-full flex flex-col gap-gutter-md">
      <span className="font-label text-label-md text-walnut-brand">{item.tag && item.tag + " • "}{number.format(item.read_minutes)} دقیقه مطالعه</span>
      <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">{item.title}</h1>
      {item.image && <div className="relative w-full h-72 rounded-md overflow-hidden border border-warm-taupe"><Picture src={item.image} alt={item.image_alt || item.title} sizes="768px" priority/></div>}
      <p className="font-body text-body-lg text-light-on-surface-variant">{item.excerpt}</p>
      <ArticleBody body={item.body ?? ""}/>
    </article>
  </PageShell>;
}
