import Link from "next/link";
import {
  getCategoriesWithNews,
  getKategoriTanimi,
  type GundemKategori,
} from "@/lib/gundem";

/**
 * KategoriChips.tsx — Gündem Kategori Filtreleme Bağlantıları
 *
 * Algoritma: Yalnızca yayında haberi bulunan kategorileri sabit katalog sırasıyla
 * listeler ve başına "Tümü" bağlantısını ekler. Habersiz kategoriler gizlenir.
 * Dayanak: Sıfır boş kategori linki ve statik export navigasyon tutarlılığı.
 */

export interface KategoriChipsProps {
  aktif?: GundemKategori;
}

/**
 * KategoriChips — Gündem liste ve kategori sayfalarında yatay kategori chip'lerini render eder.
 */
export function KategoriChips({ aktif }: KategoriChipsProps) {
  const aktifKategoriler = getCategoriesWithNews();

  const chipSinif = (secili: boolean) =>
    [
      "inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:ring-offset-1",
      secili
        ? "border-[#1769E0] bg-[#1769E0] text-white"
        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
    ].join(" ");

  return (
    <nav aria-label="Gündem kategorileri" className="flex flex-wrap gap-2">
      <Link
        href="/gundem"
        className={chipSinif(!aktif)}
        aria-current={!aktif ? "page" : undefined}
      >
        Tümü
      </Link>

      {aktifKategoriler.map((slug) => {
        const tanim = getKategoriTanimi(slug);
        if (!tanim) return null;
        const secili = aktif === slug;
        return (
          <Link
            key={slug}
            href={`/gundem/kategori/${slug}`}
            className={chipSinif(secili)}
            aria-current={secili ? "page" : undefined}
          >
            {tanim.ad}
          </Link>
        );
      })}
    </nav>
  );
}
