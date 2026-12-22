// lib/stora-bilder.ts
//
// GOOGLE FÅR VISA STORA BILDER (2026-12-22).
//
// Utan max-image-preview:large visar Google en bild i standardstorlek intill
// träffen, och Discover visar bara stora bilder från sidor som har taggen.
// Bilden ska vara minst 1 200 px bred.
//
// Värdet säger ingenting om index eller follow. Rotlayoutens robots ärvs av
// 404-sidan, och "index, follow" där sa förut emot det noindex Next lägger på.
//
// https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag
// https://developers.google.com/search/docs/appearance/google-discover
export const STORA_BILDER = { "max-image-preview": "large" } as const;
