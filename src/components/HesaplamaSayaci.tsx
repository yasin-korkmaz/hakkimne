"use client";

/**
 * HesaplamaSayaci.tsx — Hero Güven İstatistiği Canlı Hesaplama Kartı
 *
 * Algoritma: Cloudflare Workers D1 sayaç API'sinden toplam hesaplama sayısını
 * çeker; yüklenirken "---" gösterir, hata/geçersiz veride tüm kartı gizler (null).
 * Gerekçe ("use client"): Tarayıcıda fetch ile canlı sayaç verisi çekmek ve
 * hata durumunda kartı DOM'dan kaldırmak için istemci bileşeni gereklidir.
 */

import React, { useEffect, useState } from "react";
import { TrendingUp } from "lucide-react";
import { formatSayacDegeri, SAYAC_API_URL } from "./KullaniciSayaci";

export default function HesaplamaSayaci() {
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
    <div
      data-sayac-kart="true"
      className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs flex flex-col gap-1 transition-all hover:border-slate-300"
    >
      <div className="flex items-center justify-between mb-1">
        <span
          aria-label={`Hesaplama sayısı: ${displayText}`}
          className={`text-xl sm:text-2xl font-black text-[#0B1F33] tracking-tight tabular-nums transition-opacity duration-300 ${
            loading ? "animate-pulse text-slate-400" : ""
          }`}
        >
          {displayText}
        </span>
        <TrendingUp className="w-4 h-4 text-[#1769E0]" aria-hidden="true" />
      </div>
      <span className="text-xs font-bold text-slate-800">Hesaplama Sayısı</span>
      <span className="text-[11px] text-slate-500 leading-tight">
        Bu ay kullanıcılar tarafından yapılan
      </span>
    </div>
  );
}
