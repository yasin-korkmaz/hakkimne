"use client";

/**
 * KullaniciSayaci.tsx — Canlı Hesaplama ve Kullanıcı Sayacı
 * Dayanak: WCAG 2.1 AA (canlı bölge), Cloudflare Workers D1 REST API.
 * Yüklenirken: Animasyonlu "---"
 * Hata anında: null (sahte veya sabit sayı gösterilmez)
 * Başarılı: "14.8K" (1000 üstü K formatı)
 * Gerekçe ("use client"): Tarayıcıda fetch ile canlı sayaç verisi çekmek için gereklidir.
 */

import React, { useEffect, useState } from "react";

export const SAYAC_API_URL = "https://sayac.hakkimnedir.workers.dev/api/sayac";

export function formatSayacDegeri(count: number): string {
  if (count < 1000) {
    return count.toLocaleString("tr-TR");
  }
  const k = count / 1000;
  return k % 1 === 0 ? `${k}K` : `${k.toFixed(1)}K`;
}

export default function KullaniciSayaci() {
  const [displayText, setDisplayText] = useState<string>("---");
  const [loading, setLoading] = useState<boolean>(true);
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;

    async function fetchSayac() {
      try {
        const response = await fetch(SAYAC_API_URL, {
          method: "GET",
          headers: { Accept: "application/json" },
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        const rawCount =
          typeof data.toplam === "number"
            ? data.toplam
            : typeof data.count === "number"
            ? data.count
            : Number(data);

        if (isNaN(rawCount) || rawCount <= 0) {
          throw new Error("Geçersiz sayaç verisi");
        }

        if (isMounted) {
          setDisplayText(formatSayacDegeri(rawCount));
          setLoading(false);
        }
      } catch {
        if (isMounted) {
          setHasError(true);
          setLoading(false);
        }
      }
    }

    fetchSayac();

    return () => {
      isMounted = false;
    };
  }, []);

  if (hasError) {
    return null;
  }

  return (
    <span
      aria-label={`Hesaplama sayısı: ${displayText}`}
      className={`inline-block font-black tabular-nums transition-opacity duration-300 ${
        loading ? "animate-pulse text-slate-400" : ""
      }`}
    >
      {displayText}
    </span>
  );
}
