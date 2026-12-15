import { readFile, writeFile } from "node:fs/promises";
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

function buildItem(rawTitle, kaynakUrl, extra = {}) {
  const id = canonicalId(rawTitle);
  if (!id) return null;
  const baslik = rawTitle.replace(/\(\s*\d{1,2}\s+[a-zçğıöşü]+\s*[-–]\s*\d{1,2}\s+[a-zçğıöşü]+\s*\)\s*$/i, "").replace(/\s+/g, " ").trim();
  const splitMatch = baslik.match(/^(.+?)\s+(?:\d+\s*(?:\([^)]*\)\s*)?(?:KİŞİLİK|SÖZLEŞMELİ|MEMUR|ZABITA|ADET|PERSONEL|İŞÇİ|TEKNİKER|MÜHENDİS)|SÖZLEŞMELİ\s*\(4\/B\))/i);
  const kurum = (extra.kurum || (splitMatch ? splitMatch[1] : baslik.split(/[-–:]/)[0])).trim().slice(0, 100);
  const lKurum = trLower(kurum);
  const kurumTuru = lKurum.includes("bakanlığ") || lKurum.includes("bakanlık") ? "Bakanlık"
    : lKurum.includes("üniversite") ? "Üniversite"
    : lKurum.includes("belediye") || lKurum.includes("büyükşehir") ? "Belediye" : "KİT / Başkanlık";
  const lBaslik = trLower(baslik);
  const istihdamTuru = (lBaslik.includes("memur") || lBaslik.includes("zabıta")) && !lBaslik.includes("sözleşmeli")
    ? "657 Kadrolu" : lBaslik.includes("işçi") ? "Kamu İşçisi" : "4/B Sözleşmeli";
  const kMatch = baslik.match(/\b(\d{1,5})\s*(?:\([^)]*\)\s*)?(?:KİŞİLİK|KİŞİ|MEMUR|ZABITA|ADET|PERSONEL|İŞÇİ|SÖZLEŞMELİ)/i);
  const { baslangicTarihi, bitisTarihi } = parseTurkishDateRange(rawTitle);
  const lText = trLower(`${rawTitle} ${extra.text || ""}`);
  const ogrenimDuzeyi = lText.includes("ortaöğretim") || lText.includes("lise") ? "Ortaöğretim"
    : lText.includes("önlisans") ? "Önlisans" : lText.includes("lisans") ? "Lisans" : "Karma";
  const kpssPuanTuru = ogrenimDuzeyi === "Ortaöğretim" ? "KPSSP94"
    : ogrenimDuzeyi === "Önlisans" ? "KPSSP93"
    : ogrenimDuzeyi === "Lisans" ? "KPSSP3" : "KPSS Şartsız";
  const codes = [...new Set(`${rawTitle} ${extra.text || ""}`.match(/\b[23467]\d{3}\b/g) || [])].slice(0, 10);
  return {
    id, kurum, kurumTuru, baslik, istihdamTuru, ogrenimDuzeyi, kpssPuanTuru,
    tabanPuan: null, nitelikKodlari: codes, kontenjan: kMatch ? parseInt(kMatch[1], 10) : 1,
    sehir: extra.sehir || "Türkiye Geneli", baslangicTarihi, bitisTarihi, durum: "aktif",
    kaynakUrl, ozetSartlar: ["Resmî ilan metnindeki başvuru şartlarını inceleyiniz."],
  };
}

async function scrapeKariyerKapisi(browser) {
  const page = await browser.newPage();
  const collected = [];
  page.on("response", async (res) => {
    try {
      const ct = res.headers()["content-type"] || "";
      if (!ct.includes("application/json")) return;
      const data = await res.json();
      const list = Array.isArray(data) ? data : data?.data || data?.items || data?.result || [];
      if (!Array.isArray(list)) return;
      for (const row of list) {
        const title = row.baslik || row.ilanAdi || row.title || row.pozisyon;
        if (!title) continue;
        const item = buildItem(String(title), "https://kariyerkapisi.gov.tr/isealim", {
          kurum: row.kurumAdi || row.kurum || "",
          text: JSON.stringify(row),
        });
        if (item) collected.push(item);
      }
    } catch {}
  });
  try {
    await page.goto("https://kariyerkapisi.gov.tr/isealim", { waitUntil: "networkidle2", timeout: 30000 });
    await sleep(2000);
    const domItems = await page.evaluate(() =>
      Array.from(document.querySelectorAll("a, .card, .ilan-card")).map((el) => ({
        text: (el.textContent || "").replace(/\s+/g, " ").trim(),
        href: el.getAttribute("href") || "https://kariyerkapisi.gov.tr/isealim",
      }))
    );
    for (const d of domItems) {
      if (d.text.length > 20 && /(personel|memur|alım|sözleşmeli)/i.test(d.text)) {
        const item = buildItem(d.text.slice(0, 160), d.href.startsWith("http") ? d.href : "https://kariyerkapisi.gov.tr/isealim");
        if (item) collected.push(item);
      }
    }
  } catch (e) {
    console.warn(`[uyari] Kariyer Kapısı taranamadı: ${e.message}`);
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
    for (let p = 1; p <= 8; p++) {
      const links = await page.evaluate(() =>
        Array.from(document.querySelectorAll("a[href*='ilanDetay']")).map((a) => ({
          text: (a.textContent || "").replace(/\s+/g, " ").trim(),
          href: a.href,
        }))
      );
      for (const l of links) {
        const item = buildItem(l.text, l.href);
        if (item) collected.push(item);
      }
      const nextBtn = await page.$(`a[href*="__doPostBack"][href*="Page$${p + 1}"]`);
      if (!nextBtn) break;
      await Promise.all([page.waitForNavigation({ waitUntil: "networkidle2", timeout: 20000 }).catch(() => {}), nextBtn.click()]);
      await sleep(500);
    }
  } catch (e) {
    console.warn(`[uyari] SBB taranamadı: ${e.message}`);
  } finally {
    await page.close();
  }
  return collected;
}

async function main() {
  const existing = JSON.parse(await readFile(DATA_PATH, "utf8"));
  const today = new Date().toISOString().slice(0, 10);
  const browser = await puppeteer.launch({ executablePath: EDGE_PATH, headless: "new", args: ["--no-sandbox"] });
  try {
    const [kkItems, sbbItems] = await Promise.all([scrapeKariyerKapisi(browser), scrapeSbbAllPages(browser)]);
    const fetched = [...kkItems, ...sbbItems];
    const activeExisting = existing.filter((i) => !i.bitisTarihi || i.bitisTarihi >= today);
    const seenIds = new Set(activeExisting.map((i) => i.id));
    const uniqueNew = [];
    for (const item of fetched) {
      if (seenIds.has(item.id) || (item.bitisTarihi && item.bitisTarihi < today)) continue;
      seenIds.add(item.id);
      uniqueNew.push(item);
    }
    const merged = [...uniqueNew, ...activeExisting];
    await writeFile(DATA_PATH, JSON.stringify(merged, null, 2) + "\n", "utf8");
    console.log(`[bilgi] Eklenen yeni ilan: ${uniqueNew.length} | Toplam aktif ilan: ${merged.length}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => { console.error("[hata]", err); process.exit(1); });
