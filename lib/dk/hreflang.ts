// Den svenska butikens länkar till samma sida i den danska. Bara på servern.
//
// ☠️ ETT DYGN, INTE KORTARE. Läsningen ligger på varusidans väg, och en kortare tid
// hade gällt för hela sidan (se `revalidate` i app/produkt/[slug]/page.tsx).
//
// ☠️ Ett fel här får aldrig synas på en svensk sida: då blir det inga länkar. Felet
// sparas inte, så nästa sida försöker igen.

import { unstable_cache } from "next/cache";
import { allaRader, hamta } from "../wix-lager";
import { danskaSidor, sprak } from "./hreflang-karta";
import { tolkaInstallningar } from "./lage";
import { K_DK } from "./samlingar";

const las = unstable_cache(
  async () => {
    const { lage } = tolkaInstallningar(await hamta(K_DK.installningar, "default"));
    if (lage !== "oppen") return null;
    const [varor, priser] = await Promise.all([allaRader(K_DK.varor, { falt: ["_id", "aktiv", "adress", "svenskAdress"] }), allaRader(K_DK.priser, { falt: ["_id", "pris"] })]);
    return danskaSidor(lage, varor, priser);
  },
  ["dk", "hreflang"],
  { revalidate: 86_400, tags: ["dk-hreflang"] },
);

/** `languages` för sidans metadata, eller undefined när sidan inte finns i Danmark. */
export async function sprakLankar(vag: string): Promise<Record<string, string> | undefined> {
  try {
    const dansk = (await las())?.[vag];
    return dansk ? sprak(vag, dansk) : undefined;
  } catch (e) {
    console.warn("[hreflang] gick inte att läsa:", e instanceof Error ? e.message.slice(0, 200) : e);
    return undefined;
  }
}
