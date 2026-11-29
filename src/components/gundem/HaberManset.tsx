import Link from "next/link";
import { getAracBySlug } from "@/config/araclar";
import {
  formatTarih,
  getKategoriTanimi,
  type GundemKategori,
  type GundemPost,
} from "@/lib/gundem";

/**
 * HaberManset.tsx — Gündem Ana Manşet Kartı
 *
 * Algoritma: En güncel veya öne çıkan haberi 16:9 görsel/renk alanı, başlık,
 * özet ve ilgili ilk hesaplama aracına yönlendiren CTA ile birlikte gösterir.
 * Dayanak: LCP optimizasyonu (eager + yüksek öncelik) ve erişilebilir kart yapısı.
 */

export interface HaberMansetProps {
  post: GundemPost;
}

const KATEGORI_ARKAPLAN: Record<GundemKategori, string> = {
  "asgari-ucret": "from-[#0B1F33] to-[#1769E0]",
  "kidem-ihbar": "from-[#0B1F33] to-slate-700",
  yargi: "from-slate-900 to-[#1769E0]",
  "toplu-sozlesme": "from-[#0B1F33] to-blue-800",
  "sgk-emeklilik": "from-slate-800 to-slate-600",
  mevzuat: "from-[#0B1F33] to-indigo-800",
};

/**
 * HaberManset — Gündem ana sayfası ve bölüm üstü manşet kartını render eder.
 */
export function HaberManset({ post }: HaberMansetProps) {
  const { frontmatter, slug } = post;
  const kategori = getKategoriTanimi(frontmatter.category);
  const yayinTarihi = frontmatter.publishedAt
    ? formatTarih(frontmatter.publishedAt)
    : null;
  const ilkArac = frontmatter.relatedTools[0]
    ? getAracBySlug(frontmatter.relatedTools[0])
    : undefined;
  const fallbackBg = KATEGORI_ARKAPLAN[frontmatter.category];

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-all duration-200 hover:border-slate-300 hover:shadow-md motion-reduce:transition-none">
      <div className="aspect-video w-full overflow-hidden bg-slate-100">
        {frontmatter.image ? (
          <img
            src={frontmatter.image.src}
            alt={frontmatter.image.alt}
            width={frontmatter.image.width}
            height={frontmatter.image.height}
            loading="eager"
            fetchPriority="high"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:transform-none"
          />
        ) : (
          <div
            aria-hidden="true"
            className={`flex h-full w-full items-end bg-gradient-to-br ${fallbackBg} p-6 transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:transform-none`}
          >
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
              {kategori?.ad ?? "Gündem"}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="mb-2.5 flex flex-wrap items-center gap-2 text-xs">
          {kategori && (
            <span className="rounded bg-blue-50 px-2.5 py-0.5 font-medium text-[#1769E0]">
              {kategori.ad}
            </span>
          )}
          {yayinTarihi && (
            <time dateTime={frontmatter.publishedAt} className="text-slate-500">
              {yayinTarihi}
            </time>
          )}
        </div>

        <h3 className="text-xl font-bold leading-snug text-[#0B1F33] sm:text-2xl">
          <Link
            href={`/gundem/${slug}`}
            className="after:absolute after:inset-0 transition-colors duration-150 group-hover:text-[#1769E0] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:rounded"
          >
            {frontmatter.title}
          </Link>
        </h3>

        <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-slate-600 sm:text-base">
          {frontmatter.description}
        </p>

        {ilkArac && !ilkArac.isComingSoon && (
          <div className="relative z-10 mt-4 pt-2">
            <Link
              href={ilkArac.href}
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[#1769E0] px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-blue-700 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:ring-offset-2"
            >
              {ilkArac.title} Hesapla →
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
