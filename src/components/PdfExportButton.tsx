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
 * Klonlanan dokümandaki tüm <link rel="stylesheet"> ve <style> etiketlerini kaldırır;
 * hedef element ile alt elementlerini Tailwind sınıflarından arındırıp güvenli inline
 * HEX/RGB stillerle yeniden biçimlendirir. Böylece html2canvas Tailwind v4 CSS'teki
 * lab()/oklch()/color() fonksiyonlarını hiç ayrıştırmaz.
 */
function isolateInlineStylesForHtml2Canvas(
  clonedDoc: Document,
  clonedElement: HTMLElement,
  logoDataUrl: string | null
): void {
  const probe = clonedDoc.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const ctx = probe.getContext("2d");
  const view = clonedDoc.defaultView;

  const safeColorProps: Array<{ prop: string; fallback: string }> = [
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
    clonedElement,
    ...Array.from(clonedElement.querySelectorAll<HTMLElement>("*")),
  ];

  // Stil etiketleri silinmeden önce güvenli inline stilleri elementlere kilitle
  if (view) {
    for (const el of targets) {
      const computed = view.getComputedStyle(el);
      const inline: string[] = [
        `display: ${computed.display}`,
        `font-family: Arial, sans-serif`,
        `font-size: ${computed.fontSize}`,
        `font-weight: ${computed.fontWeight}`,
        `line-height: ${computed.lineHeight}`,
        `text-align: ${computed.textAlign}`,
        `padding: ${computed.padding}`,
        `margin: ${computed.margin}`,
        `border-width: ${computed.borderWidth}`,
        `border-style: ${computed.borderStyle}`,
        `border-radius: ${computed.borderRadius}`,
        `box-sizing: border-box`,
        `box-shadow: none`,
        `text-shadow: none`,
        `outline: none`,
      ];

      if (computed.display === "flex" || computed.display === "inline-flex") {
        inline.push(
          `flex-direction: ${computed.flexDirection}`,
          `justify-content: ${computed.justifyContent}`,
          `align-items: ${computed.alignItems}`,
          `gap: ${computed.gap}`
        );
      }

      if (computed.backgroundImage && !UNSUPPORTED_COLOR_RE.test(computed.backgroundImage)) {
        UNSUPPORTED_COLOR_RE.lastIndex = 0;
        inline.push(`background-image: ${computed.backgroundImage}`);
      } else {
        UNSUPPORTED_COLOR_RE.lastIndex = 0;
        inline.push(`background-image: none`);
      }

      for (const { prop, fallback } of safeColorProps) {
        const value = computed.getPropertyValue(prop);
        inline.push(`${prop}: ${toSafeColor(value, fallback, ctx)}`);
      }

      el.setAttribute("style", inline.join("; "));
      el.removeAttribute("class");
    }
  }

  // Tüm harici stylesheet ve gömülü <style> etiketlerini tamamen kaldır
  clonedDoc.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => node.remove());

  // PDF çıktısının en üstüne ortalanmış logo ve ince ayırıcı çizgi ekle
  const header = clonedDoc.createElement("div");
  header.setAttribute(
    "style",
    "padding: 0 0 10px 0; margin: 0 0 16px 0; border-bottom: 1px solid #e2e8f0; text-align: center; background-color: #ffffff;"
  );
  const logoImg = clonedDoc.createElement("img");
  logoImg.setAttribute("src", logoDataUrl || "/logo-icon.png");
  logoImg.setAttribute("alt", "hakkimnedir.com.tr");
  logoImg.setAttribute(
    "style",
    "height: 44px; width: auto; object-fit: contain; display: block; margin: 0 auto 12px auto;"
  );
  header.appendChild(logoImg);
  clonedElement.insertBefore(header, clonedElement.firstChild);

  // PDF çıktısının en altına ortalanmış site adı ve sağ altta oluşturma tarihi ekle
  const footer = clonedDoc.createElement("div");
  footer.setAttribute(
    "style",
    "position: relative; padding: 10px 0 0 0; margin: 16px 0 0 0; border-top: 1px solid #e2e8f0; text-align: center; font-family: Arial, sans-serif; font-size: 11px; color: #64748b; background-color: #ffffff;"
  );
  const brand = clonedDoc.createElement("span");
  brand.textContent = "hakkimnedir.com.tr";
  brand.setAttribute("style", "color: #64748b; font-size: 11px; font-weight: 600;");
  const dateEl = clonedDoc.createElement("span");
  dateEl.textContent = new Date().toLocaleDateString("tr-TR");
  dateEl.setAttribute(
    "style",
    "position: absolute; right: 0; top: 10px; color: #94a3b8; font-size: 10px;"
  );
  footer.appendChild(brand);
  footer.appendChild(dateEl);
  clonedElement.appendChild(footer);

  clonedDoc.documentElement.setAttribute(
    "style",
    "background-color: #ffffff; color: #0f172a; font-family: Arial, sans-serif;"
  );
  clonedDoc.body.setAttribute(
    "style",
    "background-color: #ffffff; color: #0f172a; font-family: Arial, sans-serif; margin: 0; padding: 0;"
  );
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

      // Logoyu base64 data URL'ye çevir (html2canvas klonunda anında render edilsin)
      const logoDataUrl = await fetch("/logo-icon.png")
        .then((res) => (res.ok ? res.blob() : null))
        .then(
          (blob) =>
            new Promise<string | null>((resolve) => {
              if (!blob) return resolve(null);
              const reader = new FileReader();
              reader.onloadend = () =>
                resolve(typeof reader.result === "string" ? reader.result : null);
              reader.onerror = () => resolve(null);
              reader.readAsDataURL(blob);
            })
        )
        .catch(() => null);

      // Elementi yüksek çözünürlüklü canvas'a çevir (lab/oklch renklerini onclone ile temizle)
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        onclone: (clonedDoc, clonedElement) => {
          isolateInlineStylesForHtml2Canvas(clonedDoc, clonedElement, logoDataUrl);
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
