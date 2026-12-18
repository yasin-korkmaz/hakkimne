import { existsSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer-core";

const DATA_PATH = path.resolve(process.cwd(), "src/data/kamu-ilanlari.json");
const MAP_PATH = path.resolve(process.cwd(), "src/data/kurum-logolari.json");
const OUT_DIR = path.resolve(process.cwd(), "public/images/kurum-logolari");
const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const UA = "HakkimNedirLogoFetcher/1.0 (https://hakkimnedir.com.tr; iletisim@hakkimnedir.com.tr)";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const trLower = (s) => (s || "").toLocaleLowerCase("tr-TR");

const REJECT_WORDS = /(bina|building|kampus|campus|harita|map|konum|location|skyline|aerial|panorama|bayrak|flag|portrait|baskan|rektor|slogan|banner|afis|poster|foto|\.jpg$|\.jpeg$)/i;

function normalizeKurumKey(kurum) {
  return trLower(kurum)
    .replace(/^t\.c\.\s*/i, "")
    .replace(/\s+rektörlüğü$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function slugifyAscii(text) {
  return trLower(text)
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s")
    .replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
}

async function fetchJson(url) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function findWikiLogo(query) {
  for (const lang of ["tr", "en"]) {
    const s = await fetchJson(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=1&format=json`);
    await sleep(1000);
    const title = s?.query?.search?.[0]?.title;
    if (!title) continue;
    const p = await fetchJson(`https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=pageimages&piprop=original&format=json`);
    await sleep(1000);
    const pages = Object.values(p?.query?.pages || {});
    const src = pages[0]?.original?.source;
    if (src && !REJECT_WORDS.test(src)) return { url: src, source: `${lang}.wikipedia.org` };
  }
  const c = await fetchJson(`https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srsearch=${encodeURIComponent(query + " logo emblem")}&srlimit=5&format=json`);
  await sleep(1000);
  for (const item of c?.query?.search || []) {
    if (REJECT_WORDS.test(item.title)) continue;
    const info = await fetchJson(`https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(item.title)}&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=320&format=json`);
    await sleep(1000);
    const pages = Object.values(info?.query?.pages || {});
    const ii = pages[0]?.imageinfo?.[0];
    const u = ii?.thumburl || ii?.url;
    if (u && !REJECT_WORDS.test(u)) return { url: u, source: "commons.wikimedia.org" };
  }
  return null;
}

/**
 * Akıllı kırpma ve 256x256 (232px max kenar, ~%90 doluluk) kare PNG normalizasyonu.
 */
async function normalizeImageToSquarePng(browser, srcUrlOrDataUri, outPath) {
  const page = await browser.newPage();
  try {
    const result = await page.evaluate(async (src) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = src;
      });
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (w < 48 || h < 48) return { ok: false, reason: "too_small" };
      const ratio = w / h;
      if (ratio > 2.4 || ratio < 0.42) return { ok: false, reason: `bad_ratio_${ratio.toFixed(2)}` };

      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, w, h).data;

      const corners = [0, (w - 1) * 4, ((h - 1) * w) * 4, ((h - 1) * w + (w - 1)) * 4];
      const isTransparentBg = corners.some((idx) => data[idx + 3] <= 15);
      const isWhiteBg = !isTransparentBg && corners.every((idx) => data[idx] >= 245 && data[idx + 1] >= 245 && data[idx + 2] >= 245);

      const isBg = (idx) => {
        if (data[idx + 3] <= 15) return true;
        if (isWhiteBg && data[idx] >= 245 && data[idx + 1] >= 245 && data[idx + 2] >= 245) return true;
        return false;
      };

      let minX = w, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!isBg((y * w + x) * 4)) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < minX || maxY < minY) return { ok: false, reason: "empty" };
      const cw = maxX - minX + 1;
      const ch = maxY - minY + 1;
      const cropRatio = cw / ch;
      if (cropRatio > 2.4 || cropRatio < 0.42) return { ok: false, reason: `bad_crop_ratio_${cropRatio.toFixed(2)}` };

      const out = document.createElement("canvas");
      out.width = 256;
      out.height = 256;
      const octx = out.getContext("2d");
      const scale = 232 / Math.max(cw, ch);
      const dw = Math.round(cw * scale);
      const dh = Math.round(ch * scale);
      const dx = Math.round((256 - dw) / 2);
      const dy = Math.round((256 - dh) / 2);
      octx.drawImage(c, minX, minY, cw, ch, dx, dy, dw, dh);

      return {
        ok: true,
        beforeFill: Math.round((Math.max(cw, ch) / Math.max(w, h)) * 100),
        cw,
        ch,
        dataUrl: out.toDataURL("image/png"),
      };
    }, srcUrlOrDataUri);

    if (!result.ok) return result;
    const base64 = result.dataUrl.split(",")[1];
    await writeFile(outPath, Buffer.from(base64, "base64"));
    return result;
  } catch (e) {
    return { ok: false, reason: e.message };
  } finally {
    await page.close();
  }
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const map = JSON.parse(await readFile(MAP_PATH, "utf8"));
  const rawKamu = JSON.parse(await readFile(DATA_PATH, "utf8"));
  const ilanlar = Array.isArray(rawKamu) ? rawKamu : rawKamu.ilanlar || [];
  const uniqueKurumlar = [...new Set(ilanlar.map((i) => i.kurum).filter(Boolean))];

  const browser = await puppeteer.launch({ executablePath: EDGE_PATH, headless: "new", args: ["--no-sandbox"] });

  try {
    // 1. Mevcut 17 logoyu denetle ve normalize et
    console.log("=== MEVCUT 17 LOGO NORMALİZASYONU ===");
    for (const [key, relPath] of Object.entries(map)) {
      const fullPath = path.resolve(process.cwd(), "public", relPath.replace(/^\//, ""));
      if (!existsSync(fullPath)) continue;
      const buf = await readFile(fullPath);
      const dataUri = `data:image/png;base64,${buf.toString("base64")}`;
      const res = await normalizeImageToSquarePng(browser, dataUri, fullPath);
      console.log(` - ${path.basename(fullPath)}: ${res.ok ? `OK (önceki doluluk %${res.beforeFill}, ham ${res.cw}x${res.ch})` : `ATLANDI (${res.reason})`}`);
    }

    // 2. Kalan benzersiz kurumları topla
    console.log(`\n=== KALAN KURUMLAR (Toplam benzersiz: ${uniqueKurumlar.length}) ===`);
    let addedCount = 0;
    const skipped = [];

    for (const kurum of uniqueKurumlar) {
      const normKey = normalizeKurumKey(kurum);
      if (Object.keys(map).some((k) => normKey.includes(k) || k.includes(normKey))) continue;

      const slug = slugifyAscii(normKey);
      const outPath = path.join(OUT_DIR, `${slug}.png`);
      const found = await findWikiLogo(kurum);
      if (!found) {
        skipped.push(`${kurum} (bulunamadı)`);
        continue;
      }

      const res = await normalizeImageToSquarePng(browser, found.url, outPath);
      if (!res.ok) {
        skipped.push(`${kurum} (${res.reason})`);
        continue;
      }

      map[normKey] = `/images/kurum-logolari/${slug}.png`;
      await writeFile(MAP_PATH, JSON.stringify(map, null, 2) + "\n", "utf8");
      addedCount++;
      console.log(` + ${slug}.png (${found.source}, ham ${res.cw}x${res.ch})`);
    }

    console.log(`\nÖZET: Yeni eklenen=${addedCount}, Toplam logo=${Object.keys(map).length}, Monogramda kalan=${skipped.length}`);
    for (const s of skipped.slice(0, 30)) console.log(" * Monogram:", s);
  } finally {
    await browser.close();
  }
}

main();
