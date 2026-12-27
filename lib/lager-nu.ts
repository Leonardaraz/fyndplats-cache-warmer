// lib/lager-nu.ts
//
// Går varorna att köpa just nu? En fråga till Wix för några få varor, till
// förslagen på en slutsåld varas sida (forslagILager i lib/slut-forslag.ts).
//
// Bara svaret sparas, lika länge som sidan, och det bär en tagg per vara
// (tipsTagg). Taggarna följer med till sidan (node_modules/next/dist/server/web/
// spec-extension/unstable-cache.js, "accumulate the tags"), så när en av varorna
// tar slut töms både svaret och sidan (/api/cron/uppdatera-andrade). Wix hela svar,
// ungefär 10 kB per vara, sparas aldrig: en fråga inne i unstable_cache cachas inte.

import { unstable_cache } from "next/cache";
import { kortLivslangd } from "./kort-livslangd";
import { PRODUKTSIDA_SEKUNDER, tipsTagg } from "./produkt-cache";
import { slutsaldaUrSvar } from "./slut-forslag";

const WIX_API_KEY = process.env.WIX_API_KEY;
const WIX_SITE_ID = process.env.WIX_SITE_ID || "e6d27e90-4749-4720-9afe-0bbe91c1b3d3";

async function fragaWix(ids: string[]): Promise<string[]> {
  const res = await fetch("https://www.wixapis.com/stores/v3/products/query", {
    method: "POST",
    headers: { Authorization: WIX_API_KEY as string, "wix-site-id": WIX_SITE_ID, "Content-Type": "application/json" },
    body: JSON.stringify({ query: { filter: { id: { $in: ids } }, cursorPaging: { limit: 100 } }, fields: [] }),
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`lager: HTTP ${res.status}`);
  return slutsaldaUrSvar(ids, await res.json());
}

/**
 * De av varorna som är slut, dolda eller borta. Svarar inte Wix gäller katalogens
 * lager som förut, och sidan byggs om efter fem minuter i stället för ett dygn.
 */
export async function slutsaldaNu(ids: string[]): Promise<ReadonlySet<string>> {
  if (!WIX_API_KEY || ids.length === 0) return new Set();
  const sorterade = [...ids].sort();
  try {
    const cachad = unstable_cache(fragaWix, ["lager-nu-v1"], {
      revalidate: PRODUKTSIDA_SEKUNDER,
      tags: sorterade.map(tipsTagg),
    });
    return new Set(await cachad(sorterade));
  } catch (e) {
    console.error("[lager-nu] Wix svarade inte, katalogens lager gäller:", (e as Error).message);
    await kortLivslangd();
    return new Set();
  }
}
