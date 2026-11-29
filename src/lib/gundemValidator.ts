import {
  formatRuleMessage,
  isRecord,
  validateCoreFields,
  validateDatesAndPeople,
} from "./gundemValidatorCore";
import {
  validateEditorialGates,
  validateSourcesAndTools,
} from "./gundemValidatorGates";

/**
 * gundemValidator.ts — Gündem Haber Frontmatter ve Koleksiyon Doğrulayıcısı
 *
 * Algoritma: Tekil haber frontmatter doğrulaması (E01–E17, UYARI-A/B), döngüsel
 * relatedNews tespiti ve build zamanı doğrulama kapısı yürütmesini sağlar.
 * Dayanak: Statik yayın bütünlüğü ve yanlış/eksik mevzuat bilgisini önleme kuralı.
 */

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

export interface ValidateOptions {
  content?: string;
  existingSlugs?: string[];
  guideSlugs?: string[];
}

/**
 * validateGundemFrontmatter — Verilen frontmatter ve opsiyonel gövdeyi E01–E17 kurallarına göre doğrular.
 */
export function validateGundemFrontmatter(
  data: unknown,
  slug: string,
  options?: ValidateOptions
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isRecord(data)) {
    errors.push(formatRuleMessage(slug, "E01", "Frontmatter geçerli bir nesne değil."));
    return { errors, warnings };
  }

  validateCoreFields(data, slug, errors, warnings, options?.existingSlugs);
  validateDatesAndPeople(data, slug, errors);
  validateSourcesAndTools(data, slug, errors, warnings);
  validateEditorialGates(data, slug, errors, warnings, options);

  return { errors, warnings };
}

/**
 * checkCircularRelatedNews — Haberler arası döngüsel relatedNews ilişkilerini tespit eder.
 * Döngüler build'i durdurmaz; uyarı dizisi döndürür ve console.warn üretir.
 */
export function checkCircularRelatedNews(
  items: ReadonlyArray<{ slug: string; relatedNews?: string[] }>
): string[] {
  const warnings: string[] = [];
  const graph = new Map<string, string[]>();

  for (const item of items) {
    graph.set(item.slug, item.relatedNews ?? []);
  }

  const visited = new Set<string>();
  const inStack = new Set<string>();

  function dfs(node: string, trail: string[]): void {
    visited.add(node);
    inStack.add(node);

    for (const next of graph.get(node) ?? []) {
      if (!graph.has(next)) continue;
      if (inStack.has(next)) {
        const msg = `[${node}] UYARI-CIRCULAR: relatedNews içinde döngüsel referans tespit edildi (${[...trail, next].join(" -> ")}).`;
        if (!warnings.includes(msg)) {
          warnings.push(msg);
          console.warn(msg);
        }
      } else if (!visited.has(next)) {
        dfs(next, [...trail, next]);
      }
    }

    inStack.delete(node);
  }

  for (const item of items) {
    if (!visited.has(item.slug)) {
      dfs(item.slug, [item.slug]);
    }
  }

  return warnings;
}

/**
 * assertValidGundemCollection — Derleme anında tüm doğrulama hatalarını ve uyarılarını raporlar.
 * Üretim build'inde hata varsa console.error basıp process.exit(1) ile build'i durdurur.
 */
export function assertValidGundemCollection(
  results: ReadonlyArray<ValidationResult>,
  circularItems: ReadonlyArray<{ slug: string; relatedNews?: string[] }>,
  exitOnError = process.env.NODE_ENV === "production" && !process.env.VITEST
): void {
  const allErrors = results.flatMap((r) => r.errors);
  const allWarnings = results.flatMap((r) => r.warnings);

  for (const warn of allWarnings) {
    console.warn(warn);
  }

  checkCircularRelatedNews(circularItems);

  if (allErrors.length > 0) {
    for (const err of allErrors) {
      console.error(err);
    }
    if (exitOnError) {
      process.exit(1);
    }
  }
}
