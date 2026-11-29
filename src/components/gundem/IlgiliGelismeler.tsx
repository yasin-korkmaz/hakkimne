import { HaberKarti } from "./HaberKarti";
import type { GundemPost } from "@/lib/gundem";

/**
 * IlgiliGelismeler.tsx — Araç ve Rehber Sayfaları İçin İlgili Haber Listesi
 *
 * Algoritma: Verilen araç veya konuya bağlı yayında haberleri küçük kartlar
 * halinde gösterir; liste boşsa hiçbir şey render etmez (sıfır boş kutu kuralı).
 * Dayanak: Ana hesaplama araçlarını bozmadan güncel mevzuat bağlamı sunma.
 */

export interface IlgiliGelismelerProps {
  news: GundemPost[];
  baslik?: string;
}

/**
 * IlgiliGelismeler — İlgili haber listesini yalnızca en az 1 haber varsa render eder.
 */
export function IlgiliGelismeler({
  news,
  baslik = "İlgili Gelişmeler",
}: IlgiliGelismelerProps) {
  if (news.length === 0) return null;

  return (
    <section aria-label={baslik} className="mt-10 border-t border-slate-200 pt-8">
      <h2 className="mb-4 text-lg font-bold text-[#0B1F33]">{baslik}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {news.map((post) => (
          <HaberKarti key={post.slug} post={post} size="small" />
        ))}
      </div>
    </section>
  );
}
