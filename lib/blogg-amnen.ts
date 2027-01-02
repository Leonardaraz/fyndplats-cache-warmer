// lib/blogg-amnen.ts
//
// Bloggens ämnen, lästid och "Läs vidare" (Leonard 2026-12-26: "uppdatera
// bloggsidan, på bilden den ser förjävlig ut").
//
// ÄMNET STÅR HÄR, INTE I INLÄGGET. Frontmatterns `category` hade sexton olika
// värden på 47 inlägg, tolv av dem med ett enda inlägg och hälften med
// "Köpguider". En knapp per värde hade blivit sexton knappar där de flesta
// visar ett kort. Ett inlägg har ETT ämne, och testet fäller om ett nytt
// inlägg saknar det.
//
// ☠️ Ämnet i adressen är ett ankare (/blogg#husdjur), inte ?amne=husdjur. En
// parameter hade gett Google nio extra adresser med samma innehåll.
//
// LÖVMODUL: inga importer, så att `node --test` kan ladda den.

export type Amne = { id: string; namn: string };

/** Knapparnas ordning på /blogg. */
export const AMNEN: readonly Amne[] = [
  { id: "hem", namn: "Hemmet" },
  { id: "tradgard", namn: "Trädgård och uteplats" },
  { id: "barn", namn: "Barn" },
  { id: "husdjur", namn: "Husdjur" },
  { id: "garage", namn: "Garage och verktyg" },
  { id: "fritid", namn: "Fritid" },
  { id: "halsa", namn: "Träning och hälsa" },
  { id: "hogtid", namn: "Jul och högtid" },
  { id: "handla", namn: "Handla smart" },
];

/** Inläggets ämne. Ett nytt inlägg i content/blog får sin rad här. */
export const AMNE_FOR: Readonly<Record<string, string>> = {
  "elkamin-kopguide-2026": "hem",
  "uppresningsfatolj-kopguide-2026": "hem",
  "baddfatolj-kopguide-2026": "hem",
  "hemmakontor-tips": "hem",
  "mysig-hostinredning": "hem",
  "smarta-forvaringslosningar-sma-lagenheter": "hem",
  "barbar-projektor-kopguide-2026": "hem",
  "kokso-kopguide-2027": "hem",
  "terrassvarmare-kopguide-2026": "tradgard",
  "paviljong-kopguide-2026": "tradgard",
  "gor-uteplatsen-sommarklar-2026": "tradgard",
  "nytt-for-utelivet-2026": "tradgard",
  "vaxthus-kopguide-2027": "tradgard",
  "leksakskok-kopguide-2026": "barn",
  "elbil-akbil-barn-kopguide": "barn",
  "mobilforbudet-ar-den-latta-delen": "barn",
  "stjarnprojektor-kopguide-2026": "barn",
  "leksaker-till-barn-guide": "barn",
  "presenter-till-hundalskaren": "husdjur",
  "klostrad-kopguide-2026": "husdjur",
  "aktivera-hunden-inomhus": "husdjur",
  "husdjursguide-hund-och-katt": "husdjur",
  "dieselvarmare-kopguide-2026": "garage",
  "vinterforvaring-husvagn-husbil-checklista": "garage",
  "nytt-for-garaget-2026": "garage",
  "nytt-i-verkstaden-2026": "garage",
  "verktyg-for-nyborjare": "garage",
  "hobbyer-for-vuxna-utomhus": "fritid",
  "hobby-for-vuxna": "fritid",
  "uppblasbart-talt-kopguide-2026": "fritid",
  "cykeltillbehor-sommar-2026": "fritid",
  "packlista-helgresa": "fritid",
  "bladlos-nackflakt-kopguide-2026": "fritid",
  "skonhetsrutin-torr-hud": "halsa",
  "trana-hemma-utan-utrustning": "halsa",
  "massagepistol-kopguide-2026": "halsa",
  "onskelista-till-jul-2026": "hogtid",
  "julklappstips-2026": "hogtid",
  "juldekoration-utomhus-kopguide-2026": "hogtid",
  "julpynt-inomhus-kopguide-2026": "hogtid",
  "konstgjord-julgran-kopguide-2026": "hogtid",
  "halloweendekoration-kopguide-2026": "hogtid",
  "fyndkalendern-2027": "handla",
  "medlemskap-sa-funkar-det": "handla",
  "sa-hjalper-vi-dig": "handla",
  "fyndauktionen-sa-funkar-det": "handla",
  "nya-tullreglerna-2026-eu-lager": "handla",
  "fynda-smart-online": "handla",
  "valkommen-till-fyndplats": "handla",
};

/** Reserven för ett inlägg som skrivits i Wix och inte står i tabellen. */
const RESERV = "handla";

export function amneFor(slug: string): Amne {
  const id = AMNE_FOR[slug] || RESERV;
  return AMNEN.find((a) => a.id === id) || AMNEN[AMNEN.length - 1];
}

export type AmneMedAntal = Amne & { antal: number };

