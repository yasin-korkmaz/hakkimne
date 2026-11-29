import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GundemDetayView } from "@/components/gundem/GundemDetayView";
import { GundemListeView } from "@/components/gundem/GundemListeView";
import { siteConfig } from "@/config/site";
import {
  getLatestNews,
  getNewsBySlug,
  getPublishedNews,
} from "@/lib/gundem";

/**
 * gundem/[[...slug]]/page.tsx — Gündem Ana Liste ve Haber Detay Sayfası
 *
 * Algoritma: Optional catch-all rota ile /gundem ana sayfasını (slug: []) ve
 * tekil haber detay sayfalarını (/gundem/[slug]) tek çatı altında statik üretir.
 * Dayanak: Next.js App Router rota özgüllüğü, 0 haberde kırılmayan export ve NewsArticle SEO.
 */

interface PageProps {
  params: Promise<{ slug?: string[] }>;
}

const LISTE_BASLIGI = "İş Hukuku ve Çalışma Hayatı Gündemi";
const LISTE_ACIKLAMASI =
  "Asgari ücret, kıdem tavanı, Yargıtay kararları ve çalışma hayatındaki güncel mevzuat gelişmeleri.";

/**
 * generateStaticParams — /gundem kökünü ve yayındaki tüm haber slug'larını döndürür.
 */
export function generateStaticParams(): Array<{ slug: string[] }> {
  const posts = getPublishedNews();
  return [{ slug: [] }, ...posts.map((post) => ({ slug: [post.slug] }))];
}

/**
 * generateMetadata — Liste veya haber detay sayfası için canonical, OG ve robots üretir.
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolved = await params;
  const slugSegments = resolved.slug;

  if (!slugSegments || slugSegments.length === 0) {
    const news = getLatestNews(24);
    const bosMu = news.length === 0;
    return {
      title: `${LISTE_BASLIGI} | ${siteConfig.siteName}`,
      description: LISTE_ACIKLAMASI,
      ...(bosMu ? { robots: { index: false, follow: false } } : {}),
      alternates: { canonical: "/gundem/" },
      openGraph: {
        title: `${LISTE_BASLIGI} | ${siteConfig.siteName}`,
        description: LISTE_ACIKLAMASI,
        url: `${siteConfig.siteUrl}/gundem/`,
        images: [
          {
            url: siteConfig.defaultOgImage,
            width: 1200,
            height: 630,
            alt: LISTE_BASLIGI,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: `${LISTE_BASLIGI} | ${siteConfig.siteName}`,
        description: LISTE_ACIKLAMASI,
      },
    };
  }

  if (slugSegments.length !== 1) {
    return { title: "Haber Bulunamadı", robots: { index: false, follow: false } };
  }

  const post = getNewsBySlug(slugSegments[0]);
  if (!post) {
    return { title: "Haber Bulunamadı", robots: { index: false, follow: false } };
  }

  const { frontmatter, slug } = post;
  return {
    title: `${frontmatter.title} | ${siteConfig.siteName}`,
    description: frontmatter.description,
    ...(frontmatter.noindex ? { robots: { index: false, follow: false } } : {}),
    alternates: { canonical: `/gundem/${slug}/` },
    openGraph: {
      title: frontmatter.title,
      description: frontmatter.description,
      type: "article",
      publishedTime: frontmatter.publishedAt,
      modifiedTime: frontmatter.updatedAt ?? frontmatter.publishedAt,
      url: `${siteConfig.siteUrl}/gundem/${slug}/`,
      images: [
        {
          url: frontmatter.image?.src ?? siteConfig.defaultOgImage,
          width: frontmatter.image?.width ?? 1200,
          height: frontmatter.image?.height ?? 630,
          alt: frontmatter.image?.alt ?? frontmatter.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: frontmatter.title,
      description: frontmatter.description,
    },
  };
}

/**
 * GundemCatchAllPage — Slug yoksa liste görünümünü, varsa tekil haber detayını render eder.
 */
export default async function GundemCatchAllPage({ params }: PageProps) {
  const resolved = await params;
  if (!resolved.slug || resolved.slug.length === 0) {
    const news = getLatestNews(24);
    return <GundemListeView news={news} aciklama={LISTE_ACIKLAMASI} />;
  }
  if (resolved.slug.length > 1) {
    notFound();
  }

  const post = getNewsBySlug(resolved.slug[0]);
  if (!post) {
    notFound();
  }

  return <GundemDetayView post={post} />;
}
