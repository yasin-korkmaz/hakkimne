import type { LucideIcon } from "lucide-react";
import {
  Scale,
  FileText,
  Calendar,
  Clock,
  Hourglass,
  Wallet,
  Percent,
  Award,
  Building2,
} from "lucide-react";

/**
 * araclar.ts — Hesaplama Araçları Merkezi Kataloğu
 *
 * Algoritma: Ana sayfa araç gridi, Header açılır menüsü ve Gündem CTA
 * bileşenlerinin aynı kaynak veriden beslenmesini sağlar; veri tekrarını önler.
 * Dayanak: 1475 md. 14 ve 4857 md. 17/41/53/59 kapsamındaki aktif hesaplayıcılar.
 */

export type AracSlug =
  | "kidem-tazminati-hesaplama"
  | "ihbar-tazminati-hesaplama"
  | "ihbar-suresi-hesaplama"
  | "yillik-izin-ucreti-hesaplama"
  | "fazla-mesai-hesaplama"
  | "net-brut-ucret-hesaplama";

export interface AracTanimi {
  slug: AracSlug | "kamu" | "emeklilik";
  title: string;
  desc: string;
  href: string;
  icon: LucideIcon;
  isComingSoon: boolean;
}

export const AKTIF_ARAC_SLUGS: readonly AracSlug[] = [
  "kidem-tazminati-hesaplama",
  "ihbar-tazminati-hesaplama",
  "ihbar-suresi-hesaplama",
  "yillik-izin-ucreti-hesaplama",
  "fazla-mesai-hesaplama",
  "net-brut-ucret-hesaplama",
] as const;

export const ARACLAR: readonly AracTanimi[] = [
  {
    slug: "kidem-tazminati-hesaplama",
    title: "Kıdem Tazminatı",
    desc: "1475 md. 14 tavan ve giydirilmiş ücret hesabı",
    href: "/kidem-tazminati-hesaplama",
    icon: Scale,
    isComingSoon: false,
  },
  {
    slug: "ihbar-tazminati-hesaplama",
    title: "İhbar Tazminatı",
    desc: "4857 md. 17 kademeli bildirim önelleri",
    href: "/ihbar-tazminati-hesaplama",
    icon: FileText,
    isComingSoon: false,
  },
  {
    slug: "yillik-izin-ucreti-hesaplama",
    title: "Yıllık İzin",
    desc: "md. 53/59 hak ediş gün ve brüt/net ücreti",
    href: "/yillik-izin-ucreti-hesaplama",
    icon: Calendar,
    isComingSoon: false,
  },
  {
    slug: "fazla-mesai-hesaplama",
    title: "Fazla Mesai",
    desc: "Haftalık 45 saat aşımı ve %50 zamlı saat ücreti",
    href: "/fazla-mesai-hesaplama",
    icon: Clock,
    isComingSoon: false,
  },
  {
    slug: "ihbar-suresi-hesaplama",
    title: "İhbar Süresi",
    desc: "Kıdeme göre ihbar haftası ve kesin bitiş tarihi",
    href: "/ihbar-suresi-hesaplama",
    icon: Hourglass,
    isComingSoon: false,
  },
  {
    slug: "net-brut-ucret-hesaplama",
    title: "Net / Brüt Maaş",
    desc: "Vergi dilimleri ve kümülatif matrah dönüşümü",
    href: "/net-brut-ucret-hesaplama",
    icon: Wallet,
    isComingSoon: false,
  },
  {
    slug: "kamu",
    title: "Kamu İlanları & KPSS",
    desc: "Güncel kamu alımları ve nitelik kodu rehberi",
    href: "/kamu",
    icon: Building2,
    isComingSoon: false,
  },
  {
    slug: "emeklilik",
    title: "Emeklilik",
    desc: "EYT, prim günü ve yaş haddi hesaplayıcı",
    href: "#",
    icon: Award,
    isComingSoon: true,
  },
] as const;

/**
 * getAktifAraclar — Yayında olan aktif hesaplama araçlarını döndürür.
 */
export function getAktifAraclar(): AracTanimi[] {
  return ARACLAR.filter((arac) => !arac.isComingSoon);
}

/**
 * getAracBySlug — Verilen slug'a karşılık gelen araç tanımını döndürür.
 */
export function getAracBySlug(slug: AracSlug): AracTanimi | undefined {
  return ARACLAR.find((arac) => arac.slug === slug);
}
