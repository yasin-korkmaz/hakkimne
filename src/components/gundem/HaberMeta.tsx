import Link from "next/link";
import { authors, type AuthorId } from "@/config/authors";
import { formatTarih, type GundemPost } from "@/lib/gundem";

/**
 * HaberMeta.tsx — Haber Künye ve Editoryal Şeffaflık Bileşeni
 *
 * Algoritma: Haberin yazarını, mutlak yayın/güncelleme tarihlerini, yapay zeka
 * destekli üretim bildirimini ve 180 günü aşan içeriklerde bayatlama uyarısını gösterir.
 * Dayanak: 5187 sayılı Basın Kanunu künye ilkeleri ve editoryal şeffaflık standardı.
 */

export interface HaberMetaProps {
  post: GundemPost;
}

function resolveAuthor(authorKey: string): { name: string; title?: string; url?: string } {
  if (authorKey in authors) {
    return authors[authorKey as AuthorId];
  }
  return { name: authorKey };
}

/**
 * HaberMeta — Haber detay sayfasında yazar, tarih ve editoryal durum bilgilerini render eder.
 */
export function HaberMeta({ post }: HaberMetaProps) {
  const { frontmatter, staleNotice } = post;
  const author = resolveAuthor(frontmatter.author);
  const yayinTarihi = frontmatter.publishedAt
    ? formatTarih(frontmatter.publishedAt)
    : null;
  const guncellemeTarihi =
    frontmatter.updatedAt && frontmatter.updatedAt !== frontmatter.publishedAt
      ? formatTarih(frontmatter.updatedAt)
      : null;

  return (
    <div className="space-y-3 border-b border-slate-200 pb-4 text-sm text-slate-600">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500">Yazar:</span>
          {author.url ? (
            <Link
              href={author.url}
              className="inline-flex min-h-[44px] items-center font-medium text-[#0B1F33] underline-offset-4 hover:text-[#1769E0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:rounded"
            >
              {author.name}
            </Link>
          ) : (
            <span className="font-medium text-[#0B1F33]">{author.name}</span>
          )}
          {author.title && (
            <span className="text-xs text-slate-500">({author.title})</span>
          )}
        </div>

        {yayinTarihi && (
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">Yayın:</span>
            <time
              dateTime={frontmatter.publishedAt}
              className="font-medium text-slate-700"
            >
              {yayinTarihi}
            </time>
          </div>
        )}

        {guncellemeTarihi && (
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">Güncelleme:</span>
            <time
              dateTime={frontmatter.updatedAt}
              className="font-medium text-slate-700"
            >
              {guncellemeTarihi}
            </time>
          </div>
        )}

        {frontmatter.aiAssisted && (
          <span className="text-xs text-slate-600">
            ⚡ Yapay zeka destekli · İnsan editör onaylı
          </span>
        )}
      </div>

      {staleNotice && (
        <p
          role="note"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-900"
        >
          ⚠️ Bu haber 6 aydan eski, bilgiler güncellenmiş olabilir.
        </p>
      )}
    </div>
  );
}
