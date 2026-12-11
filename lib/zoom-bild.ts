// lib/zoom-bild.ts
//
// Produktsidans huvudbild och förstoringens skarpa bild: adresserna, och hur
// mycket zoomen får förstora. Rena funktioner utan importer, så att node:test
// kan läsa dem: testköraren löser inte en import utan filändelse (se
// lib/wix-media-key.ts). Därför byggs crop-adressen här och inte med
// cropFillUrl (lib/wix-crop.ts); provet jämför dem tecken för tecken.
//
// ☠️ VARFÖR (Leonard 2026-12-10, mätt på www samma dag med arkivskåpet och två
// Aosom-fåtöljer):
//
// - Förstoringens skarpa lager var fill/w_1600,h_1600,al_c,q_72. Wix "fill"
//   FÖRSTORAR och beskär: arkivskåpets original är 1200 × 1500, och filen blev
//   1600 × 1600 av en kvadrat ur mitten, med topp och botten bortskurna.
//   Aosom-originalen är 2000 × 2000, och zoomen använde bara 1600 px av dem.
// - Klickzoomen var alltid 2,5 gånger. På en dator med 900 px hög skärm är
//   scenen 738 css px, och zoomad 1 845 css px: 1,15 skärmpixlar per bildpixel
//   i 1x, 1,54 i 1,5x och 2,31 i 2x, av en fil som redan var uppförstorad.
// - Den skarpa filen tonades in först när den laddats. Bläddrade man och
//   zoomade direkt syntes huvudbildens fil (542 eller 1084 px) förstorad 2,5
//   gånger i 0,3–0,8 s.
//
// Wix "fit" förstorar aldrig och beskär aldrig: fit/w_3000,h_3000 ger
// originalet i dess egen storlek (1200 × 1500, 2000 × 2000), mätt samma dag.
// För en kvadratisk bild ger fit och fill samma fil (samma byte).

/** En rektangel i originalets pixlar (samma form som CropRekt i lib/wix-crop.ts). */
export type Rekt = { x: number; y: number; w: number; h: number };

/**
 * Huvudbildens kvalitet (galleriet och förstoringens baslager). 72 gjorde
 * mörka produkter med jämna ytor grumliga. 80 väger 20–40 % mer (mätt på
 * tre produkter i 542–1200 px, 2026-12-10).
 */
export const HJALTE_KVALITET = 80;
/** Förstoringens skarpa bild. */
export const ZOOM_KVALITET = 90;
/** Största sida som förstoringen hämtar. Produktfotona är 1200–2000 px. */
export const ZOOM_MAX_PX = 3000;
/** Klickzoomen förstorar som mest så här många gånger. */
export const ZOOM_TAK = 2.5;
/**
 * Under så här mycket förstoring är zoomen meningslös: bilden visas redan med
 * ungefär en bildpixel per skärmpixel. Då stängs den av.
 */
export const ZOOM_MINST = 1.15;

const WIX = "https://static.wixstatic.com/media/";

/** Klipp `r` ur originalet och skala till `bredd × hojd` (som cropFillUrl). */
const cropFill = (nyckel: string, r: Rekt, bredd: number, hojd: number, kvalitet: number): string =>
  `${WIX}${nyckel}/v1/crop/x_${r.x},y_${r.y},w_${r.w},h_${r.h}/fill/w_${bredd},h_${hojd},al_c,q_${kvalitet}/file.webp`;

/**
 * Hela bilden i en ruta på `bredd` × `bredd` px: fit, aldrig beskuren och
 * aldrig förstorad. En avlång bild blir smalare eller lägre än rutan och visas
 * med object-fit:contain på vit platta.
 *
 * `crop` är butikens egna kort med vitt band (lib/wix-image.ts, VITT_BAND):
 * rektangeln klipps ut som förut, eftersom bandet är ett renderingsfel. Den
 * skalas aldrig upp över rektangelns egen bredd (fill förstorar annars).
 */
export function helBildUrl(nyckel: string, bredd: number, kvalitet = HJALTE_KVALITET, crop?: Rekt | null): string {
  if (crop) {
    const b = Math.min(bredd, crop.w);
    return cropFill(nyckel, crop, b, Math.round((b * crop.h) / crop.w), kvalitet);
  }
  return `${WIX}${nyckel}/v1/fit/w_${bredd},h_${bredd},q_${kvalitet}/file.webp`;
}

/**
 * Förstoringens skarpa bild: originalets egen storlek (högst ZOOM_MAX_PX), hela
 * bilden, q_90. Ingen skärpning: filen förminskas inte, och Wix oskarpa mask på
 * originalets egna pixlar hade bara gjort brus synligt.
 */
export function zoomBildUrl(nyckel: string, crop?: Rekt | null): string {
  if (crop) return cropFill(nyckel, crop, crop.w, crop.h, ZOOM_KVALITET);
  return `${WIX}${nyckel}/v1/fit/w_${ZOOM_MAX_PX},h_${ZOOM_MAX_PX},q_${ZOOM_KVALITET}/file.webp`;
}

/**
 * Hur många gånger zoomen får förstora: som mest en bildpixel per skärmpixel,
 * och aldrig mer än ZOOM_TAK.
 *
 * `bildB` × `bildH` är den skarpa filens pixlar. `scenB` × `scenH` är
 * förstoringens ruta i css px. Bilden visas med object-fit:contain, alltså så
 * stor som får plats med sin egen form. `dpr` är window.devicePixelRatio, som
 * också följer Chromes zoom (75 % på en vanlig skärm ger 0,75).
 *
 * Returnerar 1 när måtten saknas.
 */
export function zoomSkala(bildB: number, bildH: number, scenB: number, scenH: number, dpr: number, tak = ZOOM_TAK): number {
  if (!(bildB > 0 && bildH > 0 && scenB > 0 && scenH > 0)) return 1;
  const visadB = Math.min(scenB, scenH * (bildB / bildH));
  const skala = bildB / (visadB * (dpr > 0 ? dpr : 1));
  return Math.min(tak, Math.max(1, skala));
}

/** Räcker bilden till en zoom som syns? */
export function kanZooma(skala: number): boolean {
  return skala >= ZOOM_MINST;
}
