import { Info } from "lucide-react";

/**
 * SenIcinNeAnlamaGeliyor.tsx — Çalışan İçin Pratik Özet Kutusu
 *
 * Algoritma: Haber metnindeki hukuki veya ekonomik gelişmenin çalışanların
 * günlük haklarına etkisini sade bir bilgi kutusu içinde vurgular.
 * Dayanak: Okuyucu odaklı sade dil ve erişilebilir bilgilendirme ilkesi.
 */

export interface SenIcinNeAnlamaGeliyorProps {
  text: string;
}

/**
 * SenIcinNeAnlamaGeliyor — Haber özetini mavi sol kenarlıklı kutu olarak render eder.
 */
export function SenIcinNeAnlamaGeliyor({ text }: SenIcinNeAnlamaGeliyorProps) {
  if (!text.trim()) return null;

  return (
    <aside
      aria-label="Senin için ne anlama geliyor"
      className="rounded-r-xl border border-blue-100 border-l-4 border-l-[#1769E0] bg-blue-50 p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <Info
          className="mt-0.5 h-5 w-5 shrink-0 text-[#1769E0]"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[#0B1F33]">
            Senin için ne anlama geliyor?
          </h2>
          <p className="text-sm leading-relaxed text-slate-700">{text}</p>
        </div>
      </div>
    </aside>
  );
}
