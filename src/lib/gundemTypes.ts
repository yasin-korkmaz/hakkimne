import type { AracSlug } from "@/config/araclar";
import type { AuthorId } from "@/config/authors";

/**
 * gundemTypes.ts — Gündem Haber Bölümü Tip Tanımları ve Sabit Kategoriler
 *
 * Algoritma: Haber frontmatter şeması, kaynak tipleri ve sabit kategori listesini
 * tek merkezden sunar; statik build sırasında tutarlılık sağlar.
 * Dayanak: 5187 sayılı Basın Kanunu künye standartları ve editoryal yayın kapısı ilkeleri.
 */

export type GundemKategori =
  | "asgari-ucret"
  | "kidem-ihbar"
  | "yargi"
  | "toplu-sozlesme"
  | "sgk-emeklilik"
  | "mevzuat";

export type GundemKaynakTipi = "resmi" | "mahkeme" | "basin" | "diger";

export interface GundemKaynak {
  name: string;
  url: string;
  type: GundemKaynakTipi;
}

export interface GundemGorsel {
  src: string;
  alt: string;
  width: number;
  height: number;
  credit?: string;
}

export interface GundemVerified {
  figures: boolean;
  sources: boolean;
  checkedAt: string;
}

export interface GundemFrontmatter {
  title: string;
  description: string;
  category: GundemKategori;
  status: "draft" | "published";
  publishedAt?: string;
  updatedAt?: string;
  author: AuthorId | string;
  editor?: AuthorId | string;
  sources: GundemKaynak[];
  whatItMeans: string;
  relatedTools: AracSlug[];
  relatedGuides?: string[];
  relatedNews?: string[];
  aiAssisted: boolean;
  humanReviewed?: boolean;
  reviewedAt?: string;
  verified: GundemVerified;
  image?: GundemGorsel;
  noindex?: boolean;
}

export interface GundemPost {
  slug: string;
  url: string;
  frontmatter: GundemFrontmatter;
  content: string;
  staleNotice: boolean;
}

export interface KategoriTanimi {
  slug: GundemKategori;
  ad: string;
  varsayilanArac: AracSlug | null;
}

export const KATEGORILER: readonly KategoriTanimi[] = [
  {
    slug: "asgari-ucret",
    ad: "Asgari ücret",
    varsayilanArac: "net-brut-ucret-hesaplama",
  },
  {
    slug: "kidem-ihbar",
    ad: "Kıdem ve ihbar",
    varsayilanArac: "kidem-tazminati-hesaplama",
  },
  {
    slug: "yargi",
    ad: "Yargı kararları",
    varsayilanArac: null,
  },
  {
    slug: "toplu-sozlesme",
    ad: "Toplu sözleşme",
    varsayilanArac: "net-brut-ucret-hesaplama",
  },
  {
    slug: "sgk-emeklilik",
    ad: "SGK ve emeklilik",
    varsayilanArac: null,
  },
  {
    slug: "mevzuat",
    ad: "Mevzuat değişiklikleri",
    varsayilanArac: null,
  },
] as const;

export const STALE_KATEGORILER: ReadonlySet<GundemKategori> = new Set([
  "asgari-ucret",
  "kidem-ihbar",
  "mevzuat",
]);

/**
 * getKategoriTanimi — Verilen kategori slug'ına ait sabit tanımı döndürür.
 */
export function getKategoriTanimi(slug: string): KategoriTanimi | undefined {
  return KATEGORILER.find((k) => k.slug === slug);
}
