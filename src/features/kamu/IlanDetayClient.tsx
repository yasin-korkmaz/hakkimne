"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Share2,
  Star,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { KurumLogo } from "./KurumLogo";
import {
  EMPTY_PROFIL,
  formatTurkceTarih,
  getIlanSlug,
  getKalanGunBilgisi,
  hesaplaUygunluk,
  isProfilDolu,
  loadBelgeChecks,
  loadProfil,
  loadStringSet,
  saveBelgeChecks,
  saveStringSet,
  type KamuIlani,
  type KamuProfil,
} from "./kamuIlanUtils";

const GENEL_BELGELER = [
  "T.C. Kimlik Kartı / Nüfus Cüzdanı fotokopisi",
  "Mezuniyet belgesi veya e-Devlet barkodlu diploma",
  "KPSS sonuç belgesi (ilanda isteniyorsa)",
  "Adli sicil kaydı ve askerlik durum belgesi",
  "Fotoğraf ve ilanda belirtilen özel sertifika/belgeler",
];

interface IlanDetayClientProps {
  ilan: KamuIlani;
  benzerIlanlar: KamuIlani[];
}

export function IlanDetayClient({ ilan, benzerIlanlar }: IlanDetayClientProps) {
  const slug = getIlanSlug(ilan);
  const shareUrl = `${siteConfig.siteUrl}/kamu/ilan/${slug}/`;
  const isArsiv = ilan.aktif === false || ilan.durum === "kapandi";
  const kalan = getKalanGunBilgisi(ilan.bitisTarihi, !isArsiv);

  const [favori, setFavori] = useState(false);
  const [basvurdum, setBasvurdum] = useState(false);
  const [copied, setCopied] = useState(false);
  const [profil, setProfil] = useState<KamuProfil>(EMPTY_PROFIL);
  const [belgeChecks, setBelgeChecks] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setFavori(loadStringSet("favoriler").includes(slug));
    setBasvurdum(loadStringSet("basvurdum").includes(slug));
    setProfil(loadProfil());
    setBelgeChecks(loadBelgeChecks(slug));
  }, [slug]);

  const toggleFavori = () => {
    const list = loadStringSet("favoriler");
    const next = list.includes(slug) ? list.filter((x) => x !== slug) : [...list, slug];
    saveStringSet("favoriler", next);
    setFavori(next.includes(slug));
  };

  const toggleBasvurdum = () => {
    const list = loadStringSet("basvurdum");
    const next = list.includes(slug) ? list.filter((x) => x !== slug) : [...list, slug];
    saveStringSet("basvurdum", next);
    setBasvurdum(next.includes(slug));
  };

  const toggleBelge = (key: string) => {
    const next = { ...belgeChecks, [key]: !belgeChecks[key] };
    setBelgeChecks(next);
    saveBelgeChecks(slug, next);
  };

  const copyLink = () => {
    navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Süre çubuğu yüzdesi
  let progressPct = 0;
  if (!isArsiv && ilan.baslangicTarihi && ilan.bitisTarihi) {
    const s = new Date(`${ilan.baslangicTarihi}T00:00:00`).getTime();
    const e = new Date(`${ilan.bitisTarihi}T23:59:59`).getTime();
    if (e > s) {
      progressPct = Math.max(0, Math.min(100, Math.round(((Date.now() - s) / (e - s)) * 100)));
    }
  }

  const profilAktif = isProfilDolu(profil);
  const uygunluk = profilAktif ? hesaplaUygunluk(ilan, profil) : null;

  const ozetSatirlari: [string, string][] = [
    ["Durum", isArsiv ? "Süresi Doldu / Arşiv" : "Başvuruya Açık"],
    ...(ilan.ilanNo ? ([["İlan No", ilan.ilanNo]] as [string, string][]) : []),
    ["Başvuru Başlangıcı", formatTurkceTarih(ilan.baslangicTarihi)],
    ["Son Başvuru", formatTurkceTarih(ilan.bitisTarihi)],
    ["Kurum", ilan.kurum],
    ["İl", ilan.sehir],
    ["İlan / Kadro Türü", `${ilan.kurumTuru} · ${ilan.istihdamTuru}`],
    ["KPSS", ilan.tabanPuan ? `${ilan.kpssPuanTuru} (Min ${ilan.tabanPuan})` : ilan.kpssPuanTuru],
    ["Öğrenim Düzeyi", ilan.ogrenimDuzeyi],
    ["Kontenjan", ilan.kontenjanDagilimi ? `${ilan.kontenjan} (${ilan.kontenjanDagilimi})` : `${ilan.kontenjan}`],
    ...(ilan.yasSarti ? ([["Yaş Şartı", ilan.yasSarti]] as [string, string][]) : []),
    ...(ilan.yabanciDil ? ([["Yabancı Dil", ilan.yabanciDil]] as [string, string][]) : []),
    ...(ilan.basvuruSekli ? ([["Başvuru Şekli", ilan.basvuruSekli]] as [string, string][]) : []),
    ...(ilan.kaynak ? ([["Yayımlandığı Yer", ilan.kaynak]] as [string, string][]) : []),
    ...(ilan.ilkGorulmeTarihi ? ([["Sitede İlk Görülme", formatTurkceTarih(ilan.ilkGorulmeTarihi)]] as [string, string][]) : []),
  ];

  const shareText = encodeURIComponent(`${ilan.kurum} — ${ilan.baslik} (${ilan.kontenjan} kadro)`);
  const shareUrlEnc = encodeURIComponent(shareUrl);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
      {/* Üst Breadcrumb ve Başlık */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="hover:text-[#1769E0]">Ana Sayfa</Link>
        <span>&gt;</span>
        <Link href="/kamu/" className="hover:text-[#1769E0]">Kamu İlanları</Link>
        <span>&gt;</span>
        <span className="truncate max-w-[200px]">{ilan.kurum}</span>
        <span>&gt;</span>
        <span className="font-semibold text-[#0B1F33] truncate max-w-[240px]">{ilan.baslik}</span>
      </nav>

      {isArsiv && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3 text-sm text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" aria-hidden="true" />
          <span>Bu ilanın başvuru süresi sona erdi. Bilgiler referans amaçlı 30 gün boyunca arşivde tutulmaktadır.</span>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F33] tracking-tight">
            {ilan.baslik}{" "}
            <span className="text-[#1769E0] font-bold whitespace-nowrap">
              ({ilan.kontenjan} kadro)
            </span>
          </h1>
          <p className="text-sm font-medium text-slate-600">{ilan.kurum}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/kamu/"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Listeye dön
          </Link>
          <button
            type="button"
            onClick={toggleFavori}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              favori
                ? "bg-amber-50 border-amber-200 text-amber-700"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${favori ? "fill-amber-500 text-amber-500" : ""}`} aria-hidden="true" />
            {favori ? "Takip ediliyor" : "Takip et"}
          </button>
          <button
            type="button"
            onClick={toggleBasvurdum}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border transition-colors ${
              basvurdum
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            {basvurdum ? "Başvurdum ✓" : "Başvurdum"}
          </button>
        </div>
      </div>

      {/* 3 Sütunlu Ana İçerik */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_320px] gap-6 items-start">
        {/* Sol Sütun */}
        <aside className="min-w-0 overflow-hidden bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
          <div className="flex flex-col items-center text-center gap-3">
            <KurumLogo kurum={ilan.kurum} size="detail" />
            <p className="text-xs font-bold text-[#0B1F33] leading-snug">{ilan.kurum}</p>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-slate-500">Başvuru Süresi</span>
              <span className={kalan.tone === "urgent" ? "text-rose-600" : "text-[#1769E0]"}>{kalan.label}</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${isArsiv ? "bg-slate-400" : kalan.tone === "urgent" ? "bg-rose-500" : "bg-[#1769E0]"}`}
                style={{ width: `${isArsiv ? 100 : progressPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-2">
            {ilan.belgeUrl && (
              <a
                href={ilan.belgeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-[#0B1F33]"
              >
                <FileText className="w-4 h-4" aria-hidden="true" />
                İlan belgesini aç
              </a>
            )}
            <a
              href={ilan.basvuruUrl || ilan.kaynakUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1769E0] hover:bg-[#123C68] text-xs font-bold text-white transition-colors"
            >
              Kaynakta aç
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <p className="text-[11px] font-bold text-slate-500 inline-flex items-center gap-1">
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              Paylaş
            </p>
            <div className="grid grid-cols-2 gap-1.5 text-[11px] font-semibold">
              <a href={`https://wa.me/?text=${shareText}%20${shareUrlEnc}`} target="_blank" rel="noopener noreferrer" className="text-center px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100">WhatsApp</a>
              <a href={`https://t.me/share/url?url=${shareUrlEnc}&text=${shareText}`} target="_blank" rel="noopener noreferrer" className="text-center px-2.5 py-1.5 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100">Telegram</a>
              <a href={`https://twitter.com/intent/tweet?text=${shareText}&url=${shareUrlEnc}`} target="_blank" rel="noopener noreferrer" className="text-center px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200">X</a>
              <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${shareUrlEnc}`} target="_blank" rel="noopener noreferrer" className="text-center px-2.5 py-1.5 rounded-lg bg-blue-50 text-[#123C68] hover:bg-blue-100">LinkedIn</a>
              <button type="button" onClick={copyLink} className="col-span-2 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200">
                {copied ? <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" /> : <Copy className="w-3 h-3" aria-hidden="true" />}
                {copied ? "Kopyalandı" : "Linki Kopyala"}
              </button>
            </div>
          </div>
        </aside>

        {/* Orta Sütun: Özet Tablosu */}
        <main className="min-w-0 overflow-hidden bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-bold text-[#0B1F33]">İlan Özet Bilgileri</h2>
          <dl className="divide-y divide-slate-100 text-sm">
            {ozetSatirlari.map(([label, value]) => (
              <div key={label} className="py-3 grid grid-cols-1 sm:grid-cols-[160px_minmax(0,1fr)] gap-x-4 gap-y-1 items-start">
                <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                <dd className="text-xs sm:text-sm font-medium text-[#0B1F33] min-w-0 break-words text-left">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          {((ilan.bolumler?.length ?? 0) > 0 || ilan.nitelikKodlari.length > 0) && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Kabul Edilen Bölümler &amp; Nitelik Kodları
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {ilan.bolumler?.map((b) => (
                  <span key={b} className="text-xs font-medium px-2.5 py-1 rounded-lg bg-blue-50 text-[#123C68]">{b}</span>
                ))}
                {ilan.nitelikKodlari.map((kod) => (
                  <Link key={kod} href={`/kamu/nitelik-kodu/${kod}`} className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-[#0B1F33] hover:bg-blue-50 hover:text-[#1769E0]">
                    {kod}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {((ilan.sartMaddeleri?.length ?? 0) > 0 || ilan.detayMetni) && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Şartlar ve Açıklama</h3>
              {ilan.sartMaddeleri?.length ? (
                <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-slate-700">
                  {ilan.sartMaddeleri.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              ) : (
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{ilan.detayMetni}</p>
              )}
            </div>
          )}
        </main>

        {/* Sağ Sütun: 3 Kart */}
        <aside className="min-w-0 space-y-4 lg:col-span-2 xl:col-span-1">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h2 className="text-sm font-bold text-[#0B1F33]">Size Göre Değerlendirme (Girişsiz)</h2>
            {uygunluk ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">Uygunluk Puanı</span>
                  <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                    uygunluk.puan >= 75 ? "bg-emerald-50 text-emerald-700" : uygunluk.puan >= 45 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"
                  }`}>
                    %{uygunluk.puan} · {uygunluk.etiket}
                  </span>
                </div>
                <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                  {uygunluk.gerekceler.map((g, i) => <li key={i}>{g}</li>)}
                </ul>
                <p className="text-[11px] text-slate-500 pt-1">
                  Özel şart/sertifikayı resmi ilandan doğrulayın.
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-600 leading-relaxed">
                Uygunluk puanınızı görmek için{" "}
                <Link href="/kamu/" className="text-[#1769E0] font-semibold hover:underline">
                  Bana Göre Filtrele
                </Link>{" "}
                alanından profilinizi kaydedin. Kayıt gerekmez.
              </p>
            )}
          </div>

          {ilan.sinavTarihi && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
              <h2 className="text-sm font-bold text-[#0B1F33]">Sınav Takvimi</h2>
              <p className="text-xs text-slate-700">{formatTurkceTarih(ilan.sinavTarihi)}</p>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
            <h2 className="text-sm font-bold text-[#0B1F33]">İstenen Belgeler</h2>
            <p className="text-[11px] text-slate-500">Genel kamu başvuru hatırlatmaları (cihazınızda saklanır):</p>
            <div className="space-y-2">
              {GENEL_BELGELER.map((b, i) => {
                const key = `b${i}`;
                return (
                  <label key={key} className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(belgeChecks[key])}
                      onChange={() => toggleBelge(key)}
                      className="mt-0.5 rounded border-slate-300 text-[#1769E0] focus:ring-[#1769E0]"
                    />
                    <span className={belgeChecks[key] ? "line-through text-slate-400" : ""}>{b}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Arşiv ise Benzer Aktif İlan Önerileri */}
      {isArsiv && benzerIlanlar.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-slate-200">
          <h2 className="text-base font-bold text-[#0B1F33]">Benzer Aktif İlanlar</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {benzerIlanlar.map((b) => (
              <Link
                key={getIlanSlug(b)}
                href={`/kamu/ilan/${getIlanSlug(b)}/`}
                className="bg-white border border-slate-200 hover:border-[#1769E0] rounded-xl p-4 space-y-1.5 transition-colors"
              >
                <p className="text-xs font-semibold text-[#1769E0] truncate">{b.kurum}</p>
                <p className="text-sm font-bold text-[#0B1F33] line-clamp-2">{b.baslik}</p>
                <p className="text-[11px] text-slate-500">Son: {formatTurkceTarih(b.bitisTarihi)}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