/** Ämnena som har inlägg, i knapparnas ordning. */
export function amnenMedAntal(poster: readonly { slug: string }[]): AmneMedAntal[] {
  const antal = new Map<string, number>();
  for (const p of poster) {
    const id = amneFor(p.slug).id;
    antal.set(id, (antal.get(id) || 0) + 1);
  }
  return AMNEN.filter((a) => antal.has(a.id)).map((a) => ({ ...a, antal: antal.get(a.id)! }));
}

/** Ämnet i adressens ankare ("#husdjur"), eller tom text när det inte är ett av knapparnas. */
export function hittaAmne(ankare: string, finns: readonly { id: string }[]): string {
  const id = (ankare || "").replace(/^#/, "");
  return finns.some((a) => a.id === id) ? id : "";
}

/**
 * Rubriker och ingresser för ögat: ett tankstreck börjar aldrig en rad, och
 * "26 november" bryts inte mellan siffran och månaden.
 */
export function bind(text: string): string {
  return (text || "")
    .replace(/ ([–—]) /g, "\u00a0$1 ")
    .replace(/(\d) (januari?|februari?|mars|marts|april|maj|juni|juli|augusti?|september|oktober|november|december|kr|cm|kg|W|V)\b/g, "$1\u00a0$2");
}

/** Över så många minuter säger siffran mest "orka": de guiderna bläddrar man i. */
const LANGSTA_LASTID = 20;

/** Lästiden i hela minuter vid 200 ord i minuten, eller null när den inte ska skrivas ut. */
export function lasMinuter(text: string): number | null {
  const ord = (text || "").trim().split(/\s+/).filter(Boolean).length;
  if (!ord) return null;
  const min = Math.max(1, Math.ceil(ord / 200));
  return min > LANGSTA_LASTID ? null : min;
}

const ren = (s: string) =>
  (s || "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * Säger ingressen samma sak som textens första stycke? Välkomstinlägget hade
 * samma mening i sidans topp och direkt under bilden (Leonards skärmbild).
 */
export function upprepar(ingress: string, html: string): boolean {
  const forsta = ren((html || "").match(/<p>([\s\S]*?)<\/p>/)?.[1] || "");
  const i = ren(ingress);
  if (!i || !forsta) return false;
  const n = Math.min(i.length, forsta.length, 40);
  return i.slice(0, n) === forsta.slice(0, n);
}

/** De andra i listan, med början efter inlägget och runt hörnet. */
function efter<T extends { slug: string }>(lista: readonly T[], slug: string): T[] {
  const i = lista.findIndex((p) => p.slug === slug);
  return [...lista.slice(i + 1), ...lista.slice(0, Math.max(0, i))];
}

/**
 * "Läs vidare" under ett inlägg: två ur samma ämne, sedan de två nästa i
 * bloggens ordning. Båda tas ur en RING, så att varje inlägg får minst två
 * länkar in. Med de fyra nyaste i stället hade de flesta inläggen bara haft
 * länken från /blogg (Semrush 2026-11-11, lib/seo/grannlankar.ts).
 */
export function lasVidare<T extends { slug: string }>(poster: readonly T[], slug: string, antal = 4, amne: (slug: string) => string = (s) => amneFor(s).id): T[] {
  const id = amne(slug);
  const sammaAmne = efter(poster.filter((p) => amne(p.slug) === id), slug).slice(0, 2);
  const resten = efter(poster, slug).filter((p) => !sammaAmne.includes(p));
  return [...sammaAmne, ...resten].slice(0, antal);
}

/** Bredderna på de mindre versionerna av ett omslag i /public (tools/bloggbild/sma.py). */
export const LOKALA_BREDDER = [800, 1200] as const;

/**
 * Ett omslag i /public med sina mindre versioner. Bildladdaren kan inte skala
 * filerna där (lib/image-loader.ts), så utan dem hade telefonen hämtat 1 800
 * punkter för varje kort. Bilder hos Wix skalas av Wix och går inte hit.
 */
export function lokalaBredder(cover: string): { src: string; srcSet: string } {
  const namn = cover.replace(/^\/(.*)\.[a-z]+$/i, "$1");
  const sma = LOKALA_BREDDER.map((b) => `/blogg-sma/${namn}-${b}.webp ${b}w`);
  return { src: `/blogg-sma/${namn}-1200.webp`, srcSet: [...sma, `${cover} 1800w`].join(", ") };
}

/**
 * Omslaget hos Wix som det visas på sidan: WebP i kvalitet 75 i stället för
 * JPEG i kvalitet 85, samma som produktbilderna i inlägget. Utsnittet och
 * storleken rörs inte. Växthusguidens omslag gick från 159 till 89 kB på en
 * telefon (mätt 2026-12-27). Delningsbilden (og:image) och artikelns bild i
 * märkningen läser `cover` som den står, för där behövs JPEG.
 */
export function wixOmslag(cover: string): string {
  if (!cover.includes("static.wixstatic.com") || !cover.includes("/v1/")) return cover;
  return cover.replace(/,q_\d+(?=[,/])/, ",q_75").replace(/\.(jpe?g|png)$/i, ".webp");
}
