// IndexNow: fortæller Bing og de andre, at en side er ny eller ændret. Gratis.
import { absolut, DK } from "./butik.ts";

/** Ikke hemmelig: nøglen ligger på domænet, så tjenesten kan læse den (public/<nøgle>.txt). */
export const INDEXNOW_NOEGLE = "a3f9c2e7b6d8419fae20c5d731b8e4f6";
const HOEJST = 10_000;

/** Antallet af sider, tjenesten tog imod. Kaster aldrig. */
export async function anmeld(stier: string[], hent: typeof fetch = fetch): Promise<number> {
  let antal = 0;
  for (let i = 0; i < stier.length; i += HOEJST) {
    const urlList = stier.slice(i, i + HOEJST).map(absolut);
    const svar = await hent("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: DK.doman, key: INDEXNOW_NOEGLE, keyLocation: absolut(`/${INDEXNOW_NOEGLE}.txt`), urlList }),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    if (svar?.ok) antal += urlList.length;
    else console.warn(`[dk-indexnow] ${urlList.length} sidor togs inte emot: ${svar?.status ?? "inget svar"}`);
  }
  return antal;
}
