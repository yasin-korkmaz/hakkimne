import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import { HaberKarti } from "@/components/gundem/HaberKarti";
import { IlgiliAracCTA } from "@/components/gundem/IlgiliAracCTA";
import { KategoriChips } from "@/components/gundem/KategoriChips";
import { siteConfig } from "@/config/site";
import {
  KATEGORILER,
  getKategoriTanimi,
  getNewsByCategory,
} from "@/lib/gundem";
import { buildBreadcrumbSchema } from "@/lib/seo/jsonLd";

/**
 * gundem/kategori/[kategori]/page.tsx — Kategoriye Göre Gündem Listesi
 *
 * Algoritma: Sabit KATEGORILER listesinden statik rotaları üretir; yayında haberi
 * olmayan kategorilerde "Bu kategoride henüz haber yok" mesajı ve noindex uygular.
 * Dayanak: Sıfır haberde bile kırılmayan statik export ve temiz indeksleme politikası.
 */

interface PageProps {
  params: Promise<{ kategori: string }>;
}

/**
 * generateStaticParams — Sabit kategori kataloğundaki tüm slug'ları döndürür.
 */
export function generateStaticParams(): Array<{ kategori: string }> {
  return KATEGORILER.map((k) => ({ kategori: k.slug }));
}

/**
 * generateMetadata — Kategori sayfasının index/noindex ve OG meta verilerini üretir.
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolved = await params;
  const tanim = getKategoriTanimi(resolved.kategori);

  if (!tanim) {
    return {
      title: "Kategori Bulunamadı",
      robots: { index: false, follow: false },
    };
  }

  const posts = getNewsByCategory(tanim.slug);
  const bosMu = posts.length === 0;
  const baslik = `${tanim.ad} Haberleri`;
  const aciklama = `${tanim.ad} alanındaki güncel iş hukuku ve çalışma hayatı gelişmeleri.`;

  return {
    title: `${baslik} | ${siteConfig.siteName}`,
    description: aciklama,
    ...(bosMu ? { robots: { index: false, follow: false } } : {}),
    alternates: {
      canonical: `/gundem/kategori/${tanim.slug}/`,
    },
    openGraph: {
      title: `${baslik} | ${siteConfig.siteName}`,
      description: aciklama,
      url: `${siteConfig.siteUrl}/gundem/kategori/${tanim.slug}/`,
      images: [
        {
          url: siteConfig.defaultOgImage,
          width: 1200,
          height: 630,
          alt: baslik,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${baslik} | ${siteConfig.siteName}`,
      description: aciklama,
    },
  };
}

/**
 * GundemKategoriPage — Seçili kategoriye ait yayındaki haberleri listeler.
 */
export default async function GundemKategoriPage({ params }: PageProps) {
  const resolved = await params;
  const tanim = getKategoriTanimi(resolved.kategori);
  if (!tanim) {
    notFound();
  }

  const posts = getNewsByCategory(tanim.slug);
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Ana Sayfa", url: "/" },
    { name: "Gündem", url: "/gundem/" },
    { name: tanim.ad, url: `/gundem/kategori/${tanim.slug}/` },
  ]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-8 sm:px-6">
      <JsonLd data={breadcrumbSchema} />

      <header className="space-y-3">
        <nav aria-label="Geri dönüş">
          <Link
            href="/gundem"
            className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#1769E0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:rounded"
          >
            ← Tüm Gündem
          </Link>
        </nav>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1F33] sm:text-3xl">
          {tanim.ad}
        </h1>
        <KategoriChips aktif={tanim.slug} />
      </header>

      {posts.length === 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-base font-medium text-slate-700">
            Bu kategoride henüz haber yok.
          </p>
          <div className="mt-4">
            <Link
              href="/gundem"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[#1769E0] px-4 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:ring-offset-2"
            >
              Gündeme Dön
            </Link>
          </div>
        </section>
      ) : (
        <section aria-label={`${tanim.ad} haberleri`}>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {posts.map((post) => (
              <HaberKarti key={post.slug} post={post} size="standard" />
            ))}
          </div>
        </section>
      )}

      {/* reklam yuva */}
      <div
        id="ad-gundem-liste"
        aria-hidden="true"
        style={{ minHeight: "90px" }}
      />

      {tanim.varsayilanArac && (
        <IlgiliAracCTA tools={[tanim.varsayilanArac]} />
      )}
    </div>
  );
}
