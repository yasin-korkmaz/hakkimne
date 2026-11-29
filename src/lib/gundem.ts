import { AKTIF_ARAC_SLUGS, type AracSlug } from "@/config/araclar";
import {
  DEFAULT_GUNDEM_DIR,
  formatTarih,
  isStale,
  isVisible,
  readAllGundemFiles,
} from "./gundemHelpers";
import {
  KATEGORILER,
  getKategoriTanimi,
  type GundemKategori,
  type GundemPost,
} from "./gundemTypes";

/**
 * gundem.ts — Gündem Haber İçeriği Sorgu API Modülü
 *
 * Algoritma: Doğrulanmış haber kayıtları üzerinde statik export güvenli yayın,
 * kategori, tekil slug ve ilişkili haber/araç sorgularını sunar.
 * Dayanak: Statik yayın güvenliği (taslak sızıntısını önleme) ve 5187 sayılı Basın Kanunu.
 */

export { KATEGORILER, formatTarih, getKategoriTanimi, isStale, isVisible };
export type {
  GundemFrontmatter,
  GundemGorsel,
  GundemKategori,
  GundemKaynak,
  GundemKaynakTipi,
  GundemPost,
  KategoriTanimi,
} from "./gundemTypes";

const ARAC_SLUG_SET = new Set<string>(AKTIF_ARAC_SLUGS);

/**
 * getPublishedNews — Yayında ve yayın saati gelmiş tüm haberleri yeniden eskiye sıralar.
 */
export function getPublishedNews(
  now: Date = new Date(),
  contentDir: string = DEFAULT_GUNDEM_DIR
): GundemPost[] {
  return readAllGundemFiles(contentDir, now)
    .filter((post) => isVisible(post.frontmatter, now))
    .sort((a, b) => {
      const timeA = Date.parse(a.frontmatter.publishedAt ?? "") || 0;
      const timeB = Date.parse(b.frontmatter.publishedAt ?? "") || 0;
      return timeB - timeA;
    });
}

/**
 * getNewsBySlug — Slug ile tekil haberi getirir; üretim ortamında taslak ASLA döndürmez.
 */
export function getNewsBySlug(
  slug: string,
  includeDraft: boolean = false,
  now: Date = new Date(),
  contentDir: string = DEFAULT_GUNDEM_DIR
): GundemPost | null {
  const cleanSlug = slug.replace(/\.mdx?$/, "");
  const post = readAllGundemFiles(contentDir, now).find((p) => p.slug === cleanSlug);
  if (!post) return null;

  if (process.env.NODE_ENV === "production") {
    return isVisible(post.frontmatter, now) ? post : null;
  }
  if (includeDraft) {
    return post;
  }
  return isVisible(post.frontmatter, now) ? post : null;
}

/**
 * getNewsByCategory — Belirli bir kategorideki yayında olan haberleri getirir.
 */
export function getNewsByCategory(
  kategori: GundemKategori,
  now: Date = new Date(),
  contentDir: string = DEFAULT_GUNDEM_DIR
): GundemPost[] {
  return getPublishedNews(now, contentDir).filter(
    (post) => post.frontmatter.category === kategori
  );
}

/**
 * getLatestNews — Yayında olan en yeni n haberi döndürür.
 */
export function getLatestNews(
  n: number,
  now: Date = new Date(),
  contentDir: string = DEFAULT_GUNDEM_DIR
): GundemPost[] {
  return getPublishedNews(now, contentDir).slice(0, Math.max(0, n));
}

/**
 * getRelatedNews — Haber slug'ı, araç slug'ı veya kategoriye göre ilgili n haberi döndürür.
 */
export function getRelatedNews(
  key: string,
  n: number,
  now: Date = new Date(),
  contentDir: string = DEFAULT_GUNDEM_DIR
): GundemPost[] {
  const limit = Math.max(0, n);
  const published = getPublishedNews(now, contentDir);
  if (limit === 0 || published.length === 0) return [];

  if (ARAC_SLUG_SET.has(key)) {
    return published
      .filter((p) => p.frontmatter.relatedTools.includes(key as AracSlug))
      .slice(0, limit);
  }

  if (getKategoriTanimi(key)) {
    return published
      .filter((p) => p.frontmatter.category === key)
      .slice(0, limit);
  }

  const target = published.find((p) => p.slug === key);
  if (!target) return [];

  const explicit = (target.frontmatter.relatedNews ?? [])
    .map((relSlug) => published.find((p) => p.slug === relSlug))
    .filter((p): p is GundemPost => Boolean(p && p.slug !== key));

  const seen = new Set(explicit.map((p) => p.slug));
  const sameCat = published.filter(
    (p) =>
      p.slug !== key &&
      !seen.has(p.slug) &&
      p.frontmatter.category === target.frontmatter.category
  );

  return [...explicit, ...sameCat].slice(0, limit);
}

/**
 * getCategoriesWithNews — En az bir yayında haberi bulunan kategorileri listeler.
 */
export function getCategoriesWithNews(
  now: Date = new Date(),
  contentDir: string = DEFAULT_GUNDEM_DIR
): GundemKategori[] {
  const used = new Set(
    getPublishedNews(now, contentDir).map((post) => post.frontmatter.category)
  );
  return KATEGORILER.map((k) => k.slug).filter((slug) => used.has(slug));
}
