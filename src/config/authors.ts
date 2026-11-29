/**
 * authors.ts — Editoryal Yazar ve Editör Kataloğu
 *
 * Algoritma: Gündem haberlerinde ve NewsArticle yapısal verisinde yer alacak
 * doğrulanmış editör kimliklerini merkezi bir sabit katalogda tutar.
 * Uydurma yazar, yapay unvan veya sahte kişi eklenmez.
 * Dayanak: 5187 sayılı Basın Kanunu künye ilkeleri ve Google News yayıncı şeffaflığı.
 */

export const authors = {
  "site-sahibi": {
    name: "Yasin Korkmaz",
    title: "Kurucu ve Editör",
    url: "/hakkinda",
  },
} as const;

export type AuthorId = keyof typeof authors;
