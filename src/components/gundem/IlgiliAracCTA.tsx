import Link from "next/link";
import { getAracBySlug, type AracSlug } from "@/config/araclar";

/**
 * IlgiliAracCTA.tsx — Haber İle İlgili Hesaplama Araçları Çağrı Kutusu
 *
 * Algoritma: Haberdeki gelişmeyle doğrudan ilişkili hesaplama araçlarını merkezi
 * araclar.ts kataloğundan okuyarak kullanıcıyı ilgili hesaplayıcıya yönlendirir.
 * Dayanak: 1475 md. 14 ve 4857 sayılı İş Kanunu hesaplama araçlarına doğrudan erişim.
 */

export interface IlgiliAracCTAProps {
  tools: AracSlug[];
}

/**
 * IlgiliAracCTA — İlgili hesaplama araçlarını "Hesapla →" bağlantılı kartlar olarak sunar.
 */
export function IlgiliAracCTA({ tools }: IlgiliAracCTAProps) {
  const araclar = tools
    .map((slug) => getAracBySlug(slug))
    .filter((arac): arac is NonNullable<typeof arac> => Boolean(arac && !arac.isComingSoon));

  if (araclar.length === 0) return null;

  return (
    <section
      aria-label="İlgili hesaplama araçları"
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <h2 className="mb-3 text-sm font-semibold text-[#0B1F33]">
        Hakkını Hemen Hesapla
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {araclar.map((arac) => {
          const Icon = arac.icon;
          return (
            <div
              key={arac.slug}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#1769E0]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#0B1F33]">
                    {arac.title}
                  </p>
                  <p className="truncate text-xs text-slate-500">{arac.desc}</p>
                </div>
              </div>
              <Link
                href={arac.href}
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg bg-[#1769E0] px-3.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-blue-700 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:ring-offset-2"
              >
                Hesapla →
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
