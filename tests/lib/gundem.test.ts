import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatTarih,
  getNewsBySlug,
  getPublishedNews,
  isStale,
} from "@/lib/gundem";
import {
  checkCircularRelatedNews,
  validateGundemFrontmatter,
} from "@/lib/gundemValidator";

/**
 * gundem.test.ts — Gündem Haber Okuma, Filtreleme ve Temel Doğrulama Testleri
 * Dayanak: Statik yayın kapısı, saat dilimi tutarlılığı ve taslak izolasyonu.
 */

const VALID_BODY = Array.from({ length: 85 }, (_, i) => `kelime${i + 1}`).join(" ");

function buildMdx(overrides: Record<string, string>, body = VALID_BODY): string {
  const base: Record<string, string> = {
    title: '"Asgari Ücret Komisyonu Aralık Takvimini Açıkladı"',
    description:
      '"Çalışma ve Sosyal Güvenlik Bakanlığı yeni yıl asgari ücret görüşmelerinin Aralık ayında başlayacağını duyurdu, süreç takvimi netleşti."',
    category: '"asgari-ucret"',
    status: '"published"',
    publishedAt: '"2026-11-20T09:00:00+03:00"',
    author: '"site-sahibi"',
    sources:
      '\n  - name: "Resmî Gazete"\n    url: "https://www.resmigazete.gov.tr/duyuru"\n    type: "resmi"',
    whatItMeans:
      '"Yeni asgari ücret kararı Ocak itibarıyla tüm ücretlilerin net maaş hesabını etkileyecek."',
    relatedTools: '["net-brut-ucret-hesaplama"]',
    aiAssisted: "false",
    verified:
      '\n  figures: true\n  sources: true\n  checkedAt: "2026-11-20T09:00:00+03:00"',
    ...overrides,
  };
  const yaml = Object.entries(base)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
  return `---\n${yaml}\n---\n\n${body}\n`;
}

const tempDirs: string[] = [];

function createTempGundemDir(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gundem-test-"));
  tempDirs.push(dir);
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), content, "utf-8");
  }
  return dir;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("gundem.ts — Yayın Filtresi ve Sorgular", () => {
  it("taslakları ve gelecek tarihli haberleri dışarıda bırakır, geçmiş yayını döndürür", () => {
    const dir = createTempGundemDir({
      "taslak-haber.mdx": buildMdx({ status: '"draft"' }),
      "gelecek-haber.mdx": buildMdx({ publishedAt: '"2026-12-10T09:00:00+03:00"' }),
      "yayin-haber.mdx": buildMdx({ publishedAt: '"2026-11-15T09:00:00+03:00"' }),
    });

    const now = new Date("2026-11-29T12:00:00+03:00");
    const published = getPublishedNews(now, dir);

    expect(published.map((p) => p.slug)).toEqual(["yayin-haber"]);
  });

  it("getNewsBySlug geçersiz slug için null döndürür", () => {
    const dir = createTempGundemDir({ "yayin-haber.mdx": buildMdx({}) });
    expect(getNewsBySlug("olmayan-slug", false, new Date("2026-11-29T12:00:00+03:00"), dir)).toBeNull();
  });

  it("getNewsBySlug taslağı üretimde null döndürür, geliştirme modunda includeDraft ile okur", () => {
    const dir = createTempGundemDir({
      "taslak-haber.mdx": buildMdx({ status: '"draft"' }),
    });
    const now = new Date("2026-11-29T12:00:00+03:00");

    vi.stubEnv("NODE_ENV", "production");
    expect(getNewsBySlug("taslak-haber", true, now, dir)).toBeNull();

    vi.stubEnv("NODE_ENV", "development");
    expect(getNewsBySlug("taslak-haber", true, now, dir)?.slug).toBe("taslak-haber");
  });
});

describe("gundem.ts — Tarih ve Bayatlama Yardımcıları", () => {
  it("isStale 180 günden eski mevzuat/ücret haberini işaretler", () => {
    const now = new Date("2026-11-29T00:00:00+03:00");
    expect(
      isStale({ category: "asgari-ucret", publishedAt: "2026-05-01T09:00:00+03:00" }, now)
    ).toBe(true);
    expect(
      isStale({ category: "asgari-ucret", publishedAt: "2026-10-01T09:00:00+03:00" }, now)
    ).toBe(false);
    expect(
      isStale({ category: "yargi", publishedAt: "2025-01-01T09:00:00+03:00" }, now)
    ).toBe(false);
  });

  it("formatTarih Europe/Istanbul saat diliminde Türkçe tarih döndürür", () => {
    expect(formatTarih("2026-11-29T09:00:00+03:00")).toBe("29 Kasım 2026");
    // UTC 22:00, İstanbul'da (+03:00) ertesi gün 01:00 olur
    expect(formatTarih("2026-11-29T22:00:00Z")).toBe("30 Kasım 2026");
  });
});

describe("gundemValidator — Temel Hata ve Döngü Uyarıları", () => {
  it("circular relatedNews durumunda console.warn çağırır ve process.exit çağırmaz", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);

    const warnings = checkCircularRelatedNews([
      { slug: "haber-a", relatedNews: ["haber-b"] },
      { slug: "haber-b", relatedNews: ["haber-a"] },
    ]);

    expect(warnings.length).toBeGreaterThan(0);
    expect(warnSpy).toHaveBeenCalled();
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it("E01 (kısa title), E05 (ofsetsiz publishedAt) ve E11 (doğrulanmamış figures) hata verir", () => {
    const base = {
      title: "Asgari ücret görüşmeleri bu hafta resmen başlıyor",
      description:
        "Çalışma ve Sosyal Güvenlik Bakanlığı yeni yıl asgari ücret görüşmelerinin Aralık ayında başlayacağını duyurdu, süreç takvimi netleşti.",
      category: "asgari-ucret",
      status: "published",
      publishedAt: "2026-11-20T09:00:00+03:00",
      author: "site-sahibi",
      sources: [{ name: "Bakanlık", url: "https://www.csgb.gov.tr/duyuru", type: "resmi" }],
      whatItMeans: "Yeni oranlar Ocak ayı itibarıyla tüm ücretli çalışanların bordrolarına yansıyacak.",
      relatedTools: ["net-brut-ucret-hesaplama"],
      aiAssisted: false,
      verified: { figures: true, sources: true, checkedAt: "2026-11-20T09:00:00+03:00" },
    };

    const r1 = validateGundemFrontmatter({ ...base, title: "Çok kısa" }, "test-haber");
    expect(r1.errors.some((e) => e.includes("E01"))).toBe(true);

    const r5 = validateGundemFrontmatter({ ...base, publishedAt: "2026-11-20" }, "test-haber");
    expect(r5.errors.some((e) => e.includes("E05"))).toBe(true);

    const r11 = validateGundemFrontmatter(
      { ...base, verified: { figures: false, sources: true, checkedAt: "2026-11-20T09:00:00+03:00" } },
      "test-haber"
    );
    expect(r11.errors.some((e) => e.includes("E11"))).toBe(true);
  });
});
