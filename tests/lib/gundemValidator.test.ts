import { describe, expect, it } from "vitest";
import { validateGundemFrontmatter, type ValidateOptions } from "@/lib/gundemValidator";

/**
 * gundemValidator.test.ts — E01–E17 ve Editoryal Uyarı Kuralları Matris Testleri
 * Dayanak: Her kural için en az 1 geçerli (pass) ve 1 ihlal (fail) senaryosunun doğrulanması.
 */

const VALID_BODY = Array.from({ length: 155 }, (_, i) => `kelime${i + 1}`).join(" ");

function makeValidFrontmatter(): Record<string, unknown> {
  return {
    title: "Kıdem tazminatı tavanı ikinci altı ay için güncellendi",
    description:
      "Hazine ve Maliye Bakanlığı genelgesi ile memur maaş katsayısına bağlı olarak kıdem tazminatı tavan tutarı yeniden belirlendi ve yürürlüğe girdi.",
    category: "kidem-ihbar",
    status: "published",
    publishedAt: "2026-07-05T10:00:00+03:00",
    updatedAt: "2026-07-06T10:00:00+03:00",
    author: "site-sahibi",
    editor: "site-sahibi",
    sources: [
      { name: "Hazine ve Maliye Bakanlığı", url: "https://www.hmb.gov.tr/genelge", type: "resmi" },
    ],
    whatItMeans:
      "Brüt maaşı tavanın üzerinde olan çalışanların yıl bazlı kıdem tazminatı üst sınırı yükseldi.",
    relatedTools: ["kidem-tazminati-hesaplama"],
    relatedGuides: ["istifa-ettim-kidem-tazminati"],
    relatedNews: ["diger-haber"],
    aiAssisted: false,
    verified: { figures: true, sources: true, checkedAt: "2026-07-05T09:30:00+03:00" },
    image: { src: "/og-default.png", alt: "Kıdem tazminatı bilgilendirme görseli", width: 1200, height: 630 },
  };
}

const VALID_OPTS: ValidateOptions = {
  content: VALID_BODY,
  existingSlugs: ["kidem-tavani-guncellemesi", "diger-haber"],
  guideSlugs: ["istifa-ettim-kidem-tazminati"],
};

describe("validateGundemFrontmatter — E01..E17 Geçer Senaryo", () => {
  it("tüm kuralları sağlayan geçerli veri 0 hata ve 0 uyarı üretir", () => {
    const res = validateGundemFrontmatter(makeValidFrontmatter(), "kidem-tavani-guncellemesi", VALID_OPTS);
    expect(res.errors).toEqual([]);
    expect(res.warnings).toEqual([]);
  });
});

describe("validateGundemFrontmatter — E01..E17 Geçmez Senaryolar", () => {
  const cases: Array<{
    code: string;
    target: "errors" | "warnings";
    mutate: (fm: Record<string, unknown>) => Record<string, unknown>;
    slug?: string;
    opts?: ValidateOptions;
  }> = [
    { code: "E01", target: "errors", mutate: (fm) => ({ ...fm, title: "Kısa başlık" }) },
    { code: "E02", target: "warnings", mutate: (fm) => ({ ...fm, description: "Kısa özet." }) },
    { code: "E03", target: "errors", mutate: (fm) => ({ ...fm, category: "gecersiz-kategori" }) },
    { code: "E04", target: "errors", mutate: (fm) => ({ ...fm, status: "archived" }) },
    { code: "E05", target: "errors", mutate: (fm) => ({ ...fm, publishedAt: "2026-07-05" }) },
    { code: "E06", target: "errors", mutate: (fm) => ({ ...fm, updatedAt: "2026-07-01T10:00:00+03:00" }) },
    { code: "E07", target: "errors", mutate: (fm) => ({ ...fm, author: "sahte-yazar" }) },
    {
      code: "E08",
      target: "errors",
      mutate: (fm) => ({ ...fm, sources: [{ name: "Site", url: "http://example.com", type: "resmi" }] }),
    },
    { code: "E09", target: "errors", mutate: (fm) => ({ ...fm, whatItMeans: "Çok kısa" }) },
    { code: "E10", target: "errors", mutate: (fm) => ({ ...fm, relatedTools: [] }) },
    {
      code: "E11",
      target: "errors",
      mutate: (fm) => ({
        ...fm,
        verified: { figures: false, sources: true, checkedAt: "2026-07-05T09:30:00+03:00" },
      }),
    },
    { code: "E12", target: "errors", mutate: (fm) => ({ ...fm, aiAssisted: true, humanReviewed: false }) },
    {
      code: "E13",
      target: "errors",
      mutate: (fm) => ({ ...fm, image: { src: "/og-default.png", alt: "", width: 1200, height: 630 } }),
    },
    { code: "E14", target: "errors", slug: "hatali-slug-2026", mutate: (fm) => fm },
    {
      code: "E15",
      target: "errors",
      mutate: (fm) => ({ ...fm, relatedGuides: ["olmayan-rehber"] }),
    },
    {
      code: "E16",
      target: "errors",
      mutate: (fm) => fm,
      opts: { ...VALID_OPTS, content: `${VALID_BODY} TODO burada duzeltme yapilacak.` },
    },
    {
      code: "E17",
      target: "errors",
      mutate: (fm) => fm,
      opts: { ...VALID_OPTS, content: "Yirmi kelimeden bile daha kisa bir yayin metni." },
    },
  ];

  it.each(cases)("$code kuralı ihlalinde beklenen $target çıktısını üretir", ({ code, target, mutate, slug, opts }) => {
    const res = validateGundemFrontmatter(
      mutate(makeValidFrontmatter()),
      slug ?? "kidem-tavani-guncellemesi",
      opts ?? VALID_OPTS
    );
    expect(res[target].some((m) => m.includes(code))).toBe(true);
  });

  it("UYARI-A ve UYARI-B tüm kaynaklar basınsa ve resmi kaynak yoksa tetiklenir", () => {
    const fm = {
      ...makeValidFrontmatter(),
      sources: [{ name: "Ekonomi Gazetesi", url: "https://example.com/haber", type: "basin" }],
    };
    const res = validateGundemFrontmatter(fm, "kidem-tavani-guncellemesi", VALID_OPTS);
    expect(res.errors).toEqual([]);
    expect(res.warnings.some((w) => w.includes("UYARI-A"))).toBe(true);
    expect(res.warnings.some((w) => w.includes("UYARI-B"))).toBe(true);
  });

  it("E17 uyarısı gövde 40-149 kelime aralığındayken tetiklenir", () => {
    const shortBody = Array.from({ length: 100 }, (_, i) => `kelime${i + 1}`).join(" ");
    const res = validateGundemFrontmatter(makeValidFrontmatter(), "kidem-tavani-guncellemesi", {
      ...VALID_OPTS,
      content: shortBody,
    });
    expect(res.errors).toEqual([]);
    expect(res.warnings.some((w) => w.includes("E17") && w.includes("150-600"))).toBe(true);
  });
});
