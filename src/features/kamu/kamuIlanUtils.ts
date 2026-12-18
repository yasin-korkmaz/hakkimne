import rawData from "@/data/kamu-ilanlari.json";
import kodlarRaw from "@/data/nitelik-kodlari.json";

export interface KamuIlani {
  id: string;
  slug?: string;
  kurum: string;
  kurumTuru: "Bakanlık" | "Belediye" | "Üniversite" | "KİT / Başkanlık";
  baslik: string;
  istihdamTuru: "657 Kadrolu" | "4/B Sözleşmeli" | "Kamu İşçisi" | "Sözleşmeli Personel";
  ogrenimDuzeyi: "Ortaöğretim" | "Önlisans" | "Lisans" | "Karma";
  kpssPuanTuru: "KPSSP3" | "KPSSP93" | "KPSSP94" | "KPSS Şartsız" | "Belirtilmedi / İlan metninde";
  tabanPuan: number | null;
  nitelikKodlari: string[];
  bolumler?: string[];
  detayMetni?: string;
  sartMaddeleri?: string[];
  ozetSartlar: string[];
  kontenjan: number;
  kontenjanDagilimi?: string | null;
  sehir: string;
  baslangicTarihi: string;
  bitisTarihi: string;
  durum: "aktif" | "kapandi";
  aktif?: boolean;
  ilkGorulmeTarihi?: string;
  arsivlenmeTarihi?: string | null;
  kaynak?: string;
  basvuruUrl?: string;
  kaynakUrl: string;
  belgeUrl?: string | null;
  sinavTarihi?: string | null;
  ilanNo?: string | null;
  yasSarti?: string | null;
  yabanciDil?: string | null;
  basvuruSekli?: string | null;
}

export interface KamuVeriDosyasi {
  sonGuncelleme: string | null;
  ilanlar: KamuIlani[];
}

export interface KamuProfil {
  ogrenim: "" | "Ortaöğretim" | "Önlisans" | "Lisans";
  puanTuru: "" | "KPSSP94" | "KPSSP93" | "KPSSP3" | "KPSS Şartsız";
  puan: string;
  nitelikVeyaBolum: string;
  sehir: string;
  ozelDurum: "" | "Engelli" | "Eski Hükümlü-TMY";
}

export interface UygunlukSonucu {
  puan: number;
  etiket: "Güçlü Uyum" | "Kısmi Uyum" | "Kısmi Bilgi · İlanı Doğrulayın" | "Uyumlu Görünmüyor";
  gerekceler: string[];
}

export const EMPTY_PROFIL: KamuProfil = {
  ogrenim: "",
  puanTuru: "",
  puan: "",
  nitelikVeyaBolum: "",
  sehir: "",
  ozelDurum: "",
};

const STORAGE_KEYS = {
  profil: "hakkimnedir_kamu_profil_v1",
  favoriler: "hakkimnedir_kamu_favoriler_v1",
  basvurdum: "hakkimnedir_kamu_basvurdum_v1",
  belgePrefix: "hakkimnedir_kamu_belge_v1_",
};

/**
 * getKamuData — JSON dosyasından sonGuncelleme ve ilan listesini güvenli biçimde okur.
 */
export function getKamuData(): KamuVeriDosyasi {
  if (Array.isArray(rawData)) {
    return { sonGuncelleme: null, ilanlar: rawData as KamuIlani[] };
  }
  const obj = rawData as { sonGuncelleme?: string; ilanlar?: KamuIlani[] };
  return {
    sonGuncelleme: obj.sonGuncelleme || null,
    ilanlar: Array.isArray(obj.ilanlar) ? obj.ilanlar : [],
  };
}

export function getIlanSlug(ilan: KamuIlani): string {
  return ilan.slug || ilan.id;
}

