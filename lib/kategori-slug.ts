// lib/kategori-slug.ts
//
// "/kategori/mobler" → "mobler". Null för varje annan adress.
//
// En länkrad visar kategoriernas bilder bara när ALLA länkarna i den går till en
// kategori (components/programmatic.tsx). En rad där köpguider och prissidor är
// blandade med kategorier hade annars fått bild på varannan knapp.
//
// LÖVMODUL utan importer.

export function kategoriSlug(href: string): string | null {
  return /^\/kategori\/([a-z0-9-]+)$/.exec(href)?.[1] ?? null;
}
