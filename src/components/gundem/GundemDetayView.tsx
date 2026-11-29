import Link from "next/link";
import { MDXRemote } from "next-mdx-remote/rsc";
import JsonLd from "@/components/JsonLd";
import MdxComponents from "@/components/MdxComponents";
import { HaberMeta } from "@/components/gundem/HaberMeta";
import { IlgiliAracCTA } from "@/components/gundem/IlgiliAracCTA";
import { IlgiliGelismeler } from "@/components/gundem/IlgiliGelismeler";
import { KaynakKutusu } from "@/components/gundem/KaynakKutusu";
import { SenIcinNeAnlamaGeliyor } from "@/components/gundem/SenIcinNeAnlamaGeliyor";
import {
  getKategoriTanimi,
  getRelatedNews,
  type GundemPost,
} from "@/lib/gundem";
import {
  buildBreadcrumbSchema,
  buildNewsArticleSchema,
} from "@/lib/seo/jsonLd";

/**
 * GundemDetayView.tsx — Gündem Haber Detay Görünümü
 *
 * Algoritma: Tekil haberin künyesini, görselini, özet kutusunu, MDX gövdesini,
 * kaynaklarını, ilgili araç CTA'sını, reklam yuvasını ve ilişkili haberleri sunar.
 * Dayanak: 200 satır dosya sınırı ve tekil sorumluluk ilkesi.
 */

export interface GundemDetayViewProps {
  post: GundemPost;
}

const gundemMdxComponents = {
  ...MdxComponents,
  Calculator: () => null,
};

/**
 * GundemDetayView — Tekil haber detay sayfasının gövdesini ve JSON-LD şemalarını render eder.
 */
export function GundemDetayView({ post }: GundemDetayViewProps) {
  const { frontmatter, slug, content } = post;
  const kategori = getKategoriTanimi(frontmatter.category);
  const ilgiliHaberler = getRelatedNews(slug, 3);
  const newsSchema = buildNewsArticleSchema(post);
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Ana Sayfa", url: "/" },
    { name: "Gündem", url: "/gundem/" },
    ...(kategori
      ? [{ name: kategori.ad, url: `/gundem/kategori/${kategori.slug}/` }]
      : []),
    { name: frontmatter.title, url: `/gundem/${slug}/` },
  ]);

  return (
    <article className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <JsonLd data={newsSchema} />
      <JsonLd data={breadcrumbSchema} />

      <nav aria-label="Geri dönüş" className="mb-6 flex items-center gap-3">
        <Link
          href="/gundem"
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#1769E0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:rounded"
        >
          ← Tüm Gündem
        </Link>
        {kategori && (
          <Link
            href={`/gundem/kategori/${kategori.slug}`}
            className="inline-flex min-h-[44px] items-center rounded-full border border-blue-100 bg-blue-50 px-3 text-xs font-semibold text-[#1769E0] hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0]"
          >
            {kategori.ad}
          </Link>
        )}
      </nav>

      <header className="mb-6 space-y-4">
        <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-[#0B1F33] sm:text-4xl">
          {frontmatter.title}
        </h1>
        <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
          {frontmatter.description}
        </p>
        <HaberMeta post={post} />
      </header>

      {frontmatter.image && (
        <figure className="mb-8 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          <div className="aspect-video w-full">
            <img
              src={frontmatter.image.src}
              alt={frontmatter.image.alt}
              width={frontmatter.image.width}
              height={frontmatter.image.height}
              loading="eager"
              className="h-full w-full object-cover"
            />
          </div>
          {frontmatter.image.credit && (
            <figcaption className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">
              Görsel: {frontmatter.image.credit}
            </figcaption>
          )}
        </figure>
      )}

      <div className="mb-8">
        <SenIcinNeAnlamaGeliyor text={frontmatter.whatItMeans} />
      </div>

      <div className="prose-content mb-8">
        <MDXRemote source={content} components={gundemMdxComponents} />
      </div>

      <div className="space-y-6">
        <KaynakKutusu sources={frontmatter.sources} />
        <IlgiliAracCTA tools={frontmatter.relatedTools} />
      </div>

      {/* reklam yuva */}
      <div
        id="ad-gundem-ici"
        aria-hidden="true"
        style={{ minHeight: "250px" }}
        className="mt-8"
      />

      <IlgiliGelismeler news={ilgiliHaberler} />
    </article>
  );
}
