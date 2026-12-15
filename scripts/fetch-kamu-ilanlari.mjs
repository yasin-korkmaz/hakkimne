import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DATA_PATH = path.resolve(process.cwd(), "src/data/kamu-ilanlari.json");
const FETCH_TIMEOUT_MS = 15000;
const TR_MONTHS = {
  ocak: 1, şubat: 2, mart: 3, nisan: 4, mayıs: 5, haziran: 6,
  temmuz: 7, ağustos: 8, eylül: 9, ekim: 10, kasım: 11, aralık: 12,
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const trLower = (s) => s.toLocaleLowerCase("tr-TR");

function canonicalId(title) {
  const cleaned = title
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b\d{1,2}\s+[a-zçğıöşü]+\s*[-–]\s*\d{1,2}\s+[a-zçğıöşü]+\b/gi, " ")
    .replace(/\s+/g, " ").trim();
  return trLower(cleaned)
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s")
    .replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

function parseTurkishDateRange(title) {
  const m = title.match(/\(\s*(\d{1,2})\s+([a-zçğıöşü]+)\s*[-–]\s*(\d{1,2})\s+([a-zçğıöşü]+)\s*\)/i);
  if (!m) {
    const today = new Date().toISOString().slice(0, 10);
    return { baslangicTarihi: today, bitisTarihi: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10) };
  }
  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();
  const resolveYear = (mon) => (curMonth >= 11 && mon <= 2 ? curYear + 1 : curYear);
  const fmt = (d, mon) => `${resolveYear(mon)}-${String(mon).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return {
    baslangicTarihi: fmt(m[1], TR_MONTHS[trLower(m[2])] || curMonth),
    bitisTarihi: fmt(m[3], TR_MONTHS[trLower(m[4])] || curMonth),
  };
}

function parseKurumAndTitle(rawTitle) {
  const baslik = rawTitle.replace(/\(\s*\d{1,2}\s+[a-zçğıöşü]+\s*[-–]\s*\d{1,2}\s+[a-zçğıöşü]+\s*\)\s*$/i, "").replace(/\s+/g, " ").trim();
  const splitMatch = baslik.match(/^(.+?)\s+(?:\d+\s*(?:\([^)]*\)\s*)?(?:KİŞİLİK|SÖZLEŞMELİ|MEMUR|ZABITA|ADET|PERSONEL|İŞÇİ|TEKNİKER|MÜHENDİS)|SÖZLEŞMELİ\s*\(4\/B\))/i);
  const kurum = (splitMatch ? splitMatch[1] : baslik.split(/[-–:]/)[0]).trim().slice(0, 100);
  return { kurum, baslik };
}

function detectKurumTuru(kurum) {
  const l = trLower(kurum);
  if (l.includes("bakanlığı") || l.includes("bakanlık")) return "Bakanlık";
  if (l.includes("üniversitesi") || l.includes("üniversite")) return "Üniversite";
  if (l.includes("belediye") || l.includes("büyükşehir")) return "Belediye";
  return "KİT / Başkanlık";
}

function detectIstihdamTuru(baslik) {
  const l = trLower(baslik);
  if ((l.includes("memur") || l.includes("zabıta")) && !l.includes("sözleşmeli")) return "657 Kadrolu";
  if (l.includes("işçi")) return "Kamu İşçisi";
  return "4/B Sözleşmeli";
}

function detectKontenjan(baslik) {
  const m = baslik.match(/\b(\d{1,5})\s*(?:\([^)]*\)\s*)?(?:KİŞİLİK|KİŞİ|MEMUR|ZABITA|ADET|PERSONEL|İŞÇİ|SÖZLEŞMELİ)/i);
  return m ? parseInt(m[1], 10) : 1;
}

function detectOgrenimAndPuan(text) {
  const l = trLower(text);
  const hasOrta = l.includes("ortaöğretim") || l.includes("lise");
  const hasOn = l.includes("önlisans");
  const hasLisans = l.includes("lisans") && !l.includes("önlisans");
  const count = [hasOrta, hasOn, hasLisans].filter(Boolean).length;
  if (count > 1) return { ogrenimDuzeyi: "Karma", kpssPuanTuru: "KPSSP93" };
  if (hasOrta) return { ogrenimDuzeyi: "Ortaöğretim", kpssPuanTuru: "KPSSP94" };
  if (hasOn) return { ogrenimDuzeyi: "Önlisans", kpssPuanTuru: "KPSSP93" };
  if (hasLisans) return { ogrenimDuzeyi: "Lisans", kpssPuanTuru: "KPSSP3" };
  return { ogrenimDuzeyi: "Karma", kpssPuanTuru: l.includes("kpss") ? "KPSSP3" : "KPSS Şartsız" };
}

async function safeFetchText(url, options = {}) {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { "User-Agent": "HakkimNedir-KamuBot/1.0 (+https://hakkimnedir.com.tr)", ...(options.headers || {}) },
      ...options,
    });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    const ct = res.headers.get("content-type") || "";
    const charset = /windows-1254|iso-8859-9/i.test(ct) ? "windows-1254" : "utf-8";
    const decoded = new TextDecoder(charset).decode(buf);
    if (charset === "utf-8" && /charset=windows-1254/i.test(decoded)) {
      return new TextDecoder("windows-1254").decode(buf);
    }
    return decoded;
  } catch {
    return null;
  }
}

function parseAnnouncements(html, baseUrl) {
  if (!html) return [];
  const results = [];
  const linkRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const keywords = /(personel\s+alım|memur\s+alım|sözleşmeli\s+personel|zabıta\s+memuru|itfaiye\s+eri|sürekli\s+işçi|personel|memur|zabıta|sözleşmeli|alım|işçi|itfaiye|tekniker)/i;
  let match;
  while ((match = linkRegex.exec(html)) !== null) {
    const href = match[1].trim();
    const rawTitle = match[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (rawTitle.length < 15 || !keywords.test(rawTitle)) continue;
    const id = canonicalId(rawTitle);
    if (!id) continue;
    const { kurum, baslik } = parseKurumAndTitle(rawTitle);
    const { baslangicTarihi, bitisTarihi } = parseTurkishDateRange(rawTitle);
    const { ogrenimDuzeyi, kpssPuanTuru } = detectOgrenimAndPuan(rawTitle);
    const kaynakUrl = href.startsWith("http") ? href : new URL(href, baseUrl).toString();
    results.push({
      id, kurum, kurumTuru: detectKurumTuru(kurum), baslik,
      istihdamTuru: detectIstihdamTuru(baslik), ogrenimDuzeyi, kpssPuanTuru,
      tabanPuan: null, nitelikKodlari: [...new Set(rawTitle.match(/\b[23467]\d{3}\b/g) || [])],
      kontenjan: detectKontenjan(baslik), sehir: "Türkiye Geneli",
      baslangicTarihi, bitisTarihi, durum: "aktif", kaynakUrl,
      ozetSartlar: ["Resmî ilan metnindeki başvuru şartlarını inceleyiniz."],
    });
  }
  return results;
}

async function fetchSbbAllPages() {
  const baseUrl = "https://kamuilan.sbb.gov.tr/";
  const firstHtml = await safeFetchText(baseUrl);
  if (!firstHtml) return [];
  const all = [...parseAnnouncements(firstHtml, baseUrl)];
  const postBacks = [...new Set([...firstHtml.matchAll(/__doPostBack\(['"]([^'"]+)['"],\s*['"]([^'"]*)['"]\)/g)].map((m) => `${m[1]}|${m[2]}`))].slice(0, 8);
  const vs = firstHtml.match(/id="__VIEWSTATE"\s+value="([^"]+)"/)?.[1];
  const ev = firstHtml.match(/id="__EVENTVALIDATION"\s+value="([^"]+)"/)?.[1];
  if (vs && ev && postBacks.length > 0) {
    for (const pb of postBacks) {
      const [target, arg] = pb.split("|");
      const body = new URLSearchParams({ __EVENTTARGET: target, __EVENTARGUMENT: arg, __VIEWSTATE: vs, __EVENTVALIDATION: ev });
      const pageHtml = await safeFetchText(baseUrl, { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded" } });
      if (pageHtml) all.push(...parseAnnouncements(pageHtml, baseUrl));
      await sleep(250);
    }
  }
  return all;
}

async function fetchResmiGazeteLast7Days() {
  const all = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(Date.now() - i * 86400000);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const url = `https://www.resmigazete.gov.tr/ilanlar/eskiilanlar/${yyyy}/${mm}/${yyyy}${mm}${dd}-4.htm`;
    const html = await safeFetchText(url);
    if (html) all.push(...parseAnnouncements(html, url));
    await sleep(200);
  }
  return all;
}

