"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Search,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { KurumLogo } from "./KurumLogo";
import {
  EMPTY_PROFIL,
  formatTurkceTarih,
  getIlanSlug,
  getKalanGunBilgisi,
  getKamuData,
  hesaplaUygunluk,
  isProfilDolu,
  isYeniIlan,
  loadProfil,
  loadStringSet,
  saveProfil,
  saveStringSet,
  type KamuIlani,
  type KamuProfil,
} from "./kamuIlanUtils";

export type { KamuIlani };

const PAGE_SIZE = 15;
const { ilanlar: TUM_ILANLAR } = getKamuData();
const AKTIF_ILANLAR = TUM_ILANLAR.filter((i) => i.aktif !== false && i.durum !== "kapandi");

type QuickPill =
  | "tumu"
  | "yeni"
  | "son3"
  | "kpsssiz"
  | "kaydettiklerim"
  | "uygunlar";

/**
 * KamuIlanlariTab — Sol yapışkan filtre paneli, Bana Göre Filtrele şeridi,
 * URL query senkronizasyonu ve sayfa başına 15 yatay kartlık liste görünümü.
 */
export function KamuIlanlariTab() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const listTopRef = useRef<HTMLDivElement>(null);

  const [arama, setArama] = useState(searchParams.get("q") || "");
  const [kurumTuru, setKurumTuru] = useState(searchParams.get("tur") || "Tümü");
  const [ogrenim, setOgrenim] = useState(searchParams.get("ogrenim") || "Tümü");
  const [sonBasvuru, setSonBasvuru] = useState(searchParams.get("sure") || "Tümü");
  const [sehir, setSehir] = useState(searchParams.get("sehir") || "Tümü");
  const [sira, setSira] = useState(searchParams.get("sira") || "yakin");
  const [pill, setPill] = useState<QuickPill>((searchParams.get("hizli") as QuickPill) || "tumu");
  const [sayfa, setSayfa] = useState(Math.max(1, Number(searchParams.get("sayfa") || 1)));
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Girişsiz localStorage profil ve favori takibi
  const [profil, setProfil] = useState<KamuProfil>(EMPTY_PROFIL);
  const [profilAcik, setProfilAcik] = useState(false);
  const [sadeceUygunlar, setSadeceUygunlar] = useState(false);
  const [favoriler, setFavoriler] = useState<string[]>([]);

  useEffect(() => {
    setProfil(loadProfil());
    setFavoriler(loadStringSet("favoriler"));
  }, []);

  // Filtre değişikliklerini URL query parametrelerine yansıt
  useEffect(() => {
    const p = new URLSearchParams();
    if (arama.trim()) p.set("q", arama.trim());
    if (kurumTuru !== "Tümü") p.set("tur", kurumTuru);
    if (ogrenim !== "Tümü") p.set("ogrenim", ogrenim);
    if (sonBasvuru !== "Tümü") p.set("sure", sonBasvuru);
    if (sehir !== "Tümü") p.set("sehir", sehir);
    if (sira !== "yakin") p.set("sira", sira);
    if (pill !== "tumu") p.set("hizli", pill);
    if (sayfa > 1) p.set("sayfa", String(sayfa));
    const qs = p.toString();
    router.replace(qs ? `/kamu/?${qs}` : "/kamu/", { scroll: false });
  }, [arama, kurumTuru, ogrenim, sonBasvuru, sehir, sira, pill, sayfa, router]);

  const sehirSecenekleri = useMemo(() => {
    const set = new Set<string>();
    for (const i of AKTIF_ILANLAR) {
      if (i.sehir && i.sehir !== "Türkiye Geneli") set.add(i.sehir);
    }
    return ["Tümü", "Türkiye Geneli", ...Array.from(set).sort((a, b) => a.localeCompare(b, "tr-TR"))];
  }, []);

  const profilAktif = isProfilDolu(profil);

  const toggleFavori = (slug: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFavoriler((prev) => {
      const next = prev.includes(slug) ? prev.filter((x) => x !== slug) : [...prev, slug];
      saveStringSet("favoriler", next);
      return next;
    });
  };

  const resetFilters = () => {
    setArama("");
    setKurumTuru("Tümü");
    setOgrenim("Tümü");
    setSonBasvuru("Tümü");
    setSehir("Tümü");
    setSira("yakin");
    setPill("tumu");
    setSadeceUygunlar(false);
    setSayfa(1);
  };

  const handleSaveProfil = (e: React.FormEvent) => {
    e.preventDefault();
    saveProfil(profil);
    setProfilAcik(false);
  };

  const islenmisListe = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase("tr-TR");
    const list = AKTIF_ILANLAR.map((ilan) => ({
      ilan,
      slug: getIlanSlug(ilan),
      kalan: getKalanGunBilgisi(ilan.bitisTarihi, ilan.aktif !== false),
      uygunluk: profilAktif ? hesaplaUygunluk(ilan, profil) : null,
      yeni: isYeniIlan(ilan.ilkGorulmeTarihi),
    })).filter(({ ilan, slug, kalan, uygunluk, yeni }) => {
      if (kurumTuru !== "Tümü" && ilan.kurumTuru !== kurumTuru) return false;
      if (ogrenim !== "Tümü" && ilan.ogrenimDuzeyi !== ogrenim) return false;
      if (sehir !== "Tümü" && !ilan.sehir.toLocaleLowerCase("tr-TR").includes(sehir.toLocaleLowerCase("tr-TR"))) {
        return false;
      }
      if (sonBasvuru === "bugun" && kalan.days !== 0) return false;
      if (sonBasvuru === "son3" && (kalan.days < 0 || kalan.days > 3)) return false;
      if (sonBasvuru === "son7" && (kalan.days < 0 || kalan.days > 7)) return false;
      if (sonBasvuru === "7plus" && kalan.days <= 7) return false;

      if (pill === "yeni" && !yeni) return false;
      if (pill === "son3" && (kalan.days < 0 || kalan.days > 3)) return false;
      if (pill === "kpsssiz" && ilan.kpssPuanTuru !== "KPSS Şartsız") return false;
      if (pill === "kaydettiklerim" && !favoriler.includes(slug)) return false;
      if ((pill === "uygunlar" || sadeceUygunlar) && uygunluk && uygunluk.puan < 45) return false;

      if (!q) return true;
      return (
        ilan.kurum.toLocaleLowerCase("tr-TR").includes(q) ||
        ilan.baslik.toLocaleLowerCase("tr-TR").includes(q) ||
        ilan.sehir.toLocaleLowerCase("tr-TR").includes(q) ||
        ilan.nitelikKodlari.some((k) => k.toLocaleLowerCase("tr-TR").includes(q))
      );
    });

    list.sort((a, b) => {
      if (sira === "uzak") return b.ilan.bitisTarihi.localeCompare(a.ilan.bitisTarihi);
      if (sira === "yeni") return (b.ilan.ilkGorulmeTarihi || "").localeCompare(a.ilan.ilkGorulmeTarihi || "");
      if (sira === "kontenjan") return (b.ilan.kontenjan || 0) - (a.ilan.kontenjan || 0);
      if (sira === "uygun" && profilAktif) return (b.uygunluk?.puan || 0) - (a.uygunluk?.puan || 0);
      return a.ilan.bitisTarihi.localeCompare(b.ilan.bitisTarihi);
    });

    return list;
  }, [arama, kurumTuru, ogrenim, sonBasvuru, sehir, sira, pill, sadeceUygunlar, favoriler, profil, profilAktif]);

  const toplamSayfa = Math.max(1, Math.ceil(islenmisListe.length / PAGE_SIZE));
  const aktifSayfa = Math.min(sayfa, toplamSayfa);
  const sayfaIlanlari = islenmisListe.slice((aktifSayfa - 1) * PAGE_SIZE, aktifSayfa * PAGE_SIZE);

  const changePage = (next: number) => {
    setSayfa(Math.max(1, Math.min(toplamSayfa, next)));
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const renderFilterForm = () => (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-[#0B1F33] mb-1.5">Ara</label>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={arama}
            onChange={(e) => { setArama(e.target.value); setSayfa(1); }}
            placeholder="Kurum, başlık, şehir, kod..."
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-[#0B1F33] mb-1.5">Kurum Türü</label>
        <select
          value={kurumTuru}
          onChange={(e) => { setKurumTuru(e.target.value); setSayfa(1); }}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
        >
          <option value="Tümü">Tüm Kurum Türleri</option>
          <option value="Bakanlık">Bakanlık</option>
          <option value="Belediye">Belediye</option>
          <option value="Üniversite">Üniversite</option>
          <option value="KİT / Başkanlık">KİT / Başkanlık</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold text-[#0B1F33] mb-1.5">Öğrenim Düzeyi</label>
        <select
          value={ogrenim}
          onChange={(e) => { setOgrenim(e.target.value); setSayfa(1); }}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
        >
          <option value="Tümü">Tümü</option>
          <option value="Ortaöğretim">Ortaöğretim (Lise)</option>
          <option value="Önlisans">Önlisans</option>
          <option value="Lisans">Lisans</option>
          <option value="Karma">Karma</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold text-[#0B1F33] mb-1.5">Son Başvuru</label>
        <select
          value={sonBasvuru}
          onChange={(e) => { setSonBasvuru(e.target.value); setSayfa(1); }}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
        >
          <option value="Tümü">Tümü</option>
          <option value="bugun">Bugün</option>
          <option value="son3">Son 3 Gün</option>
          <option value="son7">Son 7 Gün</option>
          <option value="7plus">7+ Gün</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold text-[#0B1F33] mb-1.5">Şehir</label>
        <select
          value={sehir}
          onChange={(e) => { setSehir(e.target.value); setSayfa(1); }}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
        >
          {sehirSecenekleri.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold text-[#0B1F33] mb-1.5">Sıralama</label>
        <select
          value={sira}
          onChange={(e) => { setSira(e.target.value); setSayfa(1); }}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
        >
          <option value="yakin">En Yakın Son Başvuru</option>
          <option value="uzak">En Uzak Son Başvuru</option>
          <option value="yeni">Yeni Eklenenler</option>
          <option value="kontenjan">En Yüksek Kontenjan</option>
          <option value="uygun">Bana En Uygun</option>
        </select>
      </div>

      <button
        type="button"
        onClick={resetFilters}
        className="w-full py-2 text-xs font-semibold text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
      >
        Filtreleri Temizle
      </button>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Bana Göre Filtrele Şeridi (Girişsiz localStorage) */}
      <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#1769E0] text-white flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0B1F33]">
                {profilAktif ? "Profilin Hazır (Kayıt gerekmez)" : "Bana Göre Filtrele"}
              </p>
              <p className="text-xs text-slate-600 truncate">
                {profilAktif
                  ? [profil.ogrenim, profil.puanTuru, profil.puan ? `${profil.puan} puan` : "", profil.sehir]
                      .filter(Boolean)
                      .join(" · ")
                  : "Öğrenim ve KPSS puanını gir, uygunluk rozetlerini gör. Kayıt gerekmez."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {profilAktif && (
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#123C68] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={sadeceUygunlar}
                  onChange={(e) => { setSadeceUygunlar(e.target.checked); setSayfa(1); }}
                  className="rounded border-slate-300 text-[#1769E0] focus:ring-[#1769E0]"
                />
                Sadece Uygunlar
              </label>
            )}
            <button
              type="button"
              onClick={() => setProfilAcik((p) => !p)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs font-bold text-[#1769E0] hover:bg-blue-50"
            >
              {profilAktif ? "Düzenle" : "Profil Oluştur"}
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${profilAcik ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
          </div>
        </div>

        {profilAcik && (
          <form onSubmit={handleSaveProfil} className="mt-4 pt-4 border-t border-blue-200/70 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <select
              value={profil.ogrenim}
              onChange={(e) => setProfil({ ...profil, ogrenim: e.target.value as KamuProfil["ogrenim"] })}
              className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              <option value="">Öğrenim</option>
              <option value="Ortaöğretim">Lise / Ortaöğretim</option>
              <option value="Önlisans">Önlisans</option>
              <option value="Lisans">Lisans</option>
            </select>
            <select
              value={profil.puanTuru}
              onChange={(e) => setProfil({ ...profil, puanTuru: e.target.value as KamuProfil["puanTuru"] })}
              className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              <option value="">KPSS Türü</option>
              <option value="KPSSP94">KPSS P94</option>
              <option value="KPSSP93">KPSS P93</option>
              <option value="KPSSP3">KPSS P3</option>
              <option value="KPSS Şartsız">KPSS&apos;siz</option>
            </select>
            <input
              type="text"
              value={profil.puan}
              onChange={(e) => setProfil({ ...profil, puan: e.target.value })}
              placeholder="KPSS Puanı (ör. 78.5)"
              className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={profil.nitelikVeyaBolum}
              onChange={(e) => setProfil({ ...profil, nitelikVeyaBolum: e.target.value })}
              placeholder="Kod veya bölüm (3249)"
              className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={profil.sehir}
              onChange={(e) => setProfil({ ...profil, sehir: e.target.value })}
              placeholder="Tercih edilen şehir"
              className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            />
            <button
              type="submit"
              className="px-3 py-2 text-xs font-bold bg-[#1769E0] hover:bg-[#123C68] text-white rounded-lg"
            >
              Kaydet &amp; Uygula
            </button>
          </form>
        )}
      </div>

      {/* Ana 2 Sütunlu Düzen: Sol Sticky Filtre + Sağ Liste */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
        {/* Mobil Filtre Butonu */}
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-white border border-slate-200 rounded-xl text-sm font-bold text-[#0B1F33]"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#1769E0]" aria-hidden="true" />
            Filtrele &amp; Sırala
          </button>
        </div>

        {/* Mobil Filtre Çekmecesi */}
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end lg:hidden" onClick={() => setMobileFiltersOpen(false)}>
            <div className="w-80 max-w-full bg-white h-full p-5 overflow-y-auto space-y-4" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="font-bold text-[#0B1F33]">Filtreler</span>
                <button type="button" onClick={() => setMobileFiltersOpen(false)} aria-label="Kapat">
                  <X className="w-5 h-5 text-slate-500" aria-hidden="true" />
                </button>
              </div>
              {renderFilterForm()}
            </div>
          </div>
        )}

        {/* Desktop Sol Sticky Filtre Paneli */}
        <aside className="hidden lg:block sticky top-6 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          {renderFilterForm()}
        </aside>

        {/* Sağ Ana Liste */}
        <div ref={listTopRef} className="space-y-4 min-w-0">
          {/* Üst Özet ve Hızlı Filtre Hapları */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-xs sm:text-sm font-semibold text-slate-600">
              <span className="text-[#0B1F33] font-extrabold">{islenmisListe.length}</span> ilan bulundu · sayfa {aktifSayfa}/{toplamSayfa}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {([
              ["tumu", "Tümü"],
              ["yeni", "Yeni Eklenenler"],
              ["son3", "Son 3 Gün"],
              ["kpsssiz", "KPSS Şartsız"],
              ["kaydettiklerim", `Kaydettiklerim (${favoriler.length})`],
              ["uygunlar", "Sadece Uygunlar"],
            ] as [QuickPill, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => { setPill(key); setSayfa(1); }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  pill === key
                    ? "bg-[#0B1F33] text-white"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Tek Sütunlu Yatay Kartlar */}
          {sayfaIlanlari.length > 0 ? (
            <div className="space-y-3">
              {sayfaIlanlari.map(({ ilan, slug, kalan, uygunluk, yeni }) => {
                const isFav = favoriler.includes(slug);
                const kalanBadgeClass =
                  kalan.tone === "urgent"
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : kalan.tone === "soon"
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : "bg-slate-100 text-slate-600 border-slate-200";
                return (
                  <Link
                    key={slug}
                    href={`/kamu/ilan/${slug}/`}
                    className="group flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 bg-white border border-slate-200 hover:border-[#1769E0] rounded-2xl p-4 transition-all hover:shadow-xs"
                  >
                    <KurumLogo kurum={ilan.kurum} size="list" />

                    <div className="flex-1 min-w-0 space-y-1">
                      <h3 className="text-sm sm:text-base font-bold text-[#0B1F33] group-hover:text-[#1769E0] transition-colors line-clamp-2">
                        {ilan.baslik}
                      </h3>
                      <p className="text-xs text-slate-600 truncate">
                        {ilan.kurum} · {ilan.kaynak || "Kamu İlan"}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] font-medium">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">{ilan.sehir}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">{ilan.ogrenimDuzeyi}</span>
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-[#123C68]">{ilan.kontenjan} kadro</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">{ilan.kpssPuanTuru}</span>
                        {yeni && (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">Yeni</span>
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                      <div className="flex sm:flex-col items-center sm:items-end gap-1.5">
                        <span className="text-[11px] text-slate-500 whitespace-nowrap">
                          Son: {formatTurkceTarih(ilan.bitisTarihi)}
                        </span>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${kalanBadgeClass}`}>
                          {kalan.label}
                        </span>
                        {uygunluk && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${
                              uygunluk.puan >= 75
                                ? "bg-emerald-50 text-emerald-700"
                                : uygunluk.puan >= 45
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            %{uygunluk.puan} {uygunluk.etiket}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => toggleFavori(slug, e)}
                        aria-label={isFav ? "Kaydedilenlerden çıkar" : "Kaydet"}
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition-colors ${
                          isFav
                            ? "bg-amber-50 border-amber-200 text-amber-700"
                            : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${isFav ? "fill-amber-500 text-amber-500" : ""}`} aria-hidden="true" />
                        {isFav ? "Kaydedildi" : "Kaydet"}
                      </button>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
              <p className="text-sm font-bold text-[#0B1F33]">Eşleşen ilan bulunamadı</p>
              <p className="text-xs text-slate-500">Filtreleri temizleyerek tüm güncel ilanları görebilirsiniz.</p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2 px-4 py-2 text-xs font-bold bg-[#1769E0] text-white rounded-lg"
              >
                Filtreleri Temizle
              </button>
            </div>
          )}

          {/* Sayfalama */}
          {toplamSayfa > 1 && (
            <nav aria-label="Sayfalama" className="flex items-center justify-center gap-2 pt-4">
              <button
                type="button"
                disabled={aktifSayfa <= 1}
                onClick={() => changePage(aktifSayfa - 1)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                Önceki
              </button>
              <span className="text-xs font-semibold text-slate-600 px-2">
                {aktifSayfa} / {toplamSayfa}
              </span>
              <button
                type="button"
                disabled={aktifSayfa >= toplamSayfa}
                onClick={() => changePage(aktifSayfa + 1)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50"
              >
                Sonraki
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
