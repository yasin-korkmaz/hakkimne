import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import puppeteer from "puppeteer-core";

const DATA_PATH = path.resolve(process.cwd(), "src/data/kamu-ilanlari.json");
const KODLAR_PATH = path.resolve(process.cwd(), "src/data/nitelik-kodlari.json");
const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const ARCHIVE_DAYS = 30;
const TR_MONTHS = {
  ocak: 1, şubat: 2, mart: 3, nisan: 4, mayıs: 5, haziran: 6,
  temmuz: 7, ağustos: 8, eylül: 9, ekim: 10, kasım: 11, aralık: 12,
};
const UPPER_ACRONYMS = new Set([
  "T.C.", "TC", "TCDD", "SGK", "GİB", "TÜİK", "TİKA", "KİT", "KPSS", "ÖSYM",
  "DHMİ", "DSİ", "MKE", "EÜAŞ", "TEİAŞ", "BOTAŞ", "AFAD", "HSK", "MEB", "MSB",
  "MSB", "SSB", "TMY", "KHK", "4/B", "A.Ş.", "A.Ş", "BŞB", "İBB", "RTÜK",
  "BTK", "BDDK", "SPK", "EPDK", "TÜBİTAK", "TBMM", "YÖK", "TRT", "AA", "PTT",
]);
const LOWER_WORDS = new Set(["ve", "ile", "veya", "ya", "da", "de", "için", "gibi", "ile", "ise"]);

let VALID_KODLAR = new Set();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const trLower = (s) => (s || "").toLocaleLowerCase("tr-TR");
const trUpper = (s) => (s || "").toLocaleUpperCase("tr-TR");

/**
 * Ortama göre kullanılabilir tarayıcı çalıştırılabilir dosya yolunu çözer.
 */
function resolveExecutablePath() {
  const envPath = process.env.CHROME_PATH || process.env.PUPPETEER_EXECUTABLE_PATH;
  if (envPath && existsSync(envPath)) return envPath;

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
    if (existsSync(candidate)) return candidate;
  }
  throw new Error("Uygun Chrome/Chromium veya Edge tarayıcısı bulunamadı. CHROME_PATH ayarlayın.");
}

/**
 * Türkçe (tr-TR) uyumlu Title Case dönüşümü yapar; kısaltmaları korur.
 */
function toTurkishTitleCase(text) {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return clean
    .split(" ")
    .map((word, idx) => {
      const stripped = word.replace(/[()[\],.;:!?]/g, "");
      const upper = trUpper(stripped);
      if (UPPER_ACRONYMS.has(upper)) return word.replace(stripped, upper);
      if (word.includes("-")) {
        return word
          .split("-")
          .map((part) => {
            const pLower = trLower(part);
            if (!pLower) return "";
            if (UPPER_ACRONYMS.has(trUpper(part))) return trUpper(part);
            return trUpper(pLower[0]) + pLower.slice(1);
          })
          .join("-");
      }
      const lower = trLower(word);
      if (idx > 0 && LOWER_WORDS.has(lower)) return lower;
      const firstAlpha = lower.search(/[a-zçğıöşü]/i);
      if (firstAlpha === -1) return word;
      return (
        lower.slice(0, firstAlpha) +
        trUpper(lower[firstAlpha]) +
        lower.slice(firstAlpha + 1)
      );
    })
    .join(" ");
}

