"use client";

/**
 * KamuHub.tsx — Kamu İlanları, KPSS Kadro Eşleştirici ve Nitelik Kodu Merkezi
 * Algoritma: Güncel kamu alım ilanları, P93 kadro eşleştirme motoru ve nitelik kodu
 * sözlüğünü tek merkezde 3 sekmeli yapıda sunar.
 * Dayanak: ÖSYM KPSS Kılavuzu ve WCAG 2.1 AA kuralları.
 */

import React, { Suspense, useState, useMemo } from "react";
import { KamuFilterParams } from "./types";
import { matchPublicPositions } from "./kamuEngine";
import { KamuFilterForm } from "./KamuFilterForm";
import { KamuPositionCard } from "./KamuPositionCard";
import { KamuIlanlariTab, type KamuIlani } from "./KamuIlanlariTab";
import { NitelikSozlukTab, type NitelikKoduItem } from "./NitelikSozlukTab";
import { IlanDetayModal } from "./IlanDetayModal";
import { formatTurkceTarih, getKamuData } from "./kamuIlanUtils";
import kodlarRaw from "@/data/nitelik-kodlari.json";

const KAMU_DATA = getKamuData();

const DEFAULT_PARAMS: KamuFilterParams = {
  p93Score: undefined,
  graduationCode: "3249",
  includeGeneral3001: true,
  noYdsRequired: false,
  noCertificateRequired: false,
  institutionCategory: "all",
  searchQuery: "",
};

type KamuTab = "ilanlar" | "matcher" | "sozluk";

