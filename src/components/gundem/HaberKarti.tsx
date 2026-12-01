import Link from "next/link";
import {
  formatTarih,
  getKategoriTanimi,
  type GundemPost,
} from "@/lib/gundem";

/**
 * HaberKarti.tsx — Gündem Haber Özet Kartı
 *
 * Algoritma: Tekil haberi kategori etiketi, mutlak yayın tarihi ve varsa sabit
 * en-boy oranlı görseliyle birlikte erişilebilir bir bağlantı kartında gösterir.
 * Dayanak: Sıfır layout shift (CLS = 0) ve prefers-reduced-motion erişilebilirlik ilkesi.
 */

export interface HaberKartiProps {
  post: GundemPost;
  size?: "small" | "standard";
}

/**
 * HaberKarti — Küçük (small) veya standart (standard) boyutta haber kartını render eder.
 */
export function HaberKarti({ post, size = "standard" }: HaberKartiProps) {
  const { frontmatter, slug } = post;
  const kategori = getKategoriTanimi(frontmatter.category);
  const yayinTarihi = frontmatter.publishedAt
    ? formatTarih(frontmatter.publishedAt)
    : null;
  const isSmall = size === "small";

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-all duration-200 hover:border-slate-300 hover:shadow-sm motion-reduce:transition-none motion-reduce:transform-none">
      {frontmatter.image ? (
        <Link
          href={`/gundem/${slug}`}
          tabIndex={-1}
          aria-hidden="true"
          className="block aspect-video w-full overflow-hidden bg-slate-100"
        >
          <img
            src={frontmatter.image.src}
            alt={frontmatter.image.alt}
            width={frontmatter.image.width}
            height={frontmatter.image.height}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:transform-none"
          />
        </Link>
      ) : (
        <Link
          href={`/gundem/${slug}`}
          tabIndex={-1}
          aria-hidden="true"
          className="block aspect-video w-full overflow-hidden bg-blue-50"
        />
      )}

      <div className={isSmall ? "flex flex-1 flex-col p-4" : "flex flex-1 flex-col p-5"}>
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          {kategori && (
            <span className="rounded bg-blue-50 px-2 py-0.5 font-medium text-[#1769E0]">
              {kategori.ad}
            </span>
          )}
          {yayinTarihi && (
            <time dateTime={frontmatter.publishedAt} className="text-slate-500">
              {yayinTarihi}
            </time>
          )}
        </div>

        <h3
          className={
            isSmall
              ? "text-sm font-semibold leading-snug text-[#0B1F33]"
              : "text-base font-semibold leading-snug text-[#0B1F33]"
          }
        >
          <Link
            href={`/gundem/${slug}`}
            className="inline-block min-h-[44px] py-1 transition-colors duration-150 group-hover:text-[#1769E0] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:rounded"
          >
            {frontmatter.title}
          </Link>
        </h3>

        {!isSmall && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
            {frontmatter.description}
          </p>
        )}
      </div>
    </article>
  );
}
