"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, MapPin, Search, Users } from "lucide-react";
import ilanlarRaw from "@/data/kamu-ilanlari.json";
import { IlanDetayModal } from "./IlanDetayModal";

export interface KamuIlani {
  id: string;
  kurum: string;
  kurumTuru: "Bakanlık" | "Belediye" | "Üniversite" | "KİT / Başkanlık";
  baslik: string;
  istihdamTuru: "657 Kadrolu" | "4/B Sözleşmeli" | "Sözleşmeli Personel";
  ogrenimDuzeyi: "Ortaöğretim" | "Önlisans" | "Lisans" | "Karma";
  kpssPuanTuru: "KPSSP3" | "KPSSP93" | "KPSSP94" | "KPSS Şartsız";
  tabanPuan: number | null;
  nitelikKodlari: string[];
  kontenjan: number;
  sehir: string;
  baslangicTarihi: string;
  bitisTarihi: string;
  durum: "aktif" | "kapandi";
  basvuruUrl?: string;
  kaynakUrl: string;
  ozetSartlar: string[];
  sartMaddeleri?: string[];
  bolumler?: string[];
  detayMetni?: string;
}

const ILANLAR = ilanlarRaw as KamuIlani[];

/**
 * getKalanGunRozeti — İlan bitiş tarihine göre kalan gün rozetini hesaplar.
 */
function getKalanGunRozeti(bitisTarihi: string, durum: "aktif" | "kapandi") {
  if (durum === "kapandi") {
    return { label: "Başvurusu Tamamlandı", isExpired: true };
  }
  const bugun = new Date();
  bugun.setHours(0, 0, 0, 0);
  const bitis = new Date(`${bitisTarihi}T23:59:59`);
  const diffDays = Math.ceil((bitis.getTime() - bugun.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { label: "Başvurusu Tamamlandı", isExpired: true };
  }
  if (diffDays === 0) {
    return { label: "Son Gün!", isExpired: false };
  }
  return { label: `Son ${diffDays} Gün`, isExpired: false };
}

/**
 * KamuIlanlariTab — Güncel kamu alım ilanlarını çoklu filtre ile listeler.
 */
export function KamuIlanlariTab() {
  const [duzey, setDuzey] = useState<string>("Tümü");
  const [kurumTuru, setKurumTuru] = useState<string>("Tümü");
  const [puanTuru, setPuanTuru] = useState<string>("Tümü");
  const [arama, setArama] = useState<string>("");
  const [seciliIlan, setSeciliIlan] = useState<KamuIlani | null>(null);

  const filtrelenmis = useMemo(() => {
    const q = arama.trim().toLowerCase();
    return ILANLAR.filter((ilan) => {
      if (duzey !== "Tümü" && ilan.ogrenimDuzeyi !== duzey) return false;
      if (kurumTuru !== "Tümü" && ilan.kurumTuru !== kurumTuru) return false;
      if (puanTuru !== "Tümü" && ilan.kpssPuanTuru !== puanTuru) return false;
      if (!q) return true;
      return (
        ilan.kurum.toLowerCase().includes(q) ||
        ilan.baslik.toLowerCase().includes(q) ||
        ilan.sehir.toLowerCase().includes(q) ||
        ilan.nitelikKodlari.some((kod) => kod.toLowerCase().includes(q))
      );
    });
  }, [duzey, kurumTuru, puanTuru, arama]);

  return (
    <div className="space-y-5">
      {/* Filtre Alanı */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            placeholder="Kurum, şehir veya kod (3249)..."
            aria-label="İlan veya nitelik kodu ara"
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
          />
        </div>

        <select
          value={duzey}
          onChange={(e) => setDuzey(e.target.value)}
          aria-label="Öğrenim düzeyi filtresi"
          className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
        >
          <option value="Tümü">Tüm Öğrenim Düzeyleri</option>
          <option value="Ortaöğretim">Ortaöğretim</option>
          <option value="Önlisans">Önlisans</option>
          <option value="Lisans">Lisans</option>
          <option value="Karma">Karma</option>
        </select>

        <select
          value={kurumTuru}
          onChange={(e) => setKurumTuru(e.target.value)}
          aria-label="Kurum türü filtresi"
          className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
        >
          <option value="Tümü">Tüm Kurum Türleri</option>
          <option value="Bakanlık">Bakanlık</option>
          <option value="Belediye">Belediye</option>
          <option value="Üniversite">Üniversite</option>
          <option value="KİT / Başkanlık">KİT / Başkanlık</option>
        </select>

        <select
          value={puanTuru}
          onChange={(e) => setPuanTuru(e.target.value)}
          aria-label="KPSS puan türü filtresi"
          className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
        >
          <option value="Tümü">Tüm KPSS Puan Türleri</option>
          <option value="KPSSP93">KPSSP93 (Önlisans)</option>
          <option value="KPSSP3">KPSSP3 (Lisans)</option>
          <option value="KPSSP94">KPSSP94 (Ortaöğretim)</option>
          <option value="KPSS Şartsız">KPSS Şartsız</option>
        </select>
      </div>

      {/* İlan Kartları */}
      {filtrelenmis.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtrelenmis.map((ilan) => {
            const rozet = getKalanGunRozeti(ilan.bitisTarihi, ilan.durum);
            return (
              <article
                key={ilan.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#123C68]">
                      {ilan.kurumTuru} • {ilan.istihdamTuru}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                        rozet.isExpired
                          ? "bg-slate-100 text-slate-500"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      {rozet.label}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[#1769E0]">{ilan.kurum}</p>
                    <h3 className="text-base font-bold text-[#0B1F33] leading-snug mt-0.5">
                      {ilan.baslik}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      {ilan.sehir}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      {ilan.kontenjan} Kontenjan
                    </span>
                    <span className="font-medium text-slate-700">
                      {ilan.kpssPuanTuru} {ilan.tabanPuan ? `(Min ${ilan.tabanPuan})` : ""}
                    </span>
                  </div>

                  <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                    {ilan.ozetSartlar.map((sart, idx) => (
                      <li key={idx}>{sart}</li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {ilan.nitelikKodlari.map((kod) => (
                      <Link
                        key={kod}
                        href={`/kamu/nitelik-kodu/${kod}`}
                        className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-[#0B1F33] hover:bg-blue-50 hover:text-[#1769E0] transition-colors"
                      >
                        {kod}
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSeciliIlan(ilan)}
                    className="font-semibold text-[#0B1F33] hover:text-[#1769E0] min-h-[36px]"
                  >
                    Detayları Gör
                  </button>
                  <a
                    href={ilan.kaynakUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#1769E0] hover:underline min-h-[36px]"
                  >
                    Resmî Başvuru
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500 text-sm">
          Seçilen filtrelere uygun güncel kamu ilanı bulunamadı.
        </div>
      )}

      <IlanDetayModal ilan={seciliIlan} onClose={() => setSeciliIlan(null)} />
    </div>
  );
}
