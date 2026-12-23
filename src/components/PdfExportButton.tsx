"use client";

import React, { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { trackEvent } from "@/lib/analytics";

/**
 * PdfExportButton.tsx — İstemci Taraflı HTML'den PDF Rapor Oluşturucu
 * Dayanak: 1475 md. 14 & 4857 md. 17 tazminat dökümünün resmî kayıt altına alınması.
 * html2canvas ve jspdf dinamik import ile SSR ortamında hata vermeden çalışır.
 */

interface PdfExportButtonProps {
  targetId?: string;
  targetRef?: React.RefObject<HTMLElement | null>;
  fileName?: string;
}

const UNSUPPORTED_COLOR_RE = /\b(?:lab|oklab|lch|oklch|color|color-mix)\([^)]*\)/gi;

/**
 * Tarayıcının Canvas 2D API'sini kullanarak lab()/oklch()/color() gibi
 * html2canvas tarafından desteklenmeyen renkleri güvenli RGB/HEX'e çevirir.
 */
function toSafeColor(raw: string, fallback: string, ctx: CanvasRenderingContext2D | null): string {
  if (!raw || !UNSUPPORTED_COLOR_RE.test(raw)) return raw;
  UNSUPPORTED_COLOR_RE.lastIndex = 0;

  if (ctx) {
    try {
      ctx.fillStyle = "#000000";
      ctx.fillStyle = raw;
      const normalized = ctx.fillStyle;
      if (normalized && !UNSUPPORTED_COLOR_RE.test(normalized)) {
        UNSUPPORTED_COLOR_RE.lastIndex = 0;
        return normalized;
      }
      UNSUPPORTED_COLOR_RE.lastIndex = 0;
    } catch {
      // Desteklenmeyen değerde varsayılan güvenli renge dön
    }
  }
  return fallback;
}

/**
 * Klonlanan dokümandaki <style> etiketleri ile hedef ve alt elementlerin
 * html2canvas'ın ayrıştıramadığı modern CSS renklerini güvenli değerlere dönüştürür.
 */
function sanitizeColorsForHtml2Canvas(clonedDoc: Document, clonedElement: HTMLElement): void {
  const probe = clonedDoc.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const ctx = probe.getContext("2d");

  clonedDoc.querySelectorAll("style").forEach((styleEl) => {
    const css = styleEl.textContent || "";
    if (!UNSUPPORTED_COLOR_RE.test(css)) return;
    UNSUPPORTED_COLOR_RE.lastIndex = 0;
    styleEl.textContent = css.replace(UNSUPPORTED_COLOR_RE, (match) =>
      toSafeColor(match, "#0f172a", ctx)
    );
  });

  const view = clonedDoc.defaultView;
  if (!view) return;

  const colorProps: Array<{ prop: string; fallback: string }> = [
    { prop: "color", fallback: "#0f172a" },
    { prop: "background-color", fallback: "#ffffff" },
    { prop: "border-top-color", fallback: "#e2e8f0" },
    { prop: "border-right-color", fallback: "#e2e8f0" },
    { prop: "border-bottom-color", fallback: "#e2e8f0" },
    { prop: "border-left-color", fallback: "#e2e8f0" },
    { prop: "outline-color", fallback: "#1e3a8a" },
    { prop: "text-decoration-color", fallback: "#0f172a" },
    { prop: "fill", fallback: "#0f172a" },
    { prop: "stroke", fallback: "#0f172a" },
  ];

  const targets: HTMLElement[] = [
    clonedDoc.documentElement,
    clonedDoc.body,
    clonedElement,
    ...Array.from(clonedElement.querySelectorAll<HTMLElement>("*")),
  ];

  for (const el of targets) {
    const computed = view.getComputedStyle(el);
    for (const { prop, fallback } of colorProps) {
      const value = computed.getPropertyValue(prop);
      if (value && UNSUPPORTED_COLOR_RE.test(value)) {
        UNSUPPORTED_COLOR_RE.lastIndex = 0;
        el.style.setProperty(prop, toSafeColor(value, fallback, ctx), "important");
      }
    }
    const boxShadow = computed.getPropertyValue("box-shadow");
    if (boxShadow && UNSUPPORTED_COLOR_RE.test(boxShadow)) {
      UNSUPPORTED_COLOR_RE.lastIndex = 0;
      el.style.setProperty("box-shadow", "none", "important");
    }
    const textShadow = computed.getPropertyValue("text-shadow");
    if (textShadow && UNSUPPORTED_COLOR_RE.test(textShadow)) {
      UNSUPPORTED_COLOR_RE.lastIndex = 0;
      el.style.setProperty("text-shadow", "none", "important");
    }
  }
}

export default function PdfExportButton({
  targetId = "pdf-content",
  targetRef,
  fileName = "HakkimNedir_Tazminat_Raporu_2026.pdf",
}: PdfExportButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    try {
      setLoading(true);
      trackEvent("pdf_click");

      // Dinamik import ile SSR ortamında 'window' hatalarını önle
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");

      const element =
        targetRef?.current ||
        (targetId ? document.getElementById(targetId) : null) ||
        document.getElementById("pdf-content");

      if (!element) {
        console.warn("PDF dışa aktarımı için hedef element bulunamadı:", targetId);
        return;
      }

      // Elementi yüksek çözünürlüklü canvas'a çevir (lab/oklch renklerini onclone ile temizle)
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        onclone: (clonedDoc, clonedElement) => {
          sanitizeColorsForHtml2Canvas(clonedDoc, clonedElement);
        },
      });

      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const imgWidth = 190;
      const pageHeight = 295;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 10;

      // Sayfa taşmalarını yöneterek sayfaları ekle
      pdf.addImage(imgData, "PNG", 10, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 10, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(fileName);
    } catch (error) {
      console.error("PDF raporu oluşturulurken hata:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={loading}
      aria-label="Resmi Hak Raporunu PDF İndir"
      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border-2 border-[#1769E0] text-[#1769E0] hover:bg-blue-50/90 hover:border-[#123C68] hover:text-[#123C68] font-bold text-xs sm:text-sm transition-all shadow-xs min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] disabled:opacity-60 disabled:cursor-not-allowed w-full sm:w-auto"
    >
      {loading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin text-[#1769E0]" aria-hidden="true" />
          <span>Rapor Hazırlanıyor...</span>
        </>
      ) : (
        <>
          <FileDown className="w-4 h-4 text-[#1769E0]" aria-hidden="true" />
          <span>Resmi Hak Raporunu PDF İndir</span>
        </>
      )}
    </button>
  );
}
