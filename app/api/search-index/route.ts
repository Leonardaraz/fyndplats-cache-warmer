import { NextResponse } from "next/server";
import { getProductsFarska } from "../../../lib/products";
import { kategoriRad } from "../../../lib/sok-begrepp";
import { indexrader } from "../../../lib/sok-indexrader";
import { sokkatalog } from "../../../lib/sok-katalog";

// ☠️ DEN ÄLDRE FORMEN (2026-12-27). Sökrutan läser /api/sokfil sedan dess, samma
// innehåll i kolumner. Den här finns kvar för flikar som öppnades före bytet, och
// som reserv när den nya inte går att läsa (lib/sok-index.ts).
//
// Lightweight product index for the search autocomplete: name / slug / image / price.
// Cached and revalidated hourly so the dropdown filters instantly client-side after a
// single fetch (no per-keystroke network round-trips).
export const revalidate = 3600;

// `o: 1` = slutsåld. Sätts BARA på slutsålda (39 av ~455) så payloaden knappt
// växer. Autocomplete använder den till två saker: hålla slutsålt utanför
// "Populära produkter" (tomt sökfält = bläddring) och lägga slutsålda träffar
// sist med en diskret etikett (ifylld sökning = avsikt). Se components/searchbox.
// CDN-CACHE, EXPLICIT. Utan Cache-Control-huvudet svarade rutten
// `public, max-age=0, must-revalidate` och Vercel cachade den ALDRIG: uppmätt i
// produktion 2026-08-28, sex hämtningar i rad gav x-vercel-cache: MISS med
// age=0 varje gång, TTFB 0,29–0,92 s. Samtidigt svarade en vanlig produktsida
// HIT och /api/feed/image-sitemap.xml — som sätter huvudet själv — låg på
// age=7433. Skillnaden var alltså inte ISR, utan att den här rutten saknade
// huvudet. `revalidate = 3600` ensam räcker inte för en route handler.
//
// Det spelar roll för känslan i sökrutan: indexet hämtas när fältet får fokus,
// så den där sekunden är precis vad besökaren väntar på innan förslagen syns.
//
// ☠️ max-age SKA VARA LIKA LÅNG SOM s-maxage (2026-11-21). Här stod 300 s för
// webbläsaren och 3 600 s för CDN:t, med tanken att fem minuter räcker under
// ett besök. Men CDN:t skickar med svarets ålder (`age`), och webbläsaren
// räknar från den: mätt på www samma dag kom indexet med `age: 2356` och
// `max-age=300`, alltså redan för gammalt när det kom fram. Det har ingen ETag,
// så nästa sidladdning hämtade om alla 561 kB. Bara de första fem minuterna
// av varje timme gick svaret att återanvända. Med samma tid på båda håller
// webbläsarens kopia precis så länge som CDN:ts: tills den är en timme gammal.
// Varan som tar slut syns lika fort som förut, för CDN:t bar redan timmen.
const CACHE = "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400";

export async function GET() {
  // Högst en timme gammal katalog: indexet byggs om i bakgrunden, och utan
  // förnyelsen fick sökrutan aldrig se en vara som publicerats efter att
  // instansen startade (lib/katalog-alder.ts).
  //
  // ORDNINGEN ÄR EN DEL AV SVARET: lika bra träffar står i indexets ordning, i
  // sökrutan och på söksidans kalla väg. Populärast först och sedan nyast,
  // samma som söksidan rankar i (lib/sok-katalog.ts, lib/sok-ordning.ts).
  const products = await sokkatalog(await getProductsFarska());
  const { rader, kat, forrad } = await indexrader(products);
  // DEN TOMMA RUTANS SÖKEXEMPEL FÖLJER MED I SAMMA RAD (2026-11-20). Rutan
  // visar "Sök till exempel" över de populära varorna, och orden kommer ur
  // katalogens ordförråd. Webbläsaren byggde det innan sökläget kunde öppnas:
  // 130–160 ms på en strypt telefon, mätt i den största uppgiften vid
  // öppningen. Här räknas de en gång i timmen i stället, med samma funktion
  // på samma namn, så orden är desamma. Utan dem räknar rutan själv som förut.
  const index: object[] = [...rader];
  if (kat.length > 0) index.push(kategoriRad(kat, forrad.exempel));
  return NextResponse.json(index, { headers: { "Cache-Control": CACHE } });
}
