"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import kodlarRaw from "@/data/nitelik-kodlari.json";

export interface NitelikKoduItem {
  kod: string;
  baslik: string;
  duzey: "Ortaöğretim" | "Önlisans" | "Lisans" | "Özel Şart";
  aciklama: string;
  bolumler: string[];
  ornekKadrolar: string[];
  muafiyetNotu: string;
  sss: { soru: string; cevap: string }[];
}

const KODLAR = kodlarRaw as NitelikKoduItem[];

/**
 * NitelikSozlukTab — KPSS nitelik kodlarını düzey ve anahtar kelimeye göre filtreler.
 */
export function NitelikSozlukTab() {
  const [duzey, setDuzey] = useState<string>("Tümü");
  const [arama, setArama] = useState<string>("");

  const filtrelenmis = useMemo(() => {
    const q = arama.trim().toLowerCase();
    return KODLAR.filter((item) => {
      if (duzey !== "Tümü" && item.duzey !== duzey) return false;
      if (!q) return true;
      return (
        item.kod.toLowerCase().includes(q) ||
        item.baslik.toLowerCase().includes(q) ||
        item.bolumler.some((b) => b.toLowerCase().includes(q))
      );
    });
  }, [duzey, arama]);

  return (
    <div className="space-y-5">
      {/* Arama ve Düzey Filtresi */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            placeholder="Nitelik kodu (3249, 6225) veya bölüm adı yazın..."
            aria-label="Nitelik kodu veya bölüm ara"
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {["Tümü", "Ortaöğretim", "Önlisans", "Lisans", "Özel Şart"].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDuzey(d)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] ${
                duzey === d
                  ? "bg-[#0B1F33] text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {d === "Özel Şart" ? "Özel Şartlar" : d}
            </button>
          ))}
        </div>
      </div>

      {/* Kod Listesi */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtrelenmis.map((item) => (
          <Link
            key={item.kod}
            href={`/kamu/nitelik-kodu/${item.kod}`}
            className="group bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-[#1769E0] hover:shadow-xs transition-all"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-extrabold px-2.5 py-0.5 rounded bg-blue-50 text-[#1769E0]">
                  {item.kod}
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  {item.duzey}
                </span>
              </div>
              <h3 className="text-sm font-bold text-[#0B1F33] group-hover:text-[#1769E0] transition-colors line-clamp-2">
                {item.baslik}
              </h3>
              <p className="text-xs text-slate-600 line-clamp-2">{item.aciklama}</p>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#1769E0]">
              <span>Detay ve Bölümler</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
