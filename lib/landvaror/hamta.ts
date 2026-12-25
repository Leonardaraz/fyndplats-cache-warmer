// De svenska produkterna i grupp, med sina varianter.
//
// En produkt i taget är ett anrop per vara, tusentals den natt landet får sina rader. Wix
// bromsar på antalet anrop, och då bromsas den svenska butiken med. Produktfrågan tar hundra
// åt gången men utelämnar varianterna, som har en egen fråga. Svaret är i övrigt likadant
// som för en ensam produkt (jämfört på 58 varor, 194 varianter, 2026-12-25).
//
// ☠️ EN VARA SOM SAKNAS I SVARET ÄR INTE BORTA. Den läses för sig, och bara Wix eget 404
// räknas. Annars hade ett halvt svar stängt varor som finns.
//
// Ren modul: anropen kommer utifrån.

import type { Svenskvara } from "./bilder";

type Wixvariant = NonNullable<NonNullable<Svenskvara["variantsInfo"]>["variants"]>[number];
type Listvariant = Omit<Wixvariant, "choices"> & { optionChoices?: Wixvariant["choices"]; productData?: { productId?: string } };

export interface Hamtdeps {
  /** En fråga till Wix produktkatalog. Kastar när svaret inte är 200. */
  post: (vag: "query" | "query-variants", body: unknown) => Promise<unknown>;
  /** En vara för sig: ett id eller "slug/<adress>". Null bara när Wix svarar 404. */
  en: (vag: string) => Promise<Svenskvara | null>;
}

/** Fälten byggaren behöver utöver det Wix alltid skickar med. */
export const PRODUKTFALT = ["PLAIN_DESCRIPTION", "MEDIA_ITEMS_INFO", "VARIANT_OPTION_CHOICE_NAMES"];
const MAX = 100;
const SLUG = "slug/";
/** Så många sidor med varianter en grupp kan ha: hundra varor med hundra varianter var. */
const MAX_SIDOR = 10;

const grupper = <T>(l: readonly T[]): T[][] => Array.from({ length: Math.ceil(l.length / MAX) }, (_, i) => l.slice(i * MAX, (i + 1) * MAX));

async function varianterFor(ids: string[], deps: Hamtdeps): Promise<Map<string, Listvariant[]>> {
  const ut = new Map<string, Listvariant[]>();
  let cursor: string | undefined;
  for (let sida = 0; sida < MAX_SIDOR; sida++) {
    const query = cursor ? { cursorPaging: { limit: 1000, cursor } } : { filter: { "productData.productId": { $in: ids } }, cursorPaging: { limit: 1000 } };
    const svar = (await deps.post("query-variants", { query, fields: [] })) as { variants?: Listvariant[]; pagingMetadata?: { hasNext?: boolean; cursors?: { next?: string } } };
    for (const v of svar.variants ?? []) {
      const id = v.productData?.productId;
      if (id) ut.set(id, [...(ut.get(id) ?? []), v]);
    }
    cursor = svar.pagingMetadata?.hasNext ? svar.pagingMetadata.cursors?.next : undefined;
    if (!cursor) return ut;
  }
  throw new Error("varianterna tog aldrig slut");
}

/** Varianterna i valens ordning: frågan ger dem i en egen, och den första är den som visas. */
function medVarianter(p: Svenskvara, varianter: Listvariant[]): Svenskvara {
  const plats = (v: Listvariant) =>
    (p.options ?? []).map((o) => {
      const vald = v.optionChoices?.find((x) => x.optionChoiceIds?.optionId === o.id)?.optionChoiceIds?.choiceId;
      return (o.choicesSettings?.choices ?? []).findIndex((c) => c.choiceId === vald);
    });
  const rader = varianter.map((v) => ({ v, plats: plats(v) })).sort((a, b) => {
    const i = a.plats.findIndex((x, n) => x !== b.plats[n]);
    return i < 0 ? 0 : a.plats[i] - b.plats[i];
  });
  return { ...p, variantsInfo: { variants: rader.map(({ v: { optionChoices, id, visible, media } }) => ({ id, visible, media, choices: optionChoices })) } };
}

/** Varorna efter den väg de frågades med. Null: borta ur Wix. En väg som saknas gick inte att läsa. */
export async function hamtaVaror(vagar: readonly string[], deps: Hamtdeps): Promise<Map<string, Svenskvara | null>> {
  const svar = new Map<string, Svenskvara>();
  const las = async (falt: "id" | "slug", varden: string[]) => {
    for (const $in of grupper(varden)) {
      const { products = [] } = (await deps.post("query", { query: { filter: { [falt]: { $in } }, cursorPaging: { limit: MAX } }, fields: PRODUKTFALT })) as { products?: Svenskvara[] };
      if (!products.length) continue;
      const varianter = await varianterFor(products.map((p) => p.id), deps);
      for (const p of products) {
        const egna = varianter.get(p.id);
        if (egna?.length) svar.set(falt === "id" ? p.id : SLUG + p.slug, medVarianter(p, egna));
      }
    }
  };
  await las("id", vagar.filter((v) => !v.startsWith(SLUG)));
  await las("slug", vagar.filter((v) => v.startsWith(SLUG)).map((v) => v.slice(SLUG.length)));

  const ut = new Map<string, Svenskvara | null>();
  for (const v of vagar) {
    const p = svar.get(v);
    if (p) ut.set(v, p);
    else
      try {
        ut.set(v, await deps.en(v));
      } catch {
        // Gick inte att läsa: vägen saknas i svaret, och varan försöks nästa gång.
      }
  }
  return ut;
}
