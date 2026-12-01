import Link from "next/link";
import { HaberKarti } from "./HaberKarti";
import { HaberManset } from "./HaberManset";
import type { GundemPost } from "@/lib/gundem";

/**
 * GundemBolumu.tsx — Ana Sayfa Gündem Haber Bloğu
 *
 * Algoritma: Yayındaki haberlerden ilkini sol sütunda manşet, diğerlerini sağ
 * sütunda kompakt kartlar olarak sunar; 0 haber durumunda tamamen gizlenir.
 * Dayanak: Ana sayfa dengesini koruma ve boş bölüm göstermeme ilkesi.
 */

export interface GundemBolumuProps {
  news: GundemPost[];
}

/**
 * GundemBolumu — Ana sayfadaki 2 sütunlu Gündem haber vitrinini render eder.
 */
export function GundemBolumu({ news }: GundemBolumuProps) {
  if (news.length === 0) return null;

  const [manset, ...digerleri] = news;
  const kucukHaberler = digerleri.slice(0, 3);

  return (
    <section
      aria-label="Gündem"
      className="mx-auto max-w-4xl px-4 py-10 sm:px-6"
    >
      <div className="mb-6 flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-[#0B1F33] sm:text-2xl">
          Gündem
        </h2>
        <Link
          href="/gundem"
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#1769E0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:rounded"
        >
          Tüm gündem →
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[2fr_1fr]">
        <div>
          <HaberManset post={manset} />
        </div>
        {kucukHaberler.length > 0 && (
          <div className="grid grid-cols-1 gap-4 lg:grid-rows-3">
            {kucukHaberler.map((post) => (
              <HaberKarti key={post.slug} post={post} size="small" />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