function cleanRawText(raw) {
  return (raw || "")
    .replace(/([A-Za-zÇĞİÖŞÜçğıöşü])(\d)/g, "$1 $2")
    .replace(/\(?\s*\d{1,2}\s+[a-zçğıöşü]+\s*[-–]\s*\d{1,2}\s+[a-zçğıöşü]+\s*\)?\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLeadingKurum(baslik, kurum) {
  if (!baslik || !kurum) return baslik;
  const bLower = trLower(baslik);
  const kLower = trLower(kurum);
  if (bLower.startsWith(kLower)) {
    const rest = baslik.slice(kurum.length).replace(/^[\s\-–:|,]+/, "").trim();
    if (rest.length >= 8) return rest;
  }
  return baslik;
}

function slugifyAscii(text) {
  return trLower(text)
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Deterministik, sabit ASCII slug üretir.
 */
function buildStableSlug(kurum, baslik, uniqueSeed = "") {
  const base = slugifyAscii(`${kurum} ${baslik}`).slice(0, 68).replace(/-+$/g, "");
  const hash = crypto
    .createHash("sha1")
    .update(`${trLower(kurum)}|${trLower(baslik)}|${uniqueSeed}`)
    .digest("hex")
    .slice(0, 6);
  return base ? `${base}-${hash}` : `ilan-${hash}`;
}

function canonicalKey(title) {
  return slugifyAscii(cleanRawText(title).replace(/\([^)]*\)/g, " ")).slice(0, 80);
}

function parseTurkishDateRange(title) {
  const m = title.match(/\(?\s*(\d{1,2})\s+([a-zçğıöşü]+)\s*[-–]\s*(\d{1,2})\s+([a-zçğıöşü]+)\s*\)?/i);
  if (!m) {
    const today = new Date().toISOString().slice(0, 10);
    return {
      baslangicTarihi: today,
      bitisTarihi: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    };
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

/**
 * Parçalı kontenjanları ("47 ENGELLİ - 20 ESKİ HÜKÜMLÜ/TMY") toplar ve dağılım metnini döner.
 */
function parseKontenjan(baslik) {
  const partRegex = /(\d{1,5})\s*(?:\([^)]*\)\s*)?(?:adet\s+)?(engelli|eski\s+hükümlü(?:\/tmy)?|tmy|kişilik|kişi|memur|zabıta|adet|personel|işçi|sözleşmeli(?:\s+personel)?|tekniker|mühendis|uzman(?:\s+yardımcısı)?|hemşire|büro|destek|şoför|itfaiye|kadro)/gi;
  const matches = [...baslik.matchAll(partRegex)].filter((m) => {
    const n = parseInt(m[1], 10);
    return !(n >= 2020 && n <= 2030) && n !== 4;
  });
  if (matches.length >= 2) {
    const total = matches.reduce((sum, m) => sum + parseInt(m[1], 10), 0);
    const dagilim = matches.map((m) => `${m[1]} ${toTurkishTitleCase(m[2])}`).join(" + ");
    return { kontenjan: total > 0 ? total : 1, kontenjanDagilimi: dagilim };
  }
  if (matches.length === 1) {
    return { kontenjan: parseInt(matches[0][1], 10) || 1, kontenjanDagilimi: null };
  }
  const simple = baslik.match(/\b(\d{1,5})\s*(?:kişilik|kişi|adet|kadro)\b/i);
  if (simple) {
    const n = parseInt(simple[1], 10);
    if (!(n >= 2020 && n <= 2030)) {
      return { kontenjan: n || 1, kontenjanDagilimi: null };
    }
  }
  const nums = [...baslik.matchAll(/\b(\d{1,4})\b/g)]
    .map((m) => parseInt(m[1], 10))
    .filter((n) => n > 1 && !(n >= 2020 && n <= 2030) && n !== 4 && !VALID_KODLAR.has(String(n)));
  if (nums.length > 0) {
    return { kontenjan: nums[0], kontenjanDagilimi: null };
  }
  return { kontenjan: 1, kontenjanDagilimi: null };
}

function extractBolumler(text) {
  const list = [
    "Bilgisayar Programcılığı", "Adalet", "Büro Yönetimi", "Muhasebe", "Maliye", "İktisat",
    "İşletme", "Hukuk", "Hemşirelik", "Mühendislik", "İnşaat", "Elektrik", "Makine",
    "Sivil Savunma ve İtfaiyecilik", "Özel Güvenlik", "Tıbbi Sekreterlik", "Çocuk Gelişimi",
    "Ebelik", "Anestezi", "Radyoloji", "Bilişim", "Harita", "Gıda Teknolojisi",
  ];
  const l = trLower(text);
  return list.filter((b) => l.includes(trLower(b)));
}

function buildItem(rawTitle, basvuruUrl, extra = {}) {
  const id = canonicalKey(rawTitle);
  if (!id) return null;

  const cleanedTitle = cleanRawText(rawTitle);
  const splitMatch = cleanedTitle.match(/^(.+?)\s+(?:\d+\s*(?:\([^)]*\)\s*)?(?:KİŞİLİK|SÖZLEŞMELİ|MEMUR|ZABITA|ADET|PERSONEL|İŞÇİ|TEKNİKER|MÜHENDİS|ENGELLİ)|SÖZLEŞMELİ\s*\(4\/B\))/i);
  const rawKurum = cleanRawText(extra.kurum || (splitMatch ? splitMatch[1] : cleanedTitle.split(/[-–:]/)[0])).slice(0, 120);
  const strippedBaslik = stripLeadingKurum(cleanedTitle, rawKurum);

  const kurum = toTurkishTitleCase(rawKurum);
  const baslik = toTurkishTitleCase(strippedBaslik || cleanedTitle);
  const slug = buildStableSlug(rawKurum, strippedBaslik || cleanedTitle, extra.kaynak || "");

  const lKurum = trLower(kurum);
  const kurumTuru = lKurum.includes("bakanlığ") || lKurum.includes("bakanlık")
    ? "Bakanlık"
    : lKurum.includes("üniversite")
    ? "Üniversite"
    : lKurum.includes("belediye") || lKurum.includes("büyükşehir")
    ? "Belediye"
    : "KİT / Başkanlık";

  const lBaslik = trLower(cleanedTitle);
  const istihdamTuru = (lBaslik.includes("memur") || lBaslik.includes("zabıta")) && !lBaslik.includes("sözleşmeli")
    ? "657 Kadrolu"
    : lBaslik.includes("işçi")
    ? "Kamu İşçisi"
    : "4/B Sözleşmeli";

  const { kontenjan, kontenjanDagilimi } = parseKontenjan(cleanedTitle);
  const { baslangicTarihi, bitisTarihi } = parseTurkishDateRange(rawTitle);
  const fullText = `${rawTitle} ${extra.detayMetni || ""}`;
  const lText = trLower(fullText);

  const ogrenimDuzeyi = lText.includes("ortaöğretim") || lText.includes("lise")
    ? "Ortaöğretim"
    : lText.includes("önlisans")
    ? "Önlisans"
    : lText.includes("lisans")
    ? "Lisans"
    : "Karma";

  const kpssExplicitNone = /kpss\s*(?:şartı\s*aranma|şartsız|'siz|siz)/i.test(lText);
  const kpssPuanTuru = ogrenimDuzeyi === "Ortaöğretim"
    ? "KPSSP94"
    : ogrenimDuzeyi === "Önlisans"
    ? "KPSSP93"
    : ogrenimDuzeyi === "Lisans"
    ? "KPSSP3"
    : kpssExplicitNone
    ? "KPSS Şartsız"
    : lText.includes("kpss")
    ? "KPSSP3"
    : "Belirtilmedi / İlan metninde";

  const codes = [...new Set((fullText.match(/\b\d{4}\b/g) || []).filter((c) => VALID_KODLAR.has(c)))].slice(0, 10);
  const bolumler = extractBolumler(fullText);
  const [y, m, d] = baslangicTarihi.split("-");
  const rgFallback = `https://www.resmigazete.gov.tr/ilanlar/eskiilanlar/${y}/${m}/${y}${m}${d}-4.htm`;
  const finalUrl = basvuruUrl && !basvuruUrl.includes("kamuilan.sbb.gov.tr/ilanDetay") ? basvuruUrl : rgFallback;
  const detayMetni = (extra.detayMetni || "").slice(0, 600);
  const sartMaddeleri = extra.sartMaddeleri?.length ? extra.sartMaddeleri : [`${ogrenimDuzeyi} düzeyi, ${kpssPuanTuru} puan türü.`];
  const today = new Date().toISOString().slice(0, 10);

  return {
    id,
    slug,
    kurum,
    kurumTuru,
    baslik,
    istihdamTuru,
    ogrenimDuzeyi,
    kpssPuanTuru,
    tabanPuan: extra.tabanPuan ?? null,
    nitelikKodlari: codes,
    bolumler,
    detayMetni,
    sartMaddeleri,
    kontenjan,
    kontenjanDagilimi,
    sehir: extra.sehir || "Türkiye Geneli",
    baslangicTarihi,
    bitisTarihi,
    durum: "aktif",
    aktif: true,
    ilkGorulmeTarihi: today,
    arsivlenmeTarihi: null,
    kaynak: extra.kaynak || "SBB Kamu İlan",
    basvuruUrl: finalUrl,
    kaynakUrl: finalUrl,
    ozetSartlar: sartMaddeleri,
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
        kaynak: "Kariyer Kapısı",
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
        const item = buildItem(link.text, detail.ext, {
          detayMetni: detail.text,
          sartMaddeleri: detail.bullets,
          kaynak: "SBB Kamu İlan",
        });
        if (item) results.push(item);
      } catch {
        const item = buildItem(link.text, "", { kaynak: "SBB Kamu İlan" });
        if (item) results.push(item);
      }
    }
  }
  await Promise.all(pool.map(worker));
  await Promise.all(pool.map((t) => t.close()));
  return results;
}

async function readExistingItems() {
  try {
    const raw = JSON.parse(await readFile(DATA_PATH, "utf8"));
    return Array.isArray(raw) ? raw : Array.isArray(raw?.ilanlar) ? raw.ilanlar : [];
  } catch {
    return [];
  }
}

async function main() {
  const kodlar = JSON.parse(await readFile(KODLAR_PATH, "utf8"));
  VALID_KODLAR = new Set(kodlar.map((k) => k.kod));
  const existing = await readExistingItems();
  const existingById = new Map(existing.map((i) => [i.id, i]));
  const today = new Date().toISOString().slice(0, 10);
  const archiveCutoff = new Date(Date.now() - ARCHIVE_DAYS * 86400000).toISOString().slice(0, 10);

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
    const activeItems = [];

    for (const item of [...kkItems, ...sbbItems]) {
      const kkKey = `${trLower(item.kurum)}::${item.kontenjan}`;
      if (seenIds.has(item.id) || seenKK.has(kkKey)) continue;
      if (item.bitisTarihi && item.bitisTarihi < today) continue;
      seenIds.add(item.id);
      seenKK.add(kkKey);

      const prev = existingById.get(item.id);
      if (prev?.ilkGorulmeTarihi) item.ilkGorulmeTarihi = prev.ilkGorulmeTarihi;
      if (prev?.slug) item.slug = prev.slug;
      activeItems.push(item);
    }

    // GÜVENLİK KİLİDİ: Canlı tarama 0 aktif ilan dönerse mevcut JSON dosyasının üzerine YAZMA
    if (activeItems.length === 0) {
      console.error("[hata] Güvenlik kilidi: Hiç aktif ilan bulunamadı (0 ilan). Mevcut kamu-ilanlari.json korunuyor.");
      process.exitCode = 1;
      return;
    }

    // 30 Günlük Arşiv: Yeni taramada gelmeyen veya süresi dolan ilanları 30 gün sakla
    const archivedItems = [];
    for (const prev of existing) {
      if (seenIds.has(prev.id)) continue;
      const arsivTarihi = prev.arsivlenmeTarihi || today;
      if (arsivTarihi < archiveCutoff) continue;
      archivedItems.push({
        ...prev,
        slug: prev.slug || buildStableSlug(prev.kurum, prev.baslik, prev.kaynak || ""),
        aktif: false,
        durum: "kapandi",
        arsivlenmeTarihi: arsivTarihi,
        ilkGorulmeTarihi: prev.ilkGorulmeTarihi || arsivTarihi,
      });
    }

    const payload = {
      sonGuncelleme: new Date().toISOString(),
      ilanlar: [...activeItems, ...archivedItems],
    };
    await writeFile(DATA_PATH, JSON.stringify(payload, null, 2) + "\n", "utf8");
    console.log(`[bilgi] Aktif ilan: ${activeItems.length} | Arşiv: ${archivedItems.length} | Toplam: ${payload.ilanlar.length}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => { console.error("[hata]", err); process.exit(1); });
