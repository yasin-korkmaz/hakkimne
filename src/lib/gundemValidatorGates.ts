import { AKTIF_ARAC_SLUGS, type AracSlug } from "@/config/araclar";
import type { GundemKategori, GundemKaynakTipi } from "./gundemTypes";
import {
  formatRuleMessage,
  isRecord,
  isValidOffsetIso,
  type RecordData,
} from "./gundemValidatorCore";

/**
 * gundemValidatorGates.ts — Kaynak, Araç ve Yayın Kapısı Doğrulayıcıları
 *
 * Algoritma: E08, E10–E13, E15–E17 ile UYARI-A ve UYARI-B kurallarını denetler.
 * Dayanak: Kaynak güvenilirliği, insan editör denetimi ve yer tutucu koruması ilkeleri.
 */

const KAYNAK_TIPI_SET = new Set<string>(["resmi", "mahkeme", "basin", "diger"]);
const ARAC_SET = new Set<string>(AKTIF_ARAC_SLUGS);
const RESMI_UYARI_SET = new Set<string>(["asgari-ucret", "kidem-ihbar", "mevzuat"]);
const PLACEHOLDER_RE = /\[DEĞER\]|\bTODO\b|\bLOREM\b|\bXXX\b/i;
const ORNEK_RE = /(?:^|[\s:;.,(])ÖRNEK(?:$|[\s:;.,)])/;

/**
 * validateSourcesAndTools — E08, E10, UYARI-A ve UYARI-B kurallarını denetler.
 */
export function validateSourcesAndTools(
  data: RecordData,
  slug: string,
  errors: string[],
  warnings: string[]
): void {
  const sources = data.sources;
  if (!Array.isArray(sources) || sources.length === 0) {
    errors.push(formatRuleMessage(slug, "E08", "En az 1 geçerli kaynak eklenmelidir."));
  } else {
    const seenUrls = new Set<string>();
    const types: GundemKaynakTipi[] = [];
    for (const item of sources) {
      if (!isRecord(item)) {
        errors.push(formatRuleMessage(slug, "E08", "Her kaynak nesne formatında olmalıdır."));
        continue;
      }
      const name = typeof item.name === "string" ? item.name.trim() : "";
      const url = typeof item.url === "string" ? item.url.trim() : "";
      const type = typeof item.type === "string" ? item.type : "";
      if (!name || !url.startsWith("https://") || !KAYNAK_TIPI_SET.has(type)) {
        errors.push(
          formatRuleMessage(slug, "E08", "Kaynak adı dolu, URL https:// ile başlamalı ve tipi geçerli olmalıdır.")
        );
      } else {
        try {
          new URL(url);
        } catch {
          errors.push(formatRuleMessage(slug, "E08", `Geçersiz kaynak URL'si: ${url}`));
        }
      }
      if (url && seenUrls.has(url)) {
        errors.push(formatRuleMessage(slug, "E08", `Kopya kaynak URL'si tespit edildi: ${url}`));
      }
      if (url) seenUrls.add(url);
      if (KAYNAK_TIPI_SET.has(type)) types.push(type as GundemKaynakTipi);
    }

    if (types.length > 0 && types.every((t) => t === "basin")) {
      warnings.push(
        formatRuleMessage(slug, "UYARI-A", "Kaynakların tümü 'basin' tipinde; resmi kaynak eklenmesi önerilir.")
      );
    }
    if (
      typeof data.category === "string" &&
      RESMI_UYARI_SET.has(data.category as GundemKategori) &&
      types.length > 0 &&
      !types.includes("resmi")
    ) {
      warnings.push(
        formatRuleMessage(slug, "UYARI-B", `${data.category} kategorisinde hiç 'resmi' kaynak bulunmuyor.`)
      );
    }
  }

  const tools = data.relatedTools;
  const toolsOk =
    Array.isArray(tools) &&
    tools.length >= 1 &&
    tools.length <= 2 &&
    tools.every((t) => typeof t === "string" && ARAC_SET.has(t as AracSlug));
  if (!toolsOk) {
    errors.push(
      formatRuleMessage(slug, "E10", "relatedTools 1 veya 2 geçerli aktif araç slug'ı içermelidir.")
    );
  }
}