async function enrichFromDetail(item) {
  const html = await safeFetchText(item.kaynakUrl);
  if (!html) return item;
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const codes = [...new Set([...item.nitelikKodlari, ...(text.match(/\b[23467]\d{3}\b/g) || [])])].slice(0, 10);
  const puanMatch = text.match(/(?:en\s+az|taban\s+puan[ıi]?)\s*(\d{2}(?:[.,]\d{1,2})?)\s*puan/i);
  const sehirMatch = text.match(/\b(Ankara|İstanbul|İzmir|Bursa|Antalya|Adana|Konya|Gaziantep|Eskişehir|Sivas|Trabzon|Samsun)\b/i);
  return { ...item, nitelikKodlari: codes, tabanPuan: puanMatch ? parseFloat(puanMatch[1].replace(",", ".")) : item.tabanPuan, sehir: sehirMatch ? sehirMatch[1] : item.sehir };
}

async function main() {
  const existing = JSON.parse(await readFile(DATA_PATH, "utf8"));
  const today = new Date().toISOString().slice(0, 10);
  const [sbbItems, rgItems] = await Promise.all([fetchSbbAllPages(), fetchResmiGazeteLast7Days()]);
  const fetchedRaw = [...sbbItems, ...rgItems];
  const updatedExisting = existing.map((i) => ({ ...i, durum: i.bitisTarihi && i.bitisTarihi < today ? "kapandi" : i.durum }));
  if (fetchedRaw.length === 0) {
    console.warn("[uyari] Kaynaklardan yeni ilan ayrıştırılamadı; mevcut veri korunuyor.");
    await writeFile(DATA_PATH, JSON.stringify(updatedExisting, null, 2) + "\n", "utf8");
    return;
  }
  const seenIds = new Set(updatedExisting.map((i) => i.id));
  const uniqueNew = [];
  for (const item of fetchedRaw) {
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    uniqueNew.push(await enrichFromDetail(item));
    await sleep(250);
  }
  const merged = [...uniqueNew, ...updatedExisting].map((i) => ({ ...i, durum: i.bitisTarihi && i.bitisTarihi < today ? "kapandi" : i.durum }));
  await writeFile(DATA_PATH, JSON.stringify(merged, null, 2) + "\n", "utf8");
  console.log(`[bilgi] ${uniqueNew.length} yeni ilan eklendi. Toplam: ${merged.length}`);
}

main().catch((err) => { console.error("[hata]", err); process.exit(1); });
