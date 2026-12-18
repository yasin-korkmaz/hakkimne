import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer-core";

const DATA_PATH = path.resolve(process.cwd(), "src/data/kamu-ilanlari.json");
const KODLAR_PATH = path.resolve(process.cwd(), "src/data/nitelik-kodlari.json");
const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

/**
 * Ortama göre kullanılabilir tarayıcı çalıştırılabilir dosya yolunu çözer.
 * CHROME_PATH / PUPPETEER_EXECUTABLE_PATH tanımlıysa öncelikli olarak kullanılır;
 * aksi halde Windows'ta Microsoft Edge, Linux/macOS'ta Chrome/Chromium aranır.
 */
function resolveExecutablePath() {
  const envPath = process.env.CHROME_PATH || process.env.PUPPETEER_EXECUTABLE_PATH;
  if (envPath && existsSync(envPath)) {
    return envPath;
  }

  const candidates =
    process.platform === "win32"
      ? [
          EDGE_PATH,
          "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
          "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        ]
      : [
          "/usr/bin/google-chrome",
          "/usr/bin/google-chrome-stable",
          "/usr/bin/chromium",
          "/usr/bin/chromium-browser",
          "/snap/bin/chromium",
          "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    "Uygun Chrome/Chromium veya Edge tarayıcısı bulunamadı. CHROME_PATH ortam değişkenini ayarlayın."
  );
}
const TR_MONTHS = {
  ocak: 1, şubat: 2, mart: 3, nisan: 4, mayıs: 5, haziran: 6,
  temmuz: 7, ağustos: 8, eylül: 9, ekim: 10, kasım: 11, aralık: 12,
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const trLower = (s) => (s || "").toLocaleLowerCase("tr-TR");

function cleanTitle(raw) {
  return raw
    .replace(/([A-Za-zÇĞİÖŞÜçğıöşü])(\d)/g, "$1 $2")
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
  const list = [
    "Bilgisayar Programcılığı", "Adalet", "Büro Yönetimi", "Muhasebe", "Maliye", "İktisat",
    "İşletme", "Hukuk", "Hemşirelik", "Mühendislik", "İnşaat", "Elektrik", "Makine",
    "Sivil Savunma ve İtfaiyecilik", "Özel Güvenlik", "Tıbbi Sekreterlik", "Çocuk Gelişimi",
  ];
  const l = trLower(text);
  return list.filter((b) => l.includes(trLower(b)));
}

let VALID_KODLAR = new Set();

function buildItem(rawTitle, basvuruUrl, extra = {}) {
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
  const codes = [...new Set((fullText.match(/\b\d{4}\b/g) || []).filter((c) => VALID_KODLAR.has(c)))].slice(0, 10);
  const bolumler = extractBolumler(fullText);
  const [y, m, d] = baslangicTarihi.split("-");
  const rgFallback = `https://www.resmigazete.gov.tr/ilanlar/eskiilanlar/${y}/${m}/${y}${m}${d}-4.htm`;
  const finalUrl = basvuruUrl && !basvuruUrl.includes("kamuilan.sbb.gov.tr/ilanDetay") ? basvuruUrl : rgFallback;
  const detayMetni = (extra.detayMetni || "").slice(0, 600);
  const sartMaddeleri = extra.sartMaddeleri?.length ? extra.sartMaddeleri : [`${ogrenimDuzeyi} düzeyi, ${kpssPuanTuru} puan türü.`];

  return {
    id, kurum, kurumTuru, baslik, istihdamTuru, ogrenimDuzeyi, kpssPuanTuru,
    tabanPuan: null, nitelikKodlari: codes, bolumler, detayMetni, sartMaddeleri,
    kontenjan, sehir: extra.sehir || "Türkiye Geneli", baslangicTarihi, bitisTarihi,
    durum: "aktif", basvuruUrl: finalUrl, kaynakUrl: finalUrl, ozetSartlar: sartMaddeleri,
  };
}

async function scrapeKariyerKapisi(browser) {
  const page = await browser.newPage();
  const collected = [];
  let rawRows = [];
  page.on("response", async (res) => {
    try {
      if (res.request().method() === "OPTIONS") return;
      if (!(res.headers()["content-type"] || "").includes("application/json")) return;
      const data = await res.json();
      const list = Array.isArray(data) ? data : data?.searchIlan || data?.data || data?.items || data?.result || [];
      if (Array.isArray(list) && list.length > 0) rawRows = list;
    } catch {}
  });
  try {
    await page.goto("https://kariyerkapisi.gov.tr/isealim", { waitUntil: "networkidle2", timeout: 30000 });
    await sleep(1500);
    for (const row of rawRows) {
      const title = row.ilanBaslik || row.baslik || row.ilanAdi || row.title || row.pozisyon;
      if (!title) continue;
      let detailText = "";
      if (row.guid) {
        detailText = await page.evaluate(async (guid) => {
          try {
            const r = await fetch(`https://api.kariyerkapisi.gov.tr/api/ilan/GetIlanDetay?guid=${guid}`);
            if (!r.ok) return "";
            const d = await r.json();
            return [d?.aciklama, d?.genelSartlar, d?.ozelSartlar, d?.bolumler, d?.ilanMetni]
              .filter(Boolean).join(" ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
          } catch { return ""; }
        }, row.guid);
      }
      const fallbackText = [row.aciklama, row.ozet, row.ilanTuru, row.birimAdi].filter(Boolean).join(" — ");
      const fullDetail = detailText || fallbackText;
      const bullets = fullDetail.split(/(?<=[.!?])\s+/).filter((s) => s.length > 20).slice(0, 4);
      const item = buildItem(String(title), "https://kariyerkapisi.gov.tr/isealim", {
        kurum: row.kurumAdi || row.kurum || "",
        detayMetni: fullDetail,
        sartMaddeleri: bullets.length ? bullets : [fallbackText],
      });
      if (item) {
        if (row.basTarih) item.baslangicTarihi = String(row.basTarih).slice(0, 10);
        if (row.bitTarih) item.bitisTarihi = String(row.bitTarih).slice(0, 10);
        collected.push(item);
      }
    }
  } catch (e) {
    console.warn(`[uyari] Kariyer Kapısı: ${e.message}`);
  } finally {
    await page.close();
  }
  return collected;
}

async function scrapeSbbWithPool(browser) {
  const page = await browser.newPage();
  const rawLinks = [];
  try {
    await page.goto("https://kamuilan.sbb.gov.tr/", { waitUntil: "networkidle2", timeout: 30000 });
    for (let p = 1; p <= 5; p++) {
      const links = await page.evaluate(() =>
        Array.from(document.querySelectorAll("a[href*='ilanDetay']")).map((a) => ({
          text: (a.textContent || "").replace(/\s+/g, " ").trim(),
          href: a.href,
        }))
      );
      rawLinks.push(...links);
      const nextBtn = await page.$(`a[href*="__doPostBack"][href*="Page$${p + 1}"]`);
      if (!nextBtn) break;
      await Promise.all([page.waitForNavigation({ waitUntil: "networkidle2", timeout: 20000 }).catch(() => {}), nextBtn.click()]);
      await sleep(300);
    }
  } finally {
    await page.close();
  }

  const results = [];
  const pool = await Promise.all([browser.newPage(), browser.newPage(), browser.newPage()]);
  let idx = 0;
  async function worker(tab) {
    while (idx < rawLinks.length) {
      const link = rawLinks[idx++];
      try {
        await tab.goto(link.href, { waitUntil: "domcontentloaded", timeout: 15000 });
        const detail = await tab.evaluate(() => {
          const text = (document.body.innerText || "").replace(/\s+/g, " ").trim();
          const ext = Array.from(document.querySelectorAll("a[href]"))
            .map((a) => a.href)
            .find((h) => /^https?:\/\//i.test(h) && !h.includes("kamuilan.sbb.gov.tr") && (h.includes("kariyerkapisi") || h.includes("resmigazete") || h.includes(".gov.tr")));
          const bullets = text.split(/(?<=[.!?])\s+/).filter((s) => s.length > 25 && /(şart|puan|mezun|başvuru|kpss|belge)/i.test(s)).slice(0, 4);
          return { text: text.slice(0, 600), ext: ext || "", bullets };
        });
        const item = buildItem(link.text, detail.ext, { detayMetni: detail.text, sartMaddeleri: detail.bullets });
        if (item) results.push(item);
      } catch {
        const item = buildItem(link.text, "");
        if (item) results.push(item);
      }
    }
  }
  await Promise.all(pool.map(worker));
  await Promise.all(pool.map((t) => t.close()));
  return results;
}

async function main() {
  const kodlar = JSON.parse(await readFile(KODLAR_PATH, "utf8"));
  VALID_KODLAR = new Set(kodlar.map((k) => k.kod));
  const today = new Date().toISOString().slice(0, 10);
  const executablePath = resolveExecutablePath();
  console.log(`[bilgi] Kullanılan tarayıcı: ${executablePath}`);
  const browser = await puppeteer.launch({
    executablePath,
    headless: "new",
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const [kkItems, sbbItems] = await Promise.all([scrapeKariyerKapisi(browser), scrapeSbbWithPool(browser)]);
    console.log(`[bilgi] Kaynak özet — Kariyer Kapısı: ${kkItems.length}, SBB: ${sbbItems.length}`);
    const seenIds = new Set();
    const seenKK = new Set();
    const unique = [];
    for (const item of [...kkItems, ...sbbItems]) {
      const kkKey = `${trLower(item.kurum)}::${item.kontenjan}`;
      if (seenIds.has(item.id) || seenKK.has(kkKey) || (item.bitisTarihi && item.bitisTarihi < today)) continue;
      seenIds.add(item.id);
      seenKK.add(kkKey);
      unique.push(item);
    }
    if (unique.length === 0) {
      console.error("[hata] Güvenlik kilidi: Hiç aktif ilan bulunamadı (0 ilan). Mevcut kamu-ilanlari.json korunuyor.");
      process.exitCode = 1;
      return;
    }
    await writeFile(DATA_PATH, JSON.stringify(unique, null, 2) + "\n", "utf8");
    console.log(`[bilgi] Toplam aktif ilan: ${unique.length}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => { console.error("[hata]", err); process.exit(1); });
