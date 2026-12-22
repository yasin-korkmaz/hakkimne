import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Info } from "lucide-react";
import kodlarRaw from "@/data/nitelik-kodlari.json";
import { siteConfig } from "@/config/site";
import JsonLd from "@/components/JsonLd";
import { buildBreadcrumbSchema } from "@/lib/seo/jsonLd";
import type { NitelikKoduItem } from "@/features/kamu/NitelikSozlukTab";
import {
  formatTurkceTarih,
  getIlanSlug,
  getKamuData,
} from "@/features/kamu/kamuIlanUtils";

const KODLAR = kodlarRaw as NitelikKoduItem[];
const ILANLAR = getKamuData().ilanlar;

function getAktifIlanlar(kod: string) {
  return ILANLAR.filter(
    (ilan) =>
      ilan.aktif !== false &&
      ilan.durum !== "kapandi" &&
      ilan.nitelikKodlari.includes(kod)
  );
}

/**
 * Kelime bölmeden 125–155 karakter aralığına oturan doğal Türkçe meta açıklama üretir.
 */
function buildMetaDescription(item: NitelikKoduItem, ilanSayisi: number): string {
  const shortBaslik =
    item.baslik.length > 52
      ? item.baslik.slice(0, 52).replace(/\s+\S*$/, "").replace(/[.,;:\s]+$/, "")
      : item.baslik;

  const cta =
    ilanSayisi > 0
      ? `${item.duzey} için başvuru şartları, gerekli belgeler ve ${ilanSayisi} güncel kamu ilanını inceleyin.`
      : `${item.duzey} için kimler başvurabilir, hangi belgeler gerekir? Detayları ve ilgili kodları görün.`;

  const candidate = `${item.kod} nitelik kodu: ${shortBaslik}. ${cta}`;
  if (candidate.length >= 125 && candidate.length <= 155) return candidate;

  if (candidate.length < 125) {
    const padded = `${candidate} ÖSYM kadro örnekleri ve muafiyet notları tek sayfada.`;
    if (padded.length <= 155) return padded;
    const t = padded.slice(0, 154);
    const s = t.lastIndexOf(" ");
    return (s > 120 ? t.slice(0, s) : t).replace(/[.,;:\s]+$/, "") + ".";
  }

  const trimmed = candidate.slice(0, 154);
  const lastSpace = trimmed.lastIndexOf(" ");
  return (lastSpace > 120 ? trimmed.slice(0, lastSpace) : trimmed).replace(/[.,;:\s]+$/, "") + ".";
}

export function generateStaticParams() {
  return KODLAR.map((item) => ({ kod: item.kod }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ kod: string }>;
}): Promise<Metadata> {
  const { kod } = await params;
  const item = KODLAR.find((k) => k.kod === kod);
  if (!item) {
    return { title: "Nitelik Kodu Bulunamadı" };
  }

  const ilanSayisi = getAktifIlanlar(item.kod).length;
  const title = `${item.kod} Nitelik Kodu Nedir? (${item.duzey})`;
  const description = buildMetaDescription(item, ilanSayisi);
  const canonicalPath = `/kamu/nitelik-kodu/${item.kod}/`;

  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title: `${title} | ${siteConfig.siteName}`,
      description,
      url: `${siteConfig.siteUrl}${canonicalPath}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${siteConfig.siteName}`,
      description,
    },
  };
}