export function KamuHub() {
  const [activeTab, setActiveTab] = useState<KamuTab>("ilanlar");
  const [params, setParams] = useState<KamuFilterParams>(DEFAULT_PARAMS);
  const [seciliIlan, setSeciliIlan] = useState<KamuIlani | null>(null);

  const { matches, summary } = useMemo(() => matchPublicPositions(params), [params]);

  const akilliIlanEslesmeleri = useMemo(() => {
    const kod = (params.graduationCode || "").trim();
    const kodObj = (kodlarRaw as NitelikKoduItem[]).find((k) => k.kod === kod);
    const bolumAnahtarlari = (kodObj?.bolumler || [])
      .map((b) => b.toLocaleLowerCase("tr-TR"))
      .filter((b) => b.length > 3 && !b.includes("tüm "));
    const genelKodlar = new Set(["2001", "3001", "4001"]);

    return KAMU_DATA.ilanlar
      .filter((i) => i.aktif !== false && i.durum !== "kapandi")
      .map((ilan) => {
        const text = `${ilan.baslik} ${ilan.detayMetni || ""} ${(ilan.bolumler || []).join(" ")}`.toLocaleLowerCase("tr-TR");
        if (ilan.nitelikKodlari.includes(kod)) {
          return { ilan, etiket: "Tam Kod Eşleşmesi" as const };
        }
        if (bolumAnahtarlari.some((b) => text.includes(b))) {
          return { ilan, etiket: "Bölüm Eşleşmesi" as const };
        }
        if (kodObj && (ilan.ogrenimDuzeyi === kodObj.duzey || ilan.ogrenimDuzeyi === "Karma") && ilan.nitelikKodlari.some((k) => genelKodlar.has(k))) {
          return { ilan, etiket: "Genel Mezuniyet Şartı" as const };
        }
        return null;
      })
      .filter((x): x is { ilan: KamuIlani; etiket: "Tam Kod Eşleşmesi" | "Bölüm Eşleşmesi" | "Genel Mezuniyet Şartı" } => x !== null)
      .slice(0, 6);
  }, [params.graduationCode]);

  const ilanOzet = useMemo(() => {
    const aktifler = KAMU_DATA.ilanlar.filter((i) => i.aktif !== false && i.durum !== "kapandi");
    const toplamKontenjan = aktifler.reduce((acc, i) => acc + (i.kontenjan || 0), 0);
    return {
      aktifSayi: aktifler.length,
      toplamKontenjan,
      sonGuncelleme: KAMU_DATA.sonGuncelleme
        ? formatTurkceTarih(KAMU_DATA.sonGuncelleme)
        : "—",
    };
  }, []);

  const handleReset = () => {
    setParams(DEFAULT_PARAMS);
  };

  return (
    <div className="w-full">
      {/* Canlı Özet Metrikleri */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between sm:flex-col sm:justify-center sm:text-center">
          <span className="text-xs text-slate-500">Aktif İlan Sayısı</span>
          <span className="text-xl font-extrabold text-[#0B1F33]">{ilanOzet.aktifSayi}</span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between sm:flex-col sm:justify-center sm:text-center">
          <span className="text-xs text-slate-500">Toplam Kontenjan</span>
          <span className="text-xl font-extrabold text-[#1769E0]">
            {ilanOzet.toplamKontenjan.toLocaleString("tr-TR")}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between sm:flex-col sm:justify-center sm:text-center">
          <span className="text-xs text-slate-500">Son Güncelleme</span>
          <span className="text-sm sm:text-base font-bold text-[#123C68]">
            {ilanOzet.sonGuncelleme}
          </span>
        </div>
      </div>

      {/* 3 Sekmeli Seçici */}
      <div className="flex flex-wrap border-b border-slate-200 mb-6 gap-1 sm:gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("ilanlar")}
          className={`pb-3 px-3 sm:px-4 text-xs sm:text-sm font-bold border-b-2 transition-colors min-h-[44px] flex items-center ${
            activeTab === "ilanlar"
              ? "border-[#1769E0] text-[#1769E0]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Güncel Kamu İlanları
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("matcher")}
          className={`pb-3 px-3 sm:px-4 text-xs sm:text-sm font-bold border-b-2 transition-colors min-h-[44px] flex items-center ${
            activeTab === "matcher"
              ? "border-[#1769E0] text-[#1769E0]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          KPSS Kadro &amp; Puan Eşleştirici
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("sozluk")}
          className={`pb-3 px-3 sm:px-4 text-xs sm:text-sm font-bold border-b-2 transition-colors min-h-[44px] flex items-center ${
            activeTab === "sozluk"
              ? "border-[#1769E0] text-[#1769E0]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Nitelik Kodu Sözlüğü
        </button>
      </div>

      {activeTab === "ilanlar" && (
        <Suspense
          fallback={
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              Güncel kamu ilanları yükleniyor...
            </div>
          }
        >
          <KamuIlanlariTab />
        </Suspense>
      )}

      {activeTab === "matcher" && (
        <div>
          <KamuFilterForm params={params} onChange={setParams} onReset={handleReset} />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs text-center">
              <span className="text-[11px] text-slate-500 block">Başvurulabilir Kadro</span>
              <span className="text-lg font-bold text-[#0B1F33]">{summary.totalMatched}</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs text-center">
              <span className="text-[11px] text-slate-500 block">Yüksek Şans</span>
              <span className="text-lg font-bold text-emerald-700">{summary.highChanceCount}</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs text-center">
              <span className="text-[11px] text-slate-500 block">Sınırda / Rekabetçi</span>
              <span className="text-lg font-bold text-amber-700">{summary.moderateChanceCount}</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs text-center">
              <span className="text-[11px] text-slate-500 block">En Düşük Taban Puan</span>
              <span className="text-lg font-bold text-[#1769E0]">
                {summary.minScoreNeeded > 0 ? summary.minScoreNeeded.toFixed(2) : "-"}
              </span>
            </div>
          </div>

          {akilliIlanEslesmeleri.length > 0 && (
            <div className="mb-8 space-y-3">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[#0B1F33]">
                  Şu An Başvurabileceğin Güncel İlanlar
                </h3>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1769E0]">
                  {akilliIlanEslesmeleri.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {akilliIlanEslesmeleri.map(({ ilan, etiket }) => (
                  <button
                    key={ilan.id}
                    type="button"
                    onClick={() => setSeciliIlan(ilan)}
                    className="text-left bg-white border border-slate-200 hover:border-[#1769E0] rounded-xl p-4 space-y-2 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1769E0]">{ilan.kurum}</span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          etiket === "Tam Kod Eşleşmesi"
                            ? "bg-emerald-50 text-emerald-700"
                            : etiket === "Bölüm Eşleşmesi"
                            ? "bg-blue-50 text-[#1769E0]"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {etiket}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#0B1F33]">{ilan.baslik}</p>
                    <p className="text-xs text-slate-500">
                      {ilan.kontenjan} Kontenjan • {ilan.kpssPuanTuru} • Son: {ilan.bitisTarihi}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matches.length > 0 ? (
            <div className="space-y-4">
              {matches.map((item) => (
                <KamuPositionCard key={item.position.id} item={item} userScore={params.p93Score} />
              ))}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
              <p className="text-sm font-semibold text-slate-700 mb-1">
                Seçilen Kriterlere Uygun Kadro Bulunamadı
              </p>
              <p className="text-xs text-slate-500 mb-4">
                Lütfen filtreleri esnetmeyi veya 3001 genel kadrolarını dahil etmeyi deneyin.
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="text-xs bg-[#0B1F33] text-white px-4 py-2 rounded-lg font-medium min-h-[36px]"
              >
                Filtreleri Sıfırla
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === "sozluk" && <NitelikSozlukTab />}

      <IlanDetayModal ilan={seciliIlan} onClose={() => setSeciliIlan(null)} />

      <div className="mt-8 border-t border-slate-200 pt-4 flex items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Sıfır Sunucu Mimarisi: KPSS puanınız ve tercihleriniz yalnızca cihazınızda işlenir.</span>
        </div>
        <span className="hidden sm:inline font-mono text-[11px] text-slate-400">
          ÖSYM KPSS Veritabanı
        </span>
      </div>
    </div>
  );
}
