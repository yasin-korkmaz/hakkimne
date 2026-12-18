import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteConfig } from "@/config/site";
import JsonLd from "@/components/JsonLd";
import { buildBreadcrumbSchema } from "@/lib/seo/jsonLd";
import { IlanDetayClient } from "@/features/kamu/IlanDetayClient";
import { getIlanSlug, getKamuData } from "@/features/kamu/kamuIlanUtils";

export const dynamicParams = false;

export function generateStaticParams() {
  const { ilanlar } = getKamuData();
  return ilanlar.map((ilan) => ({ slug: getIlanSlug(ilan) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { ilanlar } = getKamuData();
  const ilan = ilanlar.find((i) => getIlanSlug(i) === slug);
  if (!ilan) {
    return { title: "İlan Bulunamadı | HakkımNedir" };
  }

  const title = `${ilan.kurum} — ${ilan.baslik} (${ilan.kontenjan} Kadro) | ${siteConfig.siteName}`;
  const description = `${ilan.kurum} ${ilan.kontenjan} kişilik alım ilanı. ${ilan.ogrenimDuzeyi}, ${ilan.kpssPuanTuru}, son başvuru ${ilan.bitisTarihi}.`;

  return {
    title,
    description,
    alternates: { canonical: `/kamu/ilan/${slug}/` },
    openGraph: {
      title,
      description,
      url: `${siteConfig.siteUrl}/kamu/ilan/${slug}/`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function KamuIlanDetayPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { ilanlar } = getKamuData();
  const ilan = ilanlar.find((i) => getIlanSlug(i) === slug);
  if (!ilan) notFound();

  const benzerIlanlar = ilanlar
    .filter(
      (i) =>
        i.aktif !== false &&
        i.durum !== "kapandi" &&
        getIlanSlug(i) !== slug &&
        (i.kurumTuru === ilan.kurumTuru || i.ogrenimDuzeyi === ilan.ogrenimDuzeyi)
    )
    .slice(0, 4);

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Ana Sayfa", url: "/" },
    { name: "Kamu İlanları", url: "/kamu/" },
    { name: ilan.kurum, url: `/kamu/ilan/${slug}/` },
  ]);

  return (
    <>
      <JsonLd data={breadcrumbSchema} />
      <IlanDetayClient ilan={ilan} benzerIlanlar={benzerIlanlar} />
    </>
  );
}
