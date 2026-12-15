import { writeFile } from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer-core";

const DATA_PATH = path.resolve(process.cwd(), "src/data/kamu-ilanlari.json");
const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const TR_MONTHS = {
  ocak: 1, şubat: 2, mart: 3, nisan: 4, mayıs: 5, haziran: 6,
  temmuz: 7, ağustos: 8, eylül: 9, ekim: 10, kasım: 11, aralık: 12,
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const trLower = (s) => (s || "").toLocaleLowerCase("tr-TR");

function cleanTitle(raw) {
  return raw
    .replace(/\(?\s*\d{1,2}\s+[a-zçğıöşü]+\s*[-–]\s*\d{1,2}\s+[a-zçğıöşü]+\s*\)?\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function canonicalId(title) {
  const cleaned = cleanTitle(title).replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  return trLower(cleaned)
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s")
    .replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

function parseTurkishDateRange(title) {
  const m = title.match(/\(?\s*(\d{1,2})\s+([a-zçğıöşü]+)\s*[-–]\s*(\d{1,2})\s+([a-zçğıöşü]+)\s*\)?/i);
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

function extractBolumler(text) {
  const candidates = [
    "Bilgisayar Programcılığı", "Adalet", "Büro Yönetimi", "Muhasebe", "Maliye", "İktisat",
    "İşletme", "Hukuk", "Hemşirelik", "Mühendislik", "İnşaat", "Elektrik", "Makine",
    "Sivil Savunma ve İtfaiyecilik", "Özel Güvenlik", "Tıbbi Sekreterlik", "Çocuk Gelişimi",
  ];
  const l = trLower(text);
  return candidates.filter((b) => l.includes(trLower(b)));
}

function buildItem(rawTitle, kaynakUrl, extra = {}) {
  const id = canonicalId(rawTitle);
  if (!id) return null;
  const baslik = cleanTitle(rawTitle);
  const splitMatch = baslik.match(/^(.+?)\s+(?:\d+\s*(?:\([^)]*\)\s*)?(?:KİŞİLİK|SÖZLEŞMELİ|MEMUR|ZABITA|ADET|PERSONEL|İŞÇİ|TEKNİKER|MÜHENDİS)|SÖZLEŞMELİ\s*\(4\/B\))/i);
  const kurum = cleanTitle(extra.kurum || (splitMatch ? splitMatch[1] : baslik.split(/[-–:]/)[0])).slice(0, 100);
  const lKurum = trLower(kurum);
  const kurumTuru = lKurum.includes("bakanlığ") || lKurum.includes("bakanlık") ? "Bakanlık"
    : lKurum.includes("üniversite") ? "Üniversite"
    : lKurum.includes("belediye") || lKurum.includes("büyükşehir") ? "Belediye" : "KİT / Başkanlık";
  const lBaslik = trLower(baslik);
  const istihdamTuru = (lBaslik.includes("memur") || lBaslik.includes("zabıta")) && !lBaslik.includes("sözleşmeli")
    ? "657 Kadrolu" : lBaslik.includes("işçi") ? "Kamu İşçisi" : "4/B Sözleşmeli";
  const kMatch = baslik.match(/\b(\d{1,5})\s*(?:\([^)]*\)\s*)?(?:KİŞİLİK|KİŞİ|MEMUR|ZABITA|ADET|PERSONEL|İŞÇİ|SÖZLEŞMELİ)/i);
  const kontenjan = kMatch ? parseInt(kMatch[1], 10) : 1;
  const { baslangicTarihi, bitisTarihi } = parseTurkishDateRange(rawTitle);
  const fullText = `${rawTitle} ${extra.detayMetni || ""}`;
  const lText = trLower(fullText);
  const ogrenimDuzeyi = lText.includes("ortaöğretim") || lText.includes("lise") ? "Ortaöğretim"
    : lText.includes("önlisans") ? "Önlisans" : lText.includes("lisans") ? "Lisans" : "Karma";
  const kpssPuanTuru = ogrenimDuzeyi === "Ortaöğretim" ? "KPSSP94"
    : ogrenimDuzeyi === "Önlisans" ? "KPSSP93"
    : ogrenimDuzeyi === "Lisans" ? "KPSSP3" : "KPSS Şartsız";
  const codes = [...new Set(fullText.match(/\b[23467]\d{3}\b/g) || [])].slice(0, 10);
  const bolumler = extractBolumler(fullText);
  const safeUrl = kaynakUrl.includes("kamuilan.sbb.gov.tr/ilanDetay") ? "https://kamuilan.sbb.gov.tr/" : kaynakUrl;
  const detayMetni = (extra.detayMetni || "").slice(0, 600);
  const ozetSartlar = extra.ozetSartlar?.length ? extra.ozetSartlar : (detayMetni ? [detayMetni.slice(0, 180)] : [`${ogrenimDuzeyi} düzeyi, ${kpssPuanTuru} puan türü.`]);

  return {
    id, kurum, kurumTuru, baslik, istihdamTuru, ogrenimDuzeyi, kpssPuanTuru,
    tabanPuan: null, nitelikKodlari: codes, bolumler, detayMetni,
    kontenjan, sehir: extra.sehir || "Türkiye Geneli", baslangicTarihi, bitisTarihi,
    durum: "aktif", kaynakUrl: safeUrl, ozetSartlar,
  };
}

async function scrapeKariyerKapisi(browser) {
  const page = await browser.newPage();
  const collected = [];
  page.on("response", async (res) => {
    try {
      if (!(res.headers()["content-type"] || "").includes("application/json")) return;
      const data = await res.json();
      const list = Array.isArray(data) ? data : data?.data || data?.items || data?.result || [];
      if (!Array.isArray(list)) return;
      for (const row of list) {
        const title = row.baslik || row.ilanAdi || row.title || row.pozisyon;
        if (!title) continue;
        const item = buildItem(String(title), "https://kariyerkapisi.gov.tr/isealim", {
          kurum: row.kurumAdi || row.kurum || "",
          detayMetni: row.aciklama || row.ozet || JSON.stringify(row).slice(0, 400),
        });
        if (item) collected.push(item);
      }
    } catch {}
  });
  try {
    await page.goto("https://kariyerkapisi.gov.tr/isealim", { waitUntil: "networkidle2", timeout: 30000 });
    await sleep(1500);
  } catch (e) {
    console.warn(`[uyari] Kariyer Kapısı: ${e.message}`);
  } finally {
    await page.close();
  }
  return collected;
}

async function scrapeSbbAllPages(browser) {
  const page = await browser.newPage();
  const collected = [];
  try {
    await page.goto("https://kamuilan.sbb.gov.tr/", { waitUntil: "networkidle2", timeout: 30000 });
    for (let p = 1; p <= 6; p++) {
      const links = await page.evaluate(() =>
        Array.from(document.querySelectorAll("a[href*='ilanDetay']")).map((a) => ({
          text: (a.textContent || "").replace(/\s+/g, " ").trim(),
          href: a.href,
        }))
      );
      for (const l of links) {
        const item = buildItem(l.text, "https://kamuilan.sbb.gov.tr/");
        if (item) collected.push(item);
      }
      const nextBtn = await page.$(`a[href*="__doPostBack"][href*="Page$${p + 1}"]`);
      if (!nextBtn) break;
      await Promise.all([page.waitForNavigation({ waitUntil: "networkidle2", timeout: 20000 }).catch(() => {}), nextBtn.click()]);
      await sleep(400);
    }
  } catch (e) {
    console.warn(`[uyari] SBB: ${e.message}`);
  } finally {
    await page.close();
  }
  return collected;
}

async function main() {
  const today = new Date().toISOString().slice(0, 10);
  const browser = await puppeteer.launch({ executablePath: EDGE_PATH, headless: "new", args: ["--no-sandbox"] });
  try {
    const [kkItems, sbbItems] = await Promise.all([scrapeKariyerKapisi(browser), scrapeSbbAllPages(browser)]);
    const fetched = [...kkItems, ...sbbItems];
    const seenIds = new Set();
    const seenKurumKontenjan = new Set();
    const unique = [];
    for (const item of fetched) {
      const kkKey = `${trLower(item.kurum)}::${item.kontenjan}`;
      if (seenIds.has(item.id) || seenKurumKontenjan.has(kkKey) || (item.bitisTarihi && item.bitisTarihi < today)) continue;
      seenIds.add(item.id);
      seenKurumKontenjan.add(kkKey);
      unique.push(item);
    }
    await writeFile(DATA_PATH, JSON.stringify(unique, null, 2) + "\n", "utf8");
    console.log(`[bilgi] Toplam aktif ilan: ${unique.length}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => { console.error("[hata]", err); process.exit(1); });
