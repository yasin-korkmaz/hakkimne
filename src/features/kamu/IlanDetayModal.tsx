"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Check, Copy, ExternalLink, MapPin, Users, X } from "lucide-react";
import type { KamuIlani } from "./KamuIlanlariTab";

interface IlanDetayModalProps {
  ilan: KamuIlani | null;
  onClose: () => void;
}

/**
 * IlanDetayModal — Seçilen kamu ilanının tüm detaylarını gösteren erişilebilir modal.
 */
export function IlanDetayModal({ ilan, onClose }: IlanDetayModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!ilan) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [ilan, onClose]);

  if (!ilan) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ilan-modal-baslik"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#123C68]">
              {ilan.kurumTuru} • {ilan.istihdamTuru}
            </span>
            <p className="text-xs font-bold text-[#1769E0] pt-1">{ilan.kurum}</p>
            <h2 id="ilan-modal-baslik" className="text-lg sm:text-xl font-extrabold text-[#0B1F33]">
              {ilan.baslik}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Modalı kapat"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          <div className="bg-slate-50 rounded-xl p-3 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#1769E0]" aria-hidden="true" />
            <div>
              <span className="block text-slate-500">Kontenjan</span>
              <span className="font-bold text-[#0B1F33]">{ilan.kontenjan} Kişi</span>
            </div>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#1769E0]" aria-hidden="true" />
            <div>
              <span className="block text-slate-500">Şehir</span>
              <span className="font-bold text-[#0B1F33]">{ilan.sehir}</span>
            </div>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 flex items-center gap-2 col-span-2 sm:col-span-1">
            <Calendar className="w-4 h-4 text-[#1769E0]" aria-hidden="true" />
            <div>
              <span className="block text-slate-500">Son Başvuru</span>
              <span className="font-bold text-[#0B1F33]">{ilan.bitisTarihi}</span>
            </div>
          </div>
        </div>

        {(ilan.bolumler?.length || ilan.nitelikKodlari.length > 0) && (
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Aranan Bölümler &amp; Nitelik Kodları
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {ilan.bolumler?.map((b) => (
                <span key={b} className="text-xs font-medium px-2.5 py-1 rounded-lg bg-blue-50 text-[#123C68]">
                  {b}
                </span>
              ))}
              {ilan.nitelikKodlari.map((kod) => (
                <Link
                  key={kod}
                  href={`/kamu/nitelik-kodu/${kod}`}
                  className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-[#0B1F33] hover:bg-blue-50 hover:text-[#1769E0]"
                >
                  {kod}
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            İlan Şartları Özeti
          </h3>
          {(ilan.sartMaddeleri?.length || ilan.ozetSartlar.length) > 0 ? (
            <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 list-disc pl-4">
              {(ilan.sartMaddeleri?.length ? ilan.sartMaddeleri : ilan.ozetSartlar).map((sart, idx) => (
                <li key={idx}>{sart}</li>
              ))}
            </ul>
          ) : ilan.detayMetni ? (
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {ilan.detayMetni}
            </p>
          ) : null}
        </div>

        {(ilan.basvuruUrl || ilan.kaynakUrl).includes("kariyerkapisi.gov.tr") && (
          <p className="text-xs text-slate-600 bg-blue-50/70 border border-blue-200 rounded-xl px-3.5 py-2.5">
            Kariyer Kapısı&apos;nda e-Devlet ile giriş yaptıktan sonra kurum adını aratarak başvurabilirsiniz.
          </p>
        )}

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 min-h-[44px]"
          >
            Kapat
          </button>
          {(ilan.basvuruUrl || ilan.kaynakUrl).includes("kariyerkapisi.gov.tr") && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(ilan.kurum);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0B1F33] text-xs sm:text-sm font-semibold min-h-[44px]"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
              {copied ? "Kopyalandı" : "Kurum Adını Kopyala"}
            </button>
          )}
          <a
            href={ilan.basvuruUrl || ilan.kaynakUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1769E0] hover:bg-[#123C68] text-white text-xs sm:text-sm font-bold transition-colors min-h-[44px]"
          >
            Resmî Başvuru Sayfasına Git
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
