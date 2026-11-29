import { authors } from "@/config/authors";
import { KATEGORILER } from "./gundemTypes";

/**
 * gundemValidatorCore.ts — Gündem Temel Alan ve Tarih Doğrulama Yardımcıları
 *
 * Algoritma: E01–E07, E09 ve E14 kurallarını saf TypeScript type guard kontrolleriyle
 * uygular; saat dilimi ofsetli ISO tarih ve slug benzersizliği denetimini yapar.
 * Dayanak: Google News başlık/tarih standartları ve editoryal veri bütünlüğü kuralları.
 */

const ISO_OFFSET_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_DATE_RE = /(?:^|-)(?:19|20)\d{2}(?:-|$)/;
const KATEGORI_SET = new Set<string>(KATEGORILER.map((k) => k.slug));

export type RecordData = Record<string, unknown>;

/**
 * isRecord — Değerin düz bir nesne (Record) olup olmadığını doğrular.
 */
export function isRecord(val: unknown): val is RecordData {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

/**
 * isValidOffsetIso — Saat dilimi ofseti (+03:00 veya Z) içeren ISO 8601 tarihi doğrular.
 */
export function isValidOffsetIso(val: unknown): val is string {
  if (typeof val !== "string" || !ISO_OFFSET_RE.test(val)) return false;
  return !Number.isNaN(Date.parse(val));
}

/**
 * formatRuleMessage — Dosya/slug adı ve kural kodunu içeren standart mesaj üretir.
 */
export function formatRuleMessage(slug: string, code: string, msg: string): string {
  return `[${slug}] ${code}: ${msg}`;
}

/**
 * validateCoreFields — E01, E02, E03, E04, E09 ve E14 kurallarını denetler.
 */
export function validateCoreFields(
  data: RecordData,
  slug: string,
  errors: string[],
  warnings: string[],
  existingSlugs?: string[]
): void {
  const title = typeof data.title === "string" ? data.title.trim() : "";
  if (title.length < 20 || title.length > 110) {
    errors.push(formatRuleMessage(slug, "E01", "title 20-110 karakter arasında olmalıdır."));
  }

  const desc = typeof data.description === "string" ? data.description.trim() : "";
  if (desc.length === 0) {
    warnings.push(formatRuleMessage(slug, "E02", "description eksik veya boş."));
  } else if (desc.length < 120 || desc.length > 160) {
    warnings.push(
      formatRuleMessage(slug, "E02", "description 120-160 karakter aralığının dışında.")
    );
  }

  if (typeof data.category !== "string" || !KATEGORI_SET.has(data.category)) {
    errors.push(formatRuleMessage(slug, "E03", "category sabit kategori listesinde değil."));
  }

  if (data.status !== "draft" && data.status !== "published") {
    errors.push(formatRuleMessage(slug, "E04", "status yalnızca 'draft' veya 'published' olabilir."));
  }

  const whatItMeans = typeof data.whatItMeans === "string" ? data.whatItMeans.trim() : "";
  if (whatItMeans.length < 20 || whatItMeans.length > 300) {
    errors.push(formatRuleMessage(slug, "E09", "whatItMeans 20-300 karakter arasında olmalıdır."));
  }

  const slugValid =
    slug.length > 0 &&
    slug.length <= 80 &&
    SLUG_RE.test(slug) &&
    !SLUG_DATE_RE.test(slug);
  const slugCount = existingSlugs ? existingSlugs.filter((s) => s === slug).length : 0;
  if (!slugValid || slugCount > 1) {
    errors.push(
      formatRuleMessage(
        slug,
        "E14",
        "slug küçük harf ASCII kebab-case, en fazla 80 karakter, tarihsiz ve benzersiz olmalıdır."
      )
    );
  }
}

/**
 * validateDatesAndPeople — E05, E06 ve E07 (yayın/güncelleme tarihi ve yazar/editör) kurallarını denetler.
 */
export function validateDatesAndPeople(
  data: RecordData,
  slug: string,
  errors: string[]
): void {
  const isPublished = data.status === "published";
  if (isPublished && !isValidOffsetIso(data.publishedAt)) {
    errors.push(
      formatRuleMessage(slug, "E05", "published haberde ofsetli ISO 8601 publishedAt zorunludur.")
    );
  } else if (data.publishedAt !== undefined && !isValidOffsetIso(data.publishedAt)) {
    errors.push(
      formatRuleMessage(slug, "E05", "publishedAt geçerli ofsetli ISO 8601 biçiminde olmalıdır.")
    );
  }

  if (data.updatedAt !== undefined) {
    if (!isValidOffsetIso(data.updatedAt)) {
      errors.push(
        formatRuleMessage(slug, "E06", "updatedAt geçerli ofsetli ISO 8601 biçiminde olmalıdır.")
      );
    } else if (
      isValidOffsetIso(data.publishedAt) &&
      Date.parse(data.updatedAt) < Date.parse(data.publishedAt)
    ) {
      errors.push(formatRuleMessage(slug, "E06", "updatedAt, publishedAt tarihinden önce olamaz."));
    }
  }

  const authorKeys = Object.keys(authors);
  if (typeof data.author !== "string" || !authorKeys.includes(data.author)) {
    errors.push(formatRuleMessage(slug, "E07", "author authors.ts kataloğunda tanımlı değil."));
  }
  if (
    data.editor !== undefined &&
    (typeof data.editor !== "string" || !authorKeys.includes(data.editor))
  ) {
    errors.push(formatRuleMessage(slug, "E07", "editor authors.ts kataloğunda tanımlı değil."));
  }
}
