"use client";

import React, { useEffect, useState } from "react";
import { Eye } from "lucide-react";
import type { VisitState } from "./VisitTracker";

/**
 * VisitCounterCard — Anasayfadaki 8+ Araç Sayısı kutusunun solunda yer alan
 * Toplam Görüntüleme kartı. D1 bağlı değilse (available: false) gizlenir.
 */
export default function VisitCounterCard() {
  const [state, setState] = useState<VisitState | "loading">("loading");

  useEffect(() => {
    if (window.__hakkimnedirVisitState) {
      setState(window.__hakkimnedirVisitState);
    }

    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<VisitState>).detail;
      if (detail) setState(detail);
    };
    window.addEventListener("hakkimnedir:visit-updated", onUpdate);
    return () => window.removeEventListener("hakkimnedir:visit-updated", onUpdate);
  }, []);

  if (state !== "loading" && !state.available) {
    return null;
  }

  const displayValue =
    state === "loading" || state.total === null
      ? "—"
      : state.total.toLocaleString("tr-TR");

  return (
    <div
      data-visit-kart="true"
      className="min-w-0 bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 shadow-xs flex flex-col gap-1 transition-all hover:border-slate-300"
    >
      <div className="flex items-center justify-between mb-1 gap-2">
        <span className="text-xl sm:text-2xl font-black text-[#0B1F33] tracking-tight tabular-nums truncate">
          {displayValue}
        </span>
        <Eye className="w-4 h-4 text-[#1769E0] shrink-0" aria-hidden="true" />
      </div>
      <span className="text-xs font-bold text-slate-800">
        Toplam Görüntüleme
      </span>
      <span className="text-[11px] text-slate-500 leading-snug">
        Tüm sayfa ve araç ziyaretleri
      </span>
    </div>
  );
}
