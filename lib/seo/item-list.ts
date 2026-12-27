// lib/seo/item-list.ts
//
// ItemList-schemat för listsidorna: köpguiderna, /under-…-kr/<kategori> och
// /for-dig-som/<intresse> (lib/seo/programmatic.ts). LÖVMODUL, testad i
// lib/seo/item-list.test.ts.
//
// Varje rad är en ListItem med bara plats, länk och namn, samma form som
// kategorisidan (app/kategori/[slug]). Förut var varje rad ett Product-objekt
// med namn, bild och pris. Search Console räknade då varje rad som en egen
// vara som saknade beskrivning, frakt, returvillkor och märke (185 objekt
// 2026-10-22), och Google rekommenderar varudata på produktsidor, inte på sidor
// som listar produkter. Produktsidan har hela varudatan.

export type ListadProdukt = { name: string; slug: string };

export function listsidansItemList(site: string, name: string, url: string, produkter: ListadProdukt[]): object {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url,
    numberOfItems: produkter.length,
    itemListElement: produkter.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${site}/produkt/${p.slug}`,
      name: p.name,
    })),
  };
}

// ── Googles bildrad på prov ─────────────────────────────────────────────────
//
// Google visar i EES en rad med bild, namn och pris under en sökträff när
// listsidan märker upp varje rad som en vara ("Structured data carousels
// (beta)", läst 2026-12-27). För varusökningar i Sverige hänvisar samma sida
// till programmet för prisjämförelsetjänster, så det är osäkert om en butik får
// den. Därför ett prov på de tjugo kategorisidor som låg närmast första sidan
// (Search Console, 28 dagar till 2026-12-24), inte på alla: varje rad blir ett
// eget objekt i Search Console, och 2026-10-22 togs 185 sådana bort för att
// rapporten fylldes av varningar.
//
// Så avslutas provet: töm listan. Då får sidorna tillbaka den vanliga listan.

/** Kategorisidorna som provar bildraden. */
export const BILDRAD_PA_PROV: ReadonlySet<string> = new Set([
  "motorcyklar-for-barn",
  "garderober-kladstall",
  "sittpuffar-fotpallar",
  "terrarier",
  "hundkojor",
  "matbord-stolar",
  "gnistskydd",
  "skrivbord",
  "oronlappsfatoljer",
  "blomstall-vaxthyllor",
  "gunghastar-gungdjur",
  "soptunnor",
  "hamsterburar-gnagarburar",
  "kattlador",
  "tv-bankar",
  "barbord",
  "hantlar-hantelset",
  "baddfatoljer",
  "hundvagnar",
  "massagestolar",
]);

/** Korten som syns innan kunden trycker på "Visa fler" (PAGE_SIZE i
 *  components/shopbrowser.tsx). Google vill bara ha dem sidan visar från början. */
const SYNLIGA_KORT = 24;

export type BildradProdukt = ListadProdukt & {
  img?: string;
  currency: string;
  priceNum: number;
  priceFromNum?: number;
  hasRange?: boolean;
  variantTable?: { priceNum: number }[];
};

/** Samma pris som kortet visar: ett pris, eller lägsta och högsta när kortet säger "Från". */
function erbjudande(p: BildradProdukt): object {
  const priser = (p.variantTable ?? []).map((v) => v.priceNum).filter((n) => n > 0);
  const lagst = p.priceFromNum ?? 0;
  const hogst = Math.max(...priser, p.priceNum);
  if (p.hasRange && lagst > 0 && hogst > lagst) {
    return { "@type": "AggregateOffer", lowPrice: lagst, highPrice: hogst, priceCurrency: p.currency };
  }
  return { "@type": "Offer", price: p.priceNum, priceCurrency: p.currency };
}

/** ItemList med en vara per rad, eller null när sidan har färre än de tre Google kräver. */
export function bildradItemList(site: string, name: string, url: string, produkter: BildradProdukt[]): object | null {
  const rader = produkter.slice(0, SYNLIGA_KORT).filter((p) => p.img && p.priceNum > 0);
  if (rader.length < 3) return null;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url,
    numberOfItems: rader.length,
    itemListElement: rader.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Product",
        name: p.name,
        url: `${site}/produkt/${p.slug}`,
        image: p.img,
        offers: erbjudande(p),
      },
    })),
  };
}
