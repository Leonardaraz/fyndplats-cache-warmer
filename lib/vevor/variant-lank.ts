// lib/vevor/variant-lank.ts
//
// Länken "Öppna hos VEVOR" till den artikel kunden köpte, inte sidans huvudartikel.
//
// VARFÖR (Leonard 2026-12-07, order 10383). En sammanslagen VEVOR-sida bär en
// artikel per variant (`supplierVariantId`), och uppslaget kunde redan räkna ut
// rätt artikel per orderrad (`artikelForTask`). Men länken var mappningens
// `sourceUrl`, alltså huvudartikelns sida: kunden hade köpt "4 st, H71 x B20
// tum" och knappen öppnade "1 st, H60 x B15 tum". Leonard bad om länken, fick
// fel sida och skrev att allt kändes fel.
//
// VEVOR har en egen adress per artikel (`…-p_<webbid>`), precis som Aosom. Den
// står i läsarens avläsning (`FyndplatsVevorAvlasningar`, fältet `sokvag`), så
// länken byggs av avläsningen med samma `sidadress` som läsaren själv använder.
// Avläsningarna hämtas bara när en rad faktiskt behöver dem (varianten är en
// annan än huvudartikeln), på samma sätt som Aosoms flöde i
// lib/aosom/variant-lank.ts.
//
// ☠️ HELLRE VARNING ÄN FEL SIDA. Finns artikeln inte bland avläsningarna, eller
// går de inte att hämta, står huvudsidans länk kvar med en varning som säger
// vilken artikel som ska väljas där.
//
// ☠️ DEN HÄR FUNKTIONEN TAR BARA VEVOR-RADER. Aosoms `lankaVarianter` laddar
// ner Aosoms flöde så fort en rad bär en huvudartikel som skiljer sig från
// artikeln: gav man den en VEVOR-rad blev det en tung nedladdning och en
// varning om "Aosoms flöde" på en VEVOR-order. Anroparen delar raderna först.

import type { LankbarRad } from "../aosom/variant-lank";
import { sidadress } from "./sida";

/** Vad läsaren vet om en artikels sida: var den ligger och om den är borta. */
export interface Artikelsida {
  sokvag: string;
  borta: boolean;
}

const nyckel = (s: string) => s.trim().toUpperCase();

export async function lankaVevorVarianter<T extends LankbarRad>(
  rader: T[],
  hamtaSidor: (artiklar: string[]) => Promise<Map<string, Artikelsida>>,
): Promise<T[]> {
  const behover = (r: T) =>
    !!r.huvudartikel && !!r.artikelnummer && nyckel(r.artikelnummer) !== nyckel(r.huvudartikel);
  if (!rader.some(behover)) return rader;

  const artiklar = [...new Set(rader.filter(behover).map((r) => r.artikelnummer.trim()))];
  let sidor: Map<string, Artikelsida> | null = null;
  let fel: string | null = null;
  try {
    sidor = await hamtaSidor(artiklar);
  } catch (e) {
    fel = e instanceof Error ? e.message : String(e);
  }
  // Läsarens nycklar är artikelnumret som det lästes; jämför utan hänsyn till
  // versaler så att en annan stavning i mappningen inte tappar länken.
  const perNyckel = new Map<string, Artikelsida>();
  for (const [artikel, sida] of sidor ?? []) perNyckel.set(nyckel(artikel), sida);

  return rader.map((r) => {
    if (!behover(r)) return r;
    const sida = perNyckel.get(nyckel(r.artikelnummer));
    if (sida?.sokvag) {
      const kallUrl = sidadress(sida.sokvag);
      if (!sida.borta) return { ...r, kallUrl };
      const borta = `Artikeln står som borta hos VEVOR, så sidan kan svara 404. Kontrollera innan du beställer.`;
      return { ...r, kallUrl, varning: r.varning ? `${r.varning} ${borta}` : borta };
    }
    const skal = fel ? "VEVOR-avläsningarna gick inte att hämta" : "artikeln finns inte bland VEVOR-avläsningarna just nu";
    const varning =
      `Länken öppnar produktens huvudsida (${skal}). Välj varianten med artikelnummer ${r.artikelnummer} där.`;
    return { ...r, varning: r.varning ? `${r.varning} ${varning}` : varning };
  });
}