export function formatTurkceTarih(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function getKalanGunBilgisi(bitisTarihi: string, aktif = true) {
  if (!aktif) {
    return { days: -1, label: "Süresi Doldu", tone: "expired" as const };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(`${bitisTarihi}T23:59:59`);
  const days = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (days < 0) return { days, label: "Süresi Doldu", tone: "expired" as const };
  if (days === 0) return { days, label: "Son Gün!", tone: "urgent" as const };
  if (days <= 2) return { days, label: `Son ${days} Gün`, tone: "urgent" as const };
  if (days <= 7) return { days, label: `Son ${days} Gün`, tone: "soon" as const };
  return { days, label: `Son ${days} Gün`, tone: "normal" as const };
}

export function isYeniIlan(ilkGorulmeTarihi?: string): boolean {
  if (!ilkGorulmeTarihi) return false;
  const d = new Date(`${ilkGorulmeTarihi}T00:00:00`);
  const diffDays = (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= 3;
}

export function isProfilDolu(profil: KamuProfil): boolean {
  return Boolean(
    profil.ogrenim ||
      profil.puanTuru ||
      profil.puan.trim() ||
      profil.nitelikVeyaBolum.trim() ||
      profil.sehir.trim() ||
      profil.ozelDurum
  );
}

/**
 * hesaplaUygunluk — Şeffaf 0–100 uygunluk puanı ve gerekçe maddeleri üretir.
 * Eğitim (+35), KPSS türü/şartsız (+30), Taban puan (+15), Bölüm/Kod (+15), Şehir (+5).
 */
export function hesaplaUygunluk(ilan: KamuIlani, profil: KamuProfil): UygunlukSonucu {
  let puan = 0;
  const gerekceler: string[] = [];

  // 1. Eğitim (+35)
  if (!profil.ogrenim) {
    gerekceler.push("Öğrenim düzeyi girilmediği için eğitim puanı nötr hesaplandı.");
  } else if (ilan.ogrenimDuzeyi === "Karma" || ilan.ogrenimDuzeyi === profil.ogrenim) {
    puan += 35;
    gerekceler.push(`Eğitim uyumlu (+35): ${ilan.ogrenimDuzeyi}`);
  } else {
    gerekceler.push(`Eğitim uyuşmuyor (0): İlan ${ilan.ogrenimDuzeyi}, profil ${profil.ogrenim}.`);
  }

  // 2. KPSS Türü / Şartsız (+30)
  if (ilan.kpssPuanTuru === "KPSS Şartsız") {
    puan += 30;
    gerekceler.push("KPSS şartı aranmıyor (+30).");
  } else if (ilan.kpssPuanTuru === "Belirtilmedi / İlan metninde") {
    gerekceler.push("KPSS puan türü ilanda ayrıştırılamadı (nötr); resmi ilandan doğrulayın.");
  } else if (profil.puanTuru && profil.puanTuru === ilan.kpssPuanTuru) {
    puan += 30;
    gerekceler.push(`KPSS puan türü uyumlu (+30): ${ilan.kpssPuanTuru}`);
  } else if (profil.puanTuru) {
    gerekceler.push(`KPSS türü farklı (0): İlan ${ilan.kpssPuanTuru}.`);
  }

  // 3. Taban Puan (+15)
  const userScore = parseFloat(profil.puan.replace(",", "."));
  if (ilan.tabanPuan === null) {
    gerekceler.push("İlanda sabit taban puan sınırı belirtilmedi (nötr).");
  } else if (!Number.isNaN(userScore) && userScore >= ilan.tabanPuan) {
    puan += 15;
    gerekceler.push(`KPSS puanınız taban puanı karşılıyor (+15): ${userScore} ≥ ${ilan.tabanPuan}`);
  } else if (!Number.isNaN(userScore)) {
    gerekceler.push(`KPSS puanınız taban puanın altında (0): ${userScore} < ${ilan.tabanPuan}`);
  }

  // 4. Bölüm / Nitelik Kodu (+15)
  const query = profil.nitelikVeyaBolum.trim().toLocaleLowerCase("tr-TR");
  if (!query) {
    gerekceler.push("Bölüm veya nitelik kodu girilmedi.");
  } else {
    const kodObj = (kodlarRaw as { kod: string; bolumler: string[] }[]).find(
      (k) => k.kod === query
    );
    const terms = [query, ...(kodObj?.bolumler || []).map((b) => b.toLocaleLowerCase("tr-TR"))];
    const haystack = `${ilan.baslik} ${ilan.detayMetni || ""} ${(ilan.bolumler || []).join(" ")}`.toLocaleLowerCase("tr-TR");
    const matchedCode = ilan.nitelikKodlari.some((k) => k === query);
    const matchedText = terms.some((t) => t.length > 2 && !t.includes("tüm ") && haystack.includes(t));
    if (matchedCode || matchedText) {
      puan += 15;
      gerekceler.push(
        matchedCode
          ? `Tam nitelik kodu eşleşmesi (+15): ${query}`
          : "Bölüm/alan kelimesi ilanda geçiyor (+15)."
      );
    } else {
      gerekceler.push("Girilen kod/bölüm ilanın özetinde doğrudan görülmedi (0).");
    }
  }

  // 5. Şehir (+5)
  const userCity = profil.sehir.trim().toLocaleLowerCase("tr-TR");
  const ilanCity = (ilan.sehir || "").toLocaleLowerCase("tr-TR");
  if (!userCity || ilanCity.includes("türkiye geneli") || ilanCity.includes("81 il") || ilanCity.includes(userCity)) {
    puan += 5;
    gerekceler.push("Şehir tercihi uyumlu (+5).");
  }

  const hasNotr =
    ilan.kpssPuanTuru === "Belirtilmedi / İlan metninde" || ilan.tabanPuan === null;
  const hasConflict =
    (Boolean(profil.ogrenim) &&
      ilan.ogrenimDuzeyi !== "Karma" &&
      ilan.ogrenimDuzeyi !== profil.ogrenim) ||
    (ilan.tabanPuan !== null && !Number.isNaN(userScore) && userScore < ilan.tabanPuan);

  const etiket: UygunlukSonucu["etiket"] =
    puan >= 75
      ? "Güçlü Uyum"
      : puan >= 45
      ? "Kısmi Uyum"
      : hasNotr && !hasConflict
      ? "Kısmi Bilgi · İlanı Doğrulayın"
      : "Uyumlu Görünmüyor";

  return { puan, etiket, gerekceler };
}

export function loadProfil(): KamuProfil {
  if (typeof window === "undefined") return EMPTY_PROFIL;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.profil);
    return raw ? { ...EMPTY_PROFIL, ...JSON.parse(raw) } : EMPTY_PROFIL;
  } catch {
    return EMPTY_PROFIL;
  }
}

export function saveProfil(profil: KamuProfil): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.profil, JSON.stringify(profil));
  } catch {}
}

export function loadStringSet(key: "favoriler" | "basvurdum"): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS[key]);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStringSet(key: "favoriler" | "basvurdum", list: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEYS[key], JSON.stringify([...new Set(list)]));
  } catch {}
}

export function loadBelgeChecks(slug: string): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEYS.belgePrefix}${slug}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveBelgeChecks(slug: string, state: Record<string, boolean>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${STORAGE_KEYS.belgePrefix}${slug}`, JSON.stringify(state));
  } catch {}
}