/**
 * validateEditorialGates — E11, E12, E13, E15, E16 ve E17 yayın kapısı kurallarını denetler.
 */
export function validateEditorialGates(
  data: RecordData,
  slug: string,
  errors: string[],
  warnings: string[],
  options?: { content?: string; existingSlugs?: string[]; guideSlugs?: string[] }
): void {
  const isPublished = data.status === "published";

  if (!isRecord(data.verified) || !isValidOffsetIso(data.verified.checkedAt)) {
    errors.push(formatRuleMessage(slug, "E11", "verified nesnesi ve ofsetli checkedAt zorunludur."));
  } else if (isPublished && (data.verified.figures !== true || data.verified.sources !== true)) {
    errors.push(
      formatRuleMessage(slug, "E11", "Yayındaki haberde verified.figures ve verified.sources true olmalıdır.")
    );
  }

  if (typeof data.aiAssisted !== "boolean") {
    errors.push(formatRuleMessage(slug, "E12", "aiAssisted açıkça boolean olmalıdır."));
  } else if (data.aiAssisted && (data.humanReviewed !== true || !isValidOffsetIso(data.reviewedAt))) {
    errors.push(
      formatRuleMessage(slug, "E12", "aiAssisted true ise humanReviewed true ve ofsetli reviewedAt zorunludur.")
    );
  }

  if (data.image !== undefined) {
    const imgOk =
      isRecord(data.image) &&
      typeof data.image.alt === "string" &&
      data.image.alt.trim().length > 0 &&
      typeof data.image.src === "string" &&
      data.image.src.trim().length > 0;
    if (!imgOk) {
      errors.push(formatRuleMessage(slug, "E13", "image tanımlıysa src ve alt alanları zorunludur."));
    }
  }

  if (data.relatedGuides !== undefined && options?.guideSlugs) {
    const ok =
      Array.isArray(data.relatedGuides) &&
      data.relatedGuides.every((g) => typeof g === "string" && options.guideSlugs?.includes(g));
    if (!ok) errors.push(formatRuleMessage(slug, "E15", "relatedGuides içinde geçersiz rehber slug'ı var."));
  }

  if (data.relatedNews !== undefined && options?.existingSlugs) {
    const ok =
      Array.isArray(data.relatedNews) &&
      data.relatedNews.every(
        (n) => typeof n === "string" && n !== slug && options.existingSlugs?.includes(n)
      );
    if (!ok) errors.push(formatRuleMessage(slug, "E15", "relatedNews içinde geçersiz haber slug'ı var."));
  }

  if (typeof options?.content === "string") {
    const body = options.content.trim();
    if (isPublished && (PLACEHOLDER_RE.test(body) || ORNEK_RE.test(body))) {
      errors.push(
        formatRuleMessage(slug, "E16", "Yayındaki haber gövdesinde yer tutucu ([DEĞER], TODO, ÖRNEK, LOREM, XXX) bulunamaz.")
      );
    }
    const wordCount = body ? body.split(/\s+/).filter(Boolean).length : 0;
    if (wordCount < 40) {
      const msg = formatRuleMessage(slug, "E17", `Gövde en az 40 kelime olmalıdır (mevcut: ${wordCount}).`);
      if (isPublished) errors.push(msg);
      else warnings.push(msg);
    } else if (wordCount < 150 || wordCount > 600) {
      warnings.push(
        formatRuleMessage(slug, "E17", `Gövde uzunluğu önerilen 150-600 kelime aralığının dışında (${wordCount}).`)
      );
    }
  }
}