export default async function NitelikKoduDetayPage({
  params,
}: {
  params: Promise<{ kod: string }>;
}) {
  const { kod } = await params;
  const item = KODLAR.find((k) => k.kod === kod);
  if (!item) notFound();

  const ilgiliIlanlar = getAktifIlanlar(item.kod);
  const grup = item.kod[0];
  const ilgiliKodlar = KODLAR.filter(
    (k) => k.kod !== item.kod && k.kod[0] === grup
  ).slice(0, 6);

  const canonicalPath = `/kamu/nitelik-kodu/${item.kod}/`;
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Ana Sayfa", url: "/" },
    { name: "Kamu İlanları", url: "/kamu/" },
    { name: "Nitelik Kodları", url: "/kamu/" },
    { name: `${item.kod} Nitelik Kodu`, url: canonicalPath },
  ]);

  const faqItems = [
    {
      soru: `${item.kod} nitelik kodu ne demek?`,
      cevap: item.aciklama,
    },
    {
      soru: `Kimler ${item.kod} kodlu kadrolara başvurabilir?`,
      cevap: `${item.duzey} düzeyinde şu bölümler/şartları taşıyan adaylar başvurabilir: ${item.bolumler.join(", ")}.`,
    },
    {
      soru: `${item.kod} kodu ile şu an alım var mı?`,
      cevap:
        ilgiliIlanlar.length > 0
          ? `Evet, şu an ${item.kod} nitelik kodunu içeren ${ilgiliIlanlar.length} aktif kamu alım ilanı bulunmaktadır.`
          : `Şu an aktif listede doğrudan ${item.kod} koduyla eşleşen bir alım bulunmuyor; yeni ilanları /kamu/ sayfasından takip edebilirsiniz.`,
    },
  ];

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((s) => ({
      "@type": "Question",
      name: s.soru,
      acceptedAnswer: {
        "@type": "Answer",
        text: s.cevap,
      },
    })),
  };

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col gap-6">
      <JsonLd data={breadcrumbSchema} />
      <JsonLd data={faqSchema} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <Link href="/" className="hover:text-[#1769E0]">Ana Sayfa</Link>
        <span>/</span>
        <Link href="/kamu/" className="hover:text-[#1769E0]">Kamu İlanları</Link>
        <span>/</span>
        <Link href="/kamu/" className="hover:text-[#1769E0]">Nitelik Kodları</Link>
        <span>/</span>
        <span className="font-semibold text-[#0B1F33]">{item.kod} Nitelik Kodu</span>
      </nav>

      {/* Başlık ve Hızlı Özet Kutusu */}
      <header className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-extrabold px-3 py-1 rounded-lg bg-blue-50 text-[#1769E0]">
            {item.kod}
          </span>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {item.duzey}
          </span>
          {ilgiliIlanlar.length > 0 && (
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
              {ilgiliIlanlar.length} Aktif İlan
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F33] tracking-tight">
          {item.kod} Nitelik Kodu Nedir? ({item.baslik})
        </h1>

        <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-1">
          <p className="text-xs font-bold text-[#123C68]">
            Kısaca {item.kod} Nitelik Kodu Nedir?
          </p>
          <p className="text-sm text-slate-700 leading-relaxed">
            {item.aciklama}{" "}
            {item.muafiyetNotu ? item.muafiyetNotu : ""}
          </p>
        </div>
      </header>

      {/* Başvurabilecek Bölümler ve Örnek Kadrolar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-base font-bold text-[#0B1F33]">Başvurabilecek Bölümler</h2>
          <ul className="space-y-2 text-sm text-slate-700">
            {item.bolumler.map((bolum) => (
              <li key={bolum} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{bolum}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-base font-bold text-[#0B1F33]">Örnek Kadro Unvanları</h2>
          <div className="flex flex-wrap gap-2">
            {item.ornekKadrolar.map((kadro) => (
              <span
                key={kadro}
                className="text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-100 text-[#123C68]"
              >
                {kadro}
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* Muafiyet Bilgisi */}
      {item.muafiyetNotu && (
        <section className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex items-start gap-3">
          <Info className="w-5 h-5 text-[#1769E0] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[#0B1F33]">Muafiyet ve Özel Not</h2>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{item.muafiyetNotu}</p>
          </div>
        </section>
      )}

      {/* Bu Kodu İçeren Güncel İlanlar */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#0B1F33]">
          {item.kod} Kodu ile Başvurulabilecek Güncel İlanlar ({ilgiliIlanlar.length})
        </h2>
        {ilgiliIlanlar.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ilgiliIlanlar.map((ilan) => {
              const slug = getIlanSlug(ilan);
              return (
                <Link
                  key={slug}
                  href={`/kamu/ilan/${slug}/`}
                  className="group bg-white border border-slate-200 hover:border-[#1769E0] rounded-xl p-4 flex flex-col justify-between gap-2 transition-colors"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#1769E0]">{ilan.kurum}</p>
                    <h3 className="text-sm font-bold text-[#0B1F33] group-hover:text-[#1769E0] mt-0.5">
                      {ilan.baslik}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {ilan.sehir} · {ilan.kontenjan} kadro · Son: {formatTurkceTarih(ilan.bitisTarihi)}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769E0] pt-1">
                    İlan detayına git
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-slate-600">
              Şu an bu kodla aktif ilan bulunmuyor. Tüm güncel alımları inceleyebilirsiniz.
            </p>
            <Link
              href="/kamu/"
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#1769E0] hover:bg-[#123C68] text-white text-xs font-bold whitespace-nowrap"
            >
              Tüm Kamu İlanları
            </Link>
          </div>
        )}
      </section>

      {/* Sıkça Sorulan Sorular */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="text-base font-bold text-[#0B1F33]">Sıkça Sorulan Sorular</h2>
        <div className="space-y-3">
          {faqItems.map((s, idx) => (
            <div key={idx} className="border-b border-slate-100 last:border-b-0 pb-3 last:pb-0">
              <h3 className="text-sm font-semibold text-[#0B1F33]">{s.soru}</h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">{s.cevap}</p>
            </div>
          ))}
        </div>
      </section>

      {/* İlgili Nitelik Kodları */}
      {ilgiliKodlar.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-[#0B1F33]">İlgili Nitelik Kodları</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ilgiliKodlar.map((k) => (
              <Link
                key={k.kod}
                href={`/kamu/nitelik-kodu/${k.kod}/`}
                className="group bg-white border border-slate-200 hover:border-[#1769E0] rounded-xl p-3.5 flex flex-col gap-1 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-blue-50 text-[#1769E0]">
                    {k.kod}
                  </span>
                  <span className="text-[11px] text-slate-500">{k.duzey}</span>
                </div>
                <span className="text-xs font-semibold text-[#0B1F33] group-hover:text-[#1769E0] line-clamp-2">
                  {k.baslik}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div>
        <Link
          href="/kamu/"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1769E0] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Kamu İlanları ve Nitelik Kodları Merkezine Dön
        </Link>
      </div>
    </div>
  );
}
