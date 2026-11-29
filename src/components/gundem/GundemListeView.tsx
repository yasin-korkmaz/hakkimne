import JsonLd from "@/components/JsonLd";
import { HaberKarti } from "@/components/gundem/HaberKarti";
import { HaberManset } from "@/components/gundem/HaberManset";
import { IlgiliAracCTA } from "@/components/gundem/IlgiliAracCTA";
import { KategoriChips } from "@/components/gundem/KategoriChips";
import type { GundemPost } from "@/lib/gundem";
import { buildBreadcrumbSchema } from "@/lib/seo/jsonLd";

/**
 * GundemListeView.tsx — Gündem Ana Liste Görünümü
 *
 * Algoritma: Yayındaki en yeni 24 haberi manşet ve 2 sütunlu kart gridi
 * olarak sunar; 0 haber durumunda bilgilendirme mesajı gösterir.
 * Dayanak: Optional catch-all (/gundem/[[...slug]]) ile /gundem ana rotasını
 * 200 satır sınırını aşmadan temiz biçimde ayırma ilkesi.
 */

export interface GundemListeViewProps {
  news: GundemPost[];
  aciklama: string;
}

/**
 * GundemListeView — /gundem ana sayfasının gövdesini render eder.
 */
export function GundemListeView({ news, aciklama }: GundemListeViewProps) {
  const [manset, ...digerleri] = news;

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Ana Sayfa", url: "/" },
    { name: "Gündem", url: "/gundem/" },
  ]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-8 sm:px-6">
      <JsonLd data={breadcrumbSchema} />

      <header className="space-y-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1F33] sm:text-3xl">
          Gündem
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
          {aciklama}
        </p>
        <KategoriChips />
      </header>

      {news.length === 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-base font-medium text-slate-700">
            Yakında haberler eklenecek.
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Bu sırada kıdem, ihbar, fazla mesai ve net-brüt ücret hesaplama
            araçlarımızı kullanabilirsiniz.
          </p>
        </section>
      ) : (
        <div className="space-y-8">
          <HaberManset post={manset} />

          {digerleri.length > 0 && (
            <section aria-label="Diğer haberler">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {digerleri.map((post) => (
                  <HaberKarti key={post.slug} post={post} size="standard" />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <IlgiliAracCTA
        tools={["kidem-tazminati-hesaplama", "net-brut-ucret-hesaplama"]}
      />
    </div>
  );
}
