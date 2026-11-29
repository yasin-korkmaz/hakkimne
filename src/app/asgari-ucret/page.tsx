import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import { IlgiliGelismeler } from "@/components/gundem/IlgiliGelismeler";
import { siteConfig } from "@/config/site";
import { getNewsByCategory } from "@/lib/gundem";
import { buildBreadcrumbSchema } from "@/lib/seo/jsonLd";

/**
 * asgari-ucret/page.tsx — Asgari Ücret Bilgi ve Hesaplama Merkezi Sayfası
 *
 * Algoritma: 4857 md. 39 kapsamındaki yasal kesinti ve vergi istisnası çerçevesini,
 * sıkça sorulan soruları ve "asgari-ucret" kategorisindeki güncel haberleri sunar.
 * Dayanak: 4857 sayılı İş Kanunu md. 39, 5510 sayılı Kanun ve 193 sayılı GVK istisnası.
 */

const SAYFA_BASLIGI = "Asgari Ücret, Kesintiler ve Net Maaş Rehberi";
const SAYFA_ACIKLAMASI =
  "Asgari ücretin yasal çerçevesi, SGK ve işsizlik sigortası kesintileri, gelir ve damga vergisi istisnası ile net-brüt maaş hesaplama rehberi.";

const SSS_LISTESI = [
  {
    soru: "Asgari ücret yasal olarak nasıl belirlenir?",
    cevap:
      "4857 sayılı İş Kanunu'nun 39. maddesi uyarınca asgari ücret; işçi, işveren ve hükümet temsilcilerinden oluşan Asgari Ücret Tespit Komisyonu tarafından en geç iki yılda bir (uygulamada yıllık veya ara dönemlerle) belirlenir.",
  },
  {
    soru: "Asgari ücretten hangi yasal kesintiler yapılır?",
    cevap:
      "Brüt asgari ücretten işçi payı olarak %14 oranında SGK primi ve %1 oranında işsizlik sigortası primi kesilir. İşveren payları ise çalışanın net maaşından düşülmez.",
  },
  {
    soru: "Asgari ücrette gelir vergisi ve damga vergisi istisnası nedir?",
    cevap:
      "193 sayılı Gelir Vergisi Kanunu düzenlemesi uyarınca tüm çalışanların ücret gelirlerinin asgari ücrete isabet eden kısmı gelir vergisinden ve damga vergisinden istisnadır.",
  },
  {
    soru: "Asgari ücretle çalışan işçinin kıdem ve ihbar tazminatı nasıl hesaplanır?",
    cevap:
      "Kıdem ve ihbar tazminatında çalışanın giydirilmiş brüt ücreti esas alınır. Brüt asgari ücrete ek olarak düzenli ödenen yol, yemek veya ikramiye gibi yan haklar da tazminat hesabına dahil edilir.",
  },
] as const;

export const metadata: Metadata = {
  title: `${SAYFA_BASLIGI} | ${siteConfig.siteName}`,
  description: SAYFA_ACIKLAMASI,
  alternates: {
    canonical: "/asgari-ucret/",
  },
  openGraph: {
    title: `${SAYFA_BASLIGI} | ${siteConfig.siteName}`,
    description: SAYFA_ACIKLAMASI,
    url: `${siteConfig.siteUrl}/asgari-ucret/`,
    images: [
      {
        url: siteConfig.defaultOgImage,
        width: 1200,
        height: 630,
        alt: SAYFA_BASLIGI,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SAYFA_BASLIGI} | ${siteConfig.siteName}`,
    description: SAYFA_ACIKLAMASI,
  },
};

/**
 * AsgariUcretPage — Asgari ücret merkezi sayfasını, CTA'yı, SSS'yi ve ilgili haberleri render eder.
 */
export default function AsgariUcretPage() {
  const ilgiliHaberler = getNewsByCategory("asgari-ucret");

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Ana Sayfa", url: "/" },
    { name: "Asgari Ücret", url: "/asgari-ucret/" },
  ]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-8 sm:px-6">
      <JsonLd data={breadcrumbSchema} />

      <header className="space-y-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1F33] sm:text-4xl">
          Asgari Ücret ve Net Maaş Rehberi
        </h1>
        <p className="text-base leading-relaxed text-slate-600">
          {SAYFA_ACIKLAMASI}
        </p>
      </header>

      <section className="rounded-xl border border-blue-100 bg-blue-50 p-6">
        <h2 className="text-lg font-bold text-[#0B1F33]">
          Yasal Kesinti Özeti ve Net Maaş Hesabı
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">
          4857 sayılı İş Kanunu madde 39 kapsamında belirlenen asgari ücrette
          brüt tutardan %14 SGK işçi payı ve %1 işsizlik sigortası işçi payı
          düşülür; asgari ücret tutarına kadar gelir vergisi ve damga vergisi
          istisnası uygulanır. Kendi maaşınızın net veya brüt karşılığını vergi
          dilimleriyle hesaplamak için hesaplama aracımızı kullanabilirsiniz.
        </p>
        <div className="mt-4">
          <Link
            href="/net-brut-ucret-hesaplama"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-[#1769E0] px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-blue-700 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:ring-offset-2"
          >
            Net / Brüt Maaş Hesapla →
          </Link>
        </div>
      </section>

      <section aria-label="Sıkça sorulan sorular" className="space-y-4">
        <h2 className="text-xl font-bold text-[#0B1F33]">
          Sıkça Sorulan Sorular
        </h2>
        <div className="space-y-3">
          {SSS_LISTESI.map((item) => (
            <div
              key={item.soru}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <h3 className="text-base font-semibold text-[#0B1F33]">
                {item.soru}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {item.cevap}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* reklam yuva */}
      <div
        id="ad-hub-ici"
        aria-hidden="true"
        style={{ minHeight: "250px" }}
      />

      <IlgiliGelismeler
        news={ilgiliHaberler}
        baslik="Asgari Ücret İle İlgili Gelişmeler"
      />
    </div>
  );
}
