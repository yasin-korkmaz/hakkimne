import { ExternalLink } from "lucide-react";
import type { GundemKaynak, GundemKaynakTipi } from "@/lib/gundem";

/**
 * KaynakKutusu.tsx — Haber Doğrulama Kaynakları Kutusu
 *
 * Algoritma: Haberin dayandığı resmi, mahkeme ve basın kaynaklarını güvenli
 * dış bağlantılarla listeler; resmi ve mahkeme kaynaklarını kalın yazıyla öne çıkarır.
 * Dayanak: 5187 sayılı Basın Kanunu kaynak şeffaflığı ve Google News güvenilirlik kriterleri.
 */

export interface KaynakKutusuProps {
  sources: GundemKaynak[];
}

const KAYNAK_ETIKETI: Record<GundemKaynakTipi, string> = {
  resmi: "Resmi Kaynak",
  mahkeme: "Mahkeme Kararı",
  basin: "Basın",
  diger: "Kaynak",
};

/**
 * KaynakKutusu — Haber sonundaki kaynak listesini render eder.
 */
export function KaynakKutusu({ sources }: KaynakKutusuProps) {
  if (sources.length === 0) return null;

  return (
    <section
      aria-label="Haber kaynakları"
      className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
    >
      <h2 className="mb-3 text-sm font-semibold text-[#0B1F33]">
        Kaynaklar
      </h2>
      <ul className="space-y-1.5">
        {sources.map((source) => {
          const oncelikli = source.type === "resmi" || source.type === "mahkeme";
          return (
            <li key={source.url}>
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded text-sm text-[#0B1F33] hover:text-[#1769E0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0]"
              >
                <span className={oncelikli ? "font-semibold" : "font-normal"}>
                  {source.name}
                </span>
                <span className="rounded bg-white px-2 py-0.5 text-xs text-slate-500 border border-slate-200">
                  {KAYNAK_ETIKETI[source.type]}
                </span>
                <ExternalLink
                  className="h-3.5 w-3.5 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
