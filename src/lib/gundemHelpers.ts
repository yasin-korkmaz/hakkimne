import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { siteConfig } from "@/config/site";
import {
  STALE_KATEGORILER,
  type GundemFrontmatter,
  type GundemPost,
} from "./gundemTypes";
import {
  assertValidGundemCollection,
  validateGundemFrontmatter,
} from "./gundemValidator";

/**
 * gundemHelpers.ts — Gündem Tarih, Görünürlük, Bayatlama ve Dosya Okuma Yardımcıları
 *
 * Algoritma: Europe/Istanbul mutlak tarih biçimlemesi, yayın zamanı kapısı, 180 günlük
 * bayatlama kontrolü ve dosya sisteminden MDX içeriklerinin doğrulamalı yüklenmesi.
 * Dayanak: Statik build güvenliği ve 5187 sayılı Basın Kanunu güncel bilgi yükümlülüğü.
 */

export const DEFAULT_GUNDEM_DIR = path.join(process.cwd(), "content", "gundem");
const DEFAULT_REHBER_DIR = path.join(process.cwd(), "content", "rehber");

/**
 * formatTarih — ISO 8601 tarihini Europe/Istanbul saat diliminde mutlak Türkçe tarihe çevirir.
 */
export function formatTarih(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

/**
 * isVisible — Haberin belirtilen anda yayında olup olmadığını belirler.
 */
export function isVisible(
  frontmatter: Pick<GundemFrontmatter, "status" | "publishedAt">,
  now: Date = new Date()
): boolean {
  if (frontmatter.status !== "published" || !frontmatter.publishedAt) {
    return false;
  }
  const publishedMs = Date.parse(frontmatter.publishedAt);
  return !Number.isNaN(publishedMs) && publishedMs <= now.getTime();
}

/**
 * isStale — Mevzuata duyarlı kategorilerdeki haberin bayatlama eşiğini aşıp aşmadığını denetler.
 */
export function isStale(
  frontmatter: Pick<GundemFrontmatter, "category" | "publishedAt" | "updatedAt">,
  now: Date = new Date(),
  staleDays: number = siteConfig.gundem.staleDays
): boolean {
  if (!STALE_KATEGORILER.has(frontmatter.category)) return false;
  const refIso = frontmatter.updatedAt ?? frontmatter.publishedAt;
  if (!refIso) return false;
  const refMs = Date.parse(refIso);
  if (Number.isNaN(refMs)) return false;
  return now.getTime() - refMs > staleDays * 24 * 60 * 60 * 1000;
}

function getGuideSlugs(): string[] {
  if (!fs.existsSync(DEFAULT_REHBER_DIR)) return [];
  return fs
    .readdirSync(DEFAULT_REHBER_DIR)
    .filter((file) => /\.mdx?$/.test(file))
    .map((file) => file.replace(/\.mdx?$/, ""));
}

/**
 * readAllGundemFiles — Verilen dizindeki tüm MDX haberlerini okur, doğrular ve GundemPost üretir.
 */
export function readAllGundemFiles(
  contentDir: string = DEFAULT_GUNDEM_DIR,
  now: Date = new Date()
): GundemPost[] {
  if (!fs.existsSync(contentDir)) return [];

  const files = fs.readdirSync(contentDir).filter((file) => /\.mdx?$/.test(file));
  if (files.length === 0) return [];

  const parsed = files.map((file) => {
    const slug = file.replace(/\.mdx?$/, "");
    const raw = fs.readFileSync(path.join(contentDir, file), "utf-8");
    const { data, content } = matter(raw);
    return { slug, data, content };
  });

  const existingSlugs = parsed.map((item) => item.slug);
  const guideSlugs = getGuideSlugs();

  const validationResults = parsed.map((item) =>
    validateGundemFrontmatter(item.data, item.slug, {
      content: item.content,
      existingSlugs,
      guideSlugs,
    })
  );

  const circularInputs = parsed.map((item) => ({
    slug: item.slug,
    relatedNews: Array.isArray(item.data?.relatedNews)
      ? (item.data.relatedNews as string[])
      : undefined,
  }));

  assertValidGundemCollection(validationResults, circularInputs);

  return parsed.map((item) => {
    const fm = item.data as GundemFrontmatter;
    return {
      slug: item.slug,
      url: `/gundem/${item.slug}/`,
      frontmatter: fm,
      content: item.content,
      staleNotice: isStale(fm, now),
    };
  });
}
