import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, ExternalLink, Info } from "lucide-react";
import kodlarRaw from "@/data/nitelik-kodlari.json";
import ilanlarRaw from "@/data/kamu-ilanlari.json";
import { siteConfig } from "@/config/site";
import JsonLd from "@/components/JsonLd";
import { buildBreadcrumbSchema } from "@/lib/seo/jsonLd";
import type { NitelikKoduItem } from "@/features/kamu/NitelikSozlukTab";
import type { KamuIlani } from "@/features/kamu/KamuIlanlariTab";

const KODLAR = kodlarRaw as NitelikKoduItem[];
const ILANLAR = ilanlarRaw as KamuIlani[];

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
    return { title: "Nitelik Kodu Bulunamadı | HakkımNedir" };
  }

  const title = `${item.kod} Nitelik Kodu Nedir? Hangi Bölümler Başvurabilir? (2026)`;
  const description = `${item.kod} Nitelik Kodu Nedir? Hangi Bölümler Başvurabilir? (2026) — ${item.baslik}. ${item.aciklama}`;

  return {
    title,
    description,
    alternates: { canonical: `/kamu/nitelik-kodu/${item.kod}` },
    openGraph: {
      title,
      description,
      url: `${siteConfig.siteUrl}/kamu/nitelik-kodu/${item.kod}`,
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

  const ilgiliIlanlar = ILANLAR.filter(
    (ilan) => ilan.durum === "aktif" && ilan.nitelikKodlari.includes(item.kod)
  );

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Ana Sayfa", url: "/" },
    { name: "Kamu & KPSS", url: "/kamu" },
    { name: `${item.kod} Nitelik Kodu`, url: `/kamu/nitelik-kodu/${item.kod}` },
  ]);

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: item.sss.map((s) => ({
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
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-500">
        <Link href="/" className="hover:text-[#1769E0]">Ana Sayfa</Link>
        <span>/</span>
        <Link href="/kamu" className="hover:text-[#1769E0]">Kamu &amp; KPSS</Link>
        <span>/</span>
        <span className="font-semibold text-[#0B1F33]">{item.kod} Nitelik Kodu</span>
      </nav>

      {/* Başlık */}
      <header className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-extrabold px-3 py-1 rounded-lg bg-blue-50 text-[#1769E0]">
            {item.kod}
          </span>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {item.duzey}
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F33] tracking-tight">
          {item.kod} Nitelik Kodu Nedir? ({item.baslik})
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{item.aciklama}</p>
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
        <section className="bg-blue-50/70 border border-blue-200 rounded-xl p-5 flex items-start gap-3">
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
            {ilgiliIlanlar.map((ilan) => (
              <article
                key={ilan.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-2"
              >
                <div>
                  <p className="text-xs font-semibold text-[#1769E0]">{ilan.kurum}</p>
                  <h3 className="text-sm font-bold text-[#0B1F33] mt-0.5">{ilan.baslik}</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {ilan.sehir} • {ilan.kontenjan} Kontenjan • Son: {ilan.bitisTarihi}
                  </p>
                </div>
                <a
                  href={ilan.kaynakUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769E0] hover:underline pt-1"
                >
                  Resmî İlan Sayfası
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </article>
            ))}
          </div>
        ) : (
          <p className="text-xs sm:text-sm text-slate-500 bg-white border border-slate-200 rounded-xl p-4">
            Şu anda aktif listede doğrudan {item.kod} koduyla eşleşen ilan bulunmuyor. Tüm ilanları{" "}
            <Link href="/kamu" className="text-[#1769E0] font-semibold hover:underline">
              Kamu İlanları Merkezi
            </Link>{" "}
            üzerinden inceleyebilirsiniz.
          </p>
        )}
      </section>

      {/* Sıkça Sorulan Sorular */}
      {item.sss.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-bold text-[#0B1F33]">Sıkça Sorulan Sorular</h2>
          <div className="space-y-3">
            {item.sss.map((s, idx) => (
              <div key={idx} className="border-b border-slate-100 last:border-b-0 pb-3 last:pb-0">
                <h3 className="text-sm font-semibold text-[#0B1F33]">{s.soru}</h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">{s.cevap}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div>
        <Link
          href="/kamu"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1769E0] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Kamu İlanları ve Nitelik Kodları Merkezine Dön
        </Link>
      </div>
    </div>
  );
}
