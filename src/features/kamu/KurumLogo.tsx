"use client";

import React, { useState } from "react";
import logoMapRaw from "@/data/kurum-logolari.json";

const LOGO_MAP = logoMapRaw as Record<string, string>;

const PALETTES = [
  "bg-[#0B1F33] text-white",
  "bg-[#123C68] text-white",
  "bg-[#1769E0] text-white",
  "bg-sky-700 text-white",
  "bg-indigo-700 text-white",
  "bg-slate-700 text-white",
];

const STOP_WORDS = new Set(["ve", "ile", "de", "da", "için"]);

function getInitials(kurum: string): string {
  const words = (kurum || "KP")
    .replace(/T\.C\.|GENEL|MÜDÜRLÜĞÜ|BAŞKANLIĞI|REKTÖRLÜĞÜ|BAKANLIĞI/gi, "")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w.toLocaleLowerCase("tr-TR")));
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toLocaleUpperCase("tr-TR");
  }
  const clean = (kurum || "KP").trim();
  return clean.slice(0, 2).toLocaleUpperCase("tr-TR");
}

function getPalette(kurum: string): string {
  let hash = 0;
  for (let i = 0; i < kurum.length; i++) {
    hash = (hash * 31 + kurum.charCodeAt(i)) % PALETTES.length;
  }
  return PALETTES[Math.abs(hash) % PALETTES.length];
}

function findLogoUrl(kurum: string): string | null {
  const lower = (kurum || "").toLocaleLowerCase("tr-TR");
  for (const [key, url] of Object.entries(LOGO_MAP)) {
    if (lower.includes(key)) return url;
  }
  return null;
}

export interface KurumLogoProps {
  kurum: string;
  size?: "list" | "detail";
}

/**
 * KurumLogo.tsx — Sabit kare kurum logosu veya deterministik 2 harfli monogram yedeği.
 * Asla kırık görsel veya uydurma logo göstermez.
 */
export function KurumLogo({ kurum, size = "list" }: KurumLogoProps) {
  const [imgError, setImgError] = useState(false);
  const logoUrl = findLogoUrl(kurum);
  const boxClass =
    size === "detail"
      ? "w-24 h-24 shrink-0"
      : "w-11 h-11 sm:w-14 sm:h-14 shrink-0";
  const padClass = size === "detail" ? "p-1" : "p-0.5";
  const textClass = size === "detail" ? "text-2xl" : "text-sm sm:text-base";

  if (logoUrl && !imgError) {
    return (
      <div
        className={`${boxClass} ${padClass} bg-white border border-slate-200 rounded-xl flex items-center justify-center overflow-hidden`}
      >
        <img
          src={logoUrl}
          alt={`${kurum} logosu`}
          loading="lazy"
          onError={() => setImgError(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`${boxClass} ${getPalette(kurum)} border border-slate-200/80 rounded-xl flex items-center justify-center font-extrabold tracking-tight select-none ${textClass}`}
      aria-label={`${kurum} amblemi`}
    >
      {getInitials(kurum)}
    </div>
  );
}
