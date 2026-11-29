import Link from "next/link";
import type { siteConfig } from "@/config/site";

/**
 * SezonSeridi.tsx — Mevsimlik veya Kritik Dönem Duyuru Şeridi
 *
 * Algoritma: siteConfig.gundem.seasonBanner yapılandırması etkinse ana sayfa
 * üst bölümünde tek satırlık duyuru şeridi gösterir; kapalıysa null döner.
 * Dayanak: Asgari ücret/kıdem tavanı güncelleme dönemlerinde hızlı erişim.
 */

export interface SezonSeridiProps {
  config: typeof siteConfig.gundem.seasonBanner;
}

/**
 * SezonSeridi — Etkinleştirildiğinde tek satırlık mavi duyuru şeridini render eder.
 */
export function SezonSeridi({ config }: SezonSeridiProps) {
  if (!config.enabled || !config.text) return null;

  return (
    <div className="bg-[#1769E0] text-sm text-white">
      <div className="mx-auto flex max-w-4xl items-center justify-center px-4 py-2 text-center">
        {config.href ? (
          <Link
            href={config.href}
            className="inline-flex min-h-[44px] items-center truncate font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:rounded"
          >
            {config.text}
          </Link>
        ) : (
          <span className="truncate font-medium">{config.text}</span>
        )}
      </div>
    </div>
  );
}
