import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/storefront";
import { getInfoPage, infoPages } from "@/content/info-pages";

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = () => infoPages.map(p => ({ slug: p.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getInfoPage((await params).slug);
  return page ? { title: `${page.title} | وودزی هوم` } : {};
}

export default async function InfoPageRoute({ params }: Props) {
  const page = getInfoPage((await params).slug);
  if (!page) notFound();
  return <PageShell crumbs={[[page.title]]} title={page.title} subtitle={page.intro}>
    <div className="max-w-3xl flex flex-col gap-gutter-md">
      {page.sections.map(s => <section key={s.heading} className="bg-light-surface-container-lowest border border-warm-taupe rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-sm">
        <h2 className="font-title text-title-lg">{s.heading}</h2>
        <p className="font-body text-body-lg">{s.text}</p>
      </section>)}
    </div>
  </PageShell>;
}
