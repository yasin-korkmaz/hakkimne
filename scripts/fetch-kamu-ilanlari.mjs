import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DATA_PATH = path.resolve(process.cwd(), "src/data/kamu-ilanlari.json");
const FETCH_TIMEOUT_MS = 15000;

/**
 * Kurum adından kurum türünü tahmin eder.
 */
function detectKurumTuru(text) {
  const lower = text.toLowerCase();
  if (lower.includes("belediye")) return "Belediye";
  if (lower.includes("üniversite")) return "Üniversite";
  if (lower.includes("bakanlığ") || lower.includes("bakanlık")) return "Bakanlık";
  return "KİT / Başkanlık";
}

/**
 * Metinden öğrenim düzeyini çıkarır.
 */
function detectOgrenimDuzeyi(text) {
  const lower = text.toLowerCase();
  const hasOrta = lower.includes("ortaöğretim") || lower.includes("lise");
  const hasOn = lower.includes("önlisans");
  const hasLisans = lower.includes("lisans") && !lower.includes("önlisans");
  const count = [hasOrta, hasOn, hasLisans].filter(Boolean).length;
  if (count > 1) return "Karma";
  if (hasOn) return "Önlisans";
  if (hasLisans) return "Lisans";
  if (hasOrta) return "Ortaöğretim";
  return "Karma";
}

/**
 * Metinden KPSS puan türünü çıkarır.
 */
function detectKpssPuanTuru(text) {
  const upper = text.toUpperCase();
  if (upper.includes("KPSSP93") || upper.includes("P93")) return "KPSSP93";
  if (upper.includes("KPSSP3") || upper.includes("P3")) return "KPSSP3";
  if (upper.includes("KPSSP94") || upper.includes("P94")) return "KPSSP94";
  if (upper.includes("KPSS")) return "KPSSP93";
  return "KPSS Şartsız";
}

/**
 * Metin içinde geçen 4 haneli ÖSYM nitelik kodlarını ayıklar.
 */
function extractNitelikKodlari(text) {
  const matches = text.match(/\b[23467]\d{3}\b/g) || [];
  return [...new Set(matches)].slice(0, 8);
}

/**
 * Başlıktan URL dostu benzersiz kimlik üretir.
 */
function slugifyId(text) {
  return text
    .toLowerCase()
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

/**
 * Verilen URL'den HTML metni çeker; hata durumunda null döner.
 */
async function safeFetchText(url) {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { "User-Agent": "HakkimNedir-KamuBot/1.0 (+https://hakkimnedir.com.tr)" },
    });
    if (!res.ok) {
      console.warn(`[uyari] ${url} HTTP ${res.status} döndü.`);
      return null;
    }
    return await res.text();
  } catch (err) {
    console.warn(`[uyari] ${url} erişilemedi: ${err.message}`);
    return null;
  }
}

/**
 * HTML içinden kamu alım ilanı bağlantıları ve başlıklarını ayrıştırır.
 */
function parseHtmlAnnouncements(html, baseUrl, defaultEnd) {
  if (!html) return [];
  const results = [];
  const linkRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const keywords = /(personel|memur|zabıta|sözleşmeli|alım|işçi|itfaiye|tekniker)/i;

  let match;
  while ((match = linkRegex.exec(html)) !== null) {
    const href = match[1].trim();
    const rawTitle = match[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (rawTitle.length < 15 || !keywords.test(rawTitle)) continue;

    const kaynakUrl = href.startsWith("http") ? href : new URL(href, baseUrl).toString();
    const id = slugifyId(rawTitle);
    if (!id) continue;

    results.push({
      id,
      kurum: rawTitle.split(/[-–:]/)[0].trim().slice(0, 80),
      kurumTuru: detectKurumTuru(rawTitle),
      baslik: rawTitle.slice(0, 140),
      istihdamTuru: rawTitle.toLowerCase().includes("657") ? "657 Kadrolu" : "4/B Sözleşmeli",
      ogrenimDuzeyi: detectOgrenimDuzeyi(rawTitle),
      kpssPuanTuru: detectKpssPuanTuru(rawTitle),
      tabanPuan: null,
      nitelikKodlari: extractNitelikKodlari(rawTitle),
      kontenjan: 1,
      sehir: "Türkiye Geneli",
      baslangicTarihi: new Date().toISOString().slice(0, 10),
      bitisTarihi: defaultEnd,
      durum: "aktif",
      kaynakUrl,
      ozetSartlar: ["Resmî ilan metnindeki başvuru şartlarını inceleyiniz."],
    });
  }
  return results;
}

async function main() {
  const rawExisting = await readFile(DATA_PATH, "utf8");
  const existing = JSON.parse(rawExisting);
  const today = new Date().toISOString().slice(0, 10);
  const defaultEnd = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);

  const [rgHtml, sbbHtml] = await Promise.all([
    safeFetchText("https://www.resmigazete.gov.tr/"),
    safeFetchText("https://kamuilan.sbb.gov.tr/"),
  ]);

  const fetched = [
    ...parseHtmlAnnouncements(rgHtml, "https://www.resmigazete.gov.tr/", defaultEnd),
    ...parseHtmlAnnouncements(sbbHtml, "https://kamuilan.sbb.gov.tr/", defaultEnd),
  ];

  // Geçmiş kayıtları silmeden süresi dolanları 'kapandi' olarak işaretle
  const updatedExisting = existing.map((item) => ({
    ...item,
    durum: item.bitisTarihi && item.bitisTarihi < today ? "kapandi" : item.durum,
  }));

  if (fetched.length === 0) {
    console.warn("[uyari] Kaynaklardan yeni ilan ayrıştırılamadı; mevcut veri korunuyor.");
    await writeFile(DATA_PATH, JSON.stringify(updatedExisting, null, 2) + "\n", "utf8");
    return;
  }

  const seenIds = new Set(updatedExisting.map((i) => i.id));
  const seenUrls = new Set(updatedExisting.map((i) => i.kaynakUrl));
  const newlyAdded = fetched.filter(
    (item) => !seenIds.has(item.id) && !seenUrls.has(item.kaynakUrl)
  );

  const merged = [...newlyAdded, ...updatedExisting];
  await writeFile(DATA_PATH, JSON.stringify(merged, null, 2) + "\n", "utf8");
  console.log(`[bilgi] ${newlyAdded.length} yeni ilan eklendi. Toplam: ${merged.length}`);
}

main().catch((err) => {
  console.error("[hata] fetch-kamu-ilanlari başarısız:", err);
  process.exit(1);
});
