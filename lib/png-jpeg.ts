// Produktbilder med PNG-original hämtas som JPEG, men bara de som bevisligen
// är täckande (Leonard 2026-12-06: "bilderna på produkterna laddas upp
// snabbare").
//
// ☠️ WIX GÖR EN PNG TILL FÖRLUSTFRI WEBP. Mätt 2026-12-06 i telefonens storlek
// (1084 px): 438 kB i snitt för tolv slumpade PNG-original, som mest 992 kB,
// mot 52 kB för ett JPEG-original. q_ räknas inte, och ingen parameter ger en
// förlustbehäftad WebP (prövat: lg_0, enc_webp, q_60, q_90 m.fl.). Som JPEG q85
// blir samma bilder 147 kB i snitt, med samma återgivning som resten av
// katalogen: 40,4 dB mot en förlustfri referens, mot 39,6 dB för dagens
// JPEG-original i WebP q72. Sida vid sida i full upplösning syns ingen
// skillnad, inte heller i texten på Fyndplats egna måttkort. 366 produkter har
// en PNG bland sina tre första bilder och 70 har den som huvudbild.
//
// ☠️ GENOMSKINLIGT BLIR SVART. Wix fyller genomskinliga pixlar med svart i
// JPEG, och ingen parameter ändrar det (prövat: bg_ffffff, bgc_, b_, c_ m.fl.
// på fyra genomskinliga PNG). Därför får bara de PNG som står i listan
// lib/png-tackande.ts bli JPEG: färgtyp 0 eller 2 och ingen tRNS, kontrollerat
// i filens huvud av scripts/png-tackande.mjs. En PNG som inte står där, till
// exempel en som laddats upp efter att listan skrevs, hämtas som förut.
//
// Ren modul utan importer, så att node:test kan ladda den. Listan skickas in
// av anroparen (lib/hjalte-loader.ts).

/** JPEG-kvaliteten för ett täckande PNG-original. 85 ger samma återgivning som katalogens övriga bilder. */
export const PNG_JPEG_KVALITET = 85;

let cache: { lista: string; mangd: Set<string> } | null = null;

/**
 * Står Wix-medianyckeln ("b379ce_<32 hex>~mv2.png") i listan över täckande
 * PNG? `lista` är PNG_TACKANDE: de åtta första hextecknen i varje fil-id,
 * efter varandra. Allt som inte är en sådan nyckel ger false.
 */
export function arTackandePng(nyckel: string | null | undefined, lista: string): boolean {
  const hex = nyckel?.match(/_([0-9a-f]{32})~mv2\.png$/i)?.[1];
  if (!hex || !lista) return false;
  if (cache?.lista !== lista) {
    const mangd = new Set<string>();
    for (let i = 0; i + 8 <= lista.length; i += 8) mangd.add(lista.slice(i, i + 8));
    cache = { lista, mangd };
  }
  return cache.mangd.has(hex.slice(0, 8).toLowerCase());
}

/** Samma Wix-adress med JPEG som utdata i stället för WebP. Annat lämnas orört. */
export function somJpeg(adress: string): string {
  return adress.replace(/\/file\.webp$/, "/file.jpg");
}
