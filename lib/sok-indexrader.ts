// lib/sok-indexrader.ts
//
// Sökfilens rader, ordförrådet och kategorierna, byggda på ett ställe
// (2026-12-27). Två rutter skickar dem: /api/sokfil i kolumner, som sökrutan
// läser, och /api/search-index i den äldre formen, för flikar som öppnades före
// bytet och som reserv. `products` kommer in i sökningens ordning
// (lib/sok-katalog.ts). Bara på servern: namnnycklarnas datafil är stor.

import { getCollections, type Product } from "./products";
import { listPris } from "./price-range";
import { BARA_I_UNDERKATEGORIN } from "./bara-i-underkategorin";
import { byggOrdforrad, type Ordforrad } from "./search";
import { sokKategorier, varansKategorier, type SokKat } from "./sok-begrepp";
import type { Serverrad } from "./sok-fil";
import { NAMNNYCKLAR } from "./namnnycklar-data";

export async function indexrader(products: readonly Product[]): Promise<{ rader: Serverrad[]; kat: SokKat[]; forrad: Ordforrad }> {
  // KATEGORIERNA FÖLJER MED (2026-11-20). "barnmöbler" gav två varor, för ordet
  // står inte i namnen: sökningen läser nu också vilka kategorier varan ligger
  // i (lib/search.ts, "Kategorierna som begrepp"). Varje rad bär sina
  // kategorier som platser i tabellen (`k`), och tabellen står som indexets
  // SISTA rad. I samma svar, så att platserna aldrig pekar i en annan version
  // av tabellen, och som en rad utan namn och slug, så att en äldre sida som
  // hämtar indexet går förbi den (lib/sok-index.ts tar bort den).
  //
  // Faller kategoriläsningen skickas indexet utan dem, och sökningen söker i
  // namnen som förut.
  const kategorier = sokKategorier(await getCollections().catch(() => []));
  const rader = products.map((p): Serverrad => ({
    n: p.name,
    s: p.slug,
    i: p.img,
    // Samma prisformat som resten av butiken. Rutten skickade förr Wix rå-sträng
    // ("1 759,00kr"), så sökförslagen var den enda ytan kvar med det gamla
    // formatet — synligt i dropdownen medan produktkort, produktsida,
    // listsidor och startsidan alla säger "1 759 kr" via formatPrice.
    //
    // "FRÅN" MÅSTE MED. Ett första försök skrev bara formatPrice(priceNum) och
    // tappade spann-prefixet. Uppmätt över 186 produkter från tolv kategorier:
    // 28 av dem (15 %) har prisspann, och för dem sa kortet "Från 1 179 kr"
    // medan sökförslaget sa "1 179 kr" — samma siffra (priceNum och
    // priceFromNum var lika i 28 fall av 28), men utan att antyda att det finns
    // dyrare varianter. Halvvägs efterliknat är sämre än inte alls.
    //
    // Samma tre fall som components/productcard, i samma ordning (listPris i
    // lib/price-range.ts, som kontaktformulärets produktkort också använder).
    p: listPris(p),
    ...(p.inStock ? {} : { o: 1 as const }),
    ...kategorierFor(p, kategorier),
    // JÄMFÖRELSESAJTENS NAMN PÅ VARAN, SOM NYCKLAR (2026-11-25). Kunden som
    // söker på det namn PriceRunner eller Prisjakt visar ska få varan först
    // (lib/search.ts, namnnyckel). Raden bär bara enkelriktade summor, aldrig
    // namnet, och bara de varor som har ett sådant namn får fältet.
    ...(NAMNNYCKLAR[p.slug] ? { x: NAMNNYCKLAR[p.slug] } : {}),
  }));
  // ORDFÖRRÅDET (sökförslagen och den tomma rutans exempel, 2026-11-20) räknas
  // här en gång i timmen i stället för i varje webbläsare.
  return { rader, kat: kategorier.kat, forrad: byggOrdforrad(products.map((p) => p.name)) };
}

/** Radens `k`, eller ingenting när varan inte ligger i någon känd kategori. */
function kategorierFor(p: { id: string; collectionIds: string[] }, kategorier: ReturnType<typeof sokKategorier>): { k?: number[] } {
  const k = varansKategorier(p, kategorier, BARA_I_UNDERKATEGORIN);
  return k ? { k } : {};
}
