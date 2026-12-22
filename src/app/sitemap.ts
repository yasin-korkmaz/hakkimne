import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { getCategoriesWithNews, getPublishedNews } from "@/lib/gundem";
import { getAllPosts } from "@/lib/mdx";
import { getIlanSlug, getKamuData } from "@/features/kamu/kamuIlanUtils";
import kodlarRaw from "@/data/nitelik-kodlari.json";

export const dynamic = "force-static";

/**
 * sitemap.ts — Dinamik ve Statik Rota Haritası (XML Sitemap)
 *
 * Algoritma: Sabit uygulama rotaları, rehber MDX yazıları, gündem haberleri,
 * kamu ilan detayları ve KPSS nitelik kodu sayfalarını trailingSlash: true
 * kuralına uygun şekilde birleştirip tekilleştirir.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = siteConfig.siteUrl; // https://hakkimnedir.com.tr
  const seen = new Set<string>();
  const entries: MetadataRoute.Sitemap = [];

  const pushEntry = (entry: MetadataRoute.Sitemap[number]) => {
    if (seen.has(entry.url)) return;
    seen.add(entry.url);
    entries.push(entry);
  };

  // 1. Sabit Ana Sayfa, Araçlar, Yasal ve Rehber Rotaları
  const staticRoutes = [
    "",
    "/kidem-tazminati-hesaplama",
    "/kidem-tazminati",
    "/ihbar-tazminati-hesaplama",
    "/ihbar-suresi-hesaplama",
    "/yillik-izin-ucreti-hesaplama",
    "/fazla-mesai-hesaplama",
    "/net-brut-ucret-hesaplama",
    "/hak-takip-merkezi",
    "/belge-kontrolu",
    "/belge-kontrol",
    "/kariyerim",
    "/kamu",
    "/rehber",
    "/rehber/yillik-izin",
    "/rehber/fazla-mesai",
    "/hakkinda",
    "/iletisim",
    "/kullanim-kosullari",
    "/gizlilik",
    "/kvkk",
    "/cerez-politikasi",
  ];

  for (const path of staticRoutes) {
    pushEntry({
      url: path === "" ? `${baseUrl}/` : `${baseUrl}${path}/`,
      lastModified: new Date(siteConfig.lastContentUpdate),
      changeFrequency:
        path === "" || path.includes("hesaplama") || path.startsWith("/rehber") || path === "/kamu"
          ? "weekly"
          : "monthly",
      priority:
        path === ""
          ? 1.0
          : path.includes("hesaplama") || path === "/rehber" || path === "/kamu"
          ? 0.9
          : 0.6,
    });
  }

  // 2. Dinamik MDX Rehber Yazıları
  for (const post of getAllPosts()) {
    pushEntry({
      url: `${baseUrl}/rehber/${post.slug}/`,
      lastModified: post.frontmatter.date
        ? new Date(post.frontmatter.date)
        : new Date(siteConfig.lastContentUpdate),
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  // 3. Gündem, Asgari Ücret Hub ve Yayındaki Haber/Kategori Rotaları
  const news = getPublishedNews().filter((p) => p.frontmatter.noindex !== true);
  const gundemLastMod =
    news.length > 0
      ? new Date(
          news[0].frontmatter.updatedAt ??
            news[0].frontmatter.publishedAt ??
            siteConfig.lastContentUpdate
        )
      : new Date();

  pushEntry({
    url: `${baseUrl}/gundem/`,
    lastModified: gundemLastMod,
    changeFrequency: "daily",
    priority: 0.8,
  });
  pushEntry({
    url: `${baseUrl}/asgari-ucret/`,
    lastModified: new Date(siteConfig.lastContentUpdate),
    changeFrequency: "weekly",
    priority: 0.9,
  });

  for (const item of news) {
    pushEntry({
      url: `${baseUrl}/gundem/${item.slug}/`,
      lastModified: new Date(
        item.frontmatter.updatedAt ??
          item.frontmatter.publishedAt ??
          siteConfig.lastContentUpdate
      ),
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  for (const kategori of getCategoriesWithNews()) {
    pushEntry({
      url: `${baseUrl}/gundem/kategori/${kategori}/`,
      lastModified: gundemLastMod,
      changeFrequency: "daily",
      priority: 0.7,
    });
  }

  // 4. Kamu İlanları (/kamu/ilan/[slug]/)
  const kamuData = getKamuData();
  for (const ilan of kamuData.ilanlar) {
    const slug = getIlanSlug(ilan);
    pushEntry({
      url: `${baseUrl}/kamu/ilan/${slug}/`,
      lastModified: ilan.ilkGorulmeTarihi
        ? new Date(ilan.ilkGorulmeTarihi)
        : new Date(siteConfig.lastContentUpdate),
      changeFrequency: ilan.aktif === false ? "monthly" : "daily",
      priority: ilan.aktif === false ? 0.4 : 0.8,
    });
  }

  // 5. KPSS Nitelik Kodu Sayfaları (/kamu/nitelik-kodu/[kod]/)
  for (const k of kodlarRaw as { kod: string }[]) {
    pushEntry({
      url: `${baseUrl}/kamu/nitelik-kodu/${k.kod}/`,
      lastModified: new Date(siteConfig.lastContentUpdate),
      changeFrequency: "monthly",
      priority: 0.7,
    });
  }

  return entries;
}
