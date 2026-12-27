// lib/slut-forslag.ts
//
// Varor av samma sort i lager, direkt under beskedet "Slutsåld" (2026-12-24).
//
// Var fjärde som Google eller ChatGPT skickar till en produktsida hamnar på en
// slutsåld vara. Förut stod där en länk ner till "Liknande produkter", under
// hela beskrivningen. Nu står upp till tre varor i rutan.
//
// ☠️ Bara varor av samma sort (SAMMA_TYP i lib/related-pick.ts). Sektionen
// längre ner fylls med det kategorin har, och i rutan hade det blivit fel:
// lasertag, butikens mest besökta slutsålda varor, fick klätterställningar för
// småbarn. Mätt på 1 500 slutsålda varor: 1 282 får en till tre av samma sort,
// och 218 får ingen ruta alls.

/** Högst så många står i rutan. */
export const I_RUTAN = 3;
/** Så många står i "Liknande produkter" längre ner. */
export const I_SEKTIONEN = 4;

/**
 * Sektionens varor: förslagen utom de som redan står i rutan. Räcker de inte
 * till två, som sektionen kräver för att visas, upprepar den hellre rutans.
 */
export function nedanfor<T extends { slug: string }>(forslag: T[], iRutan: T[]): T[] {
  const visade = new Set(iRutan.map((v) => v.slug));
  const rest = forslag.filter((v) => !visade.has(v.slug));
  return (rest.length >= 2 ? rest : forslag).slice(0, I_SEKTIONEN);
}

// ── Förslagen ska finnas i lager NU ────────────────────────────────────────
//
// ☠️ En slutsåld torktumlare tipsade om en annan slutsåld, under rubriken
// "Liknande varor i lager" (Leonard 2026-12-27). Två orsaker, och båda behövs:
//   · Sidan ligger i cachen i upp till ett dygn. Tog förslaget slut efteråt
//     tömdes bara förslagets egen sida. Nu bär sidan en tagg per förslag
//     (tipsTagg i lib/produkt-cache.ts) och byggs om när ett av dem tar slut.
//   · Katalogen i instansens minne kan vara timmar gammal när sidan byggs.
//     Därför frågas Wix om just förslagen (lib/lager-nu.ts), innan de visas.
// Mätt samma kväll: 9 av 227 slutsålda sidor med en ruta tipsade om en slutsåld.

/** Högst så många frågor till Wix per sida. En räcker nästan alltid. */
const MAX_FRAGOR = 3;

type Urval<T> = { iRutan: T[]; under: T[] };

/**
 * Rutans och sektionens varor, kontrollerade mot lagret just nu. `valj` väljer
 * ur katalogen utan de uteslutna, `slutsalda` svarar vilka som inte går att köpa.
 * En vara som inte hunnit kontrolleras visas inte.
 */
export async function forslagILager<T extends { id: string; slug: string }>(
  valj: (utom: ReadonlySet<string>) => Urval<T>,
  slutsalda: (ids: string[]) => Promise<ReadonlySet<string>>,
): Promise<Urval<T>> {
  const utom = new Set<string>();
  const iLager = new Set<string>();
  let val = valj(utom);
  for (let n = 0; n < MAX_FRAGOR; n++) {
    const nya = [...new Set([...val.iRutan, ...val.under].map((v) => v.id))].filter((id) => !iLager.has(id));
    if (nya.length === 0) return val;
    const slut = await slutsalda(nya);
    for (const id of nya) (slut.has(id) ? utom : iLager).add(id);
    if (!nya.some((id) => utom.has(id))) return val;
    val = valj(utom);
  }
  const kvar = (varor: T[]) => varor.filter((v) => iLager.has(v.id));
  return { iRutan: kvar(val.iRutan), under: kvar(val.under) };
}

/**
 * De av `ids` som inte går att köpa enligt Wix svar (V3 Query Products): slut,
 * dolda eller borta. Kastar när svaret saknar listan, så att ett trasigt svar
 * aldrig blir "allt är slut".
 */
export function slutsaldaUrSvar(ids: readonly string[], svar: unknown): string[] {
  const rader = (svar as { products?: unknown } | null)?.products;
  if (!Array.isArray(rader)) throw new Error("lager: Wix svar saknar varorna");
  const gar = new Set<string>();
  for (const p of rader as { id?: string; visible?: boolean; inventory?: { availabilityStatus?: string } }[]) {
    if (p.id && p.visible !== false && p.inventory?.availabilityStatus !== "OUT_OF_STOCK") gar.add(p.id);
  }
  return ids.filter((id) => !gar.has(id));
}

/** En rad i rutan: bara det den visar, för raderna skickas till webbläsaren. */
export type SlutForslag = { slug: string; namn: string; bild: string; pris: string };
