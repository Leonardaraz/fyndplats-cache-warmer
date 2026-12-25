// Den svenska butikens länkar till samma sida i den danska. Bara på servern.
//
// ☠️ BARA VARANS EGNA TVÅ RADER, ALDRIG HELA LISTAN. En sparad lista över alla varor läses om
// från början av varje sida som förnyats (Next räknar den som äldre än förnyelsen), och den
// svenska butiken förnyar sidor hela dagen. Tills den danska butiken öppnar läses bara läget.
//
// ☠️ Ett fel här får aldrig synas på en svensk sida: då blir det inga länkar.

import { allaRader } from "../wix-lager";
import { sprakPar } from "./hreflang-karta";
import { tolkaInstallningar } from "./lage";
import { K_DK } from "./samlingar";
import { spejl } from "./spejl";
import { utanSpar } from "./utan-spar";

const TIO_MINUTER = 600_000;
const las = (samling: string, falt: string[], filter = {}) => utanSpar(() => allaRader(samling, { filter, falt }));
const installningar = spejl({ alle: () => las(K_DK.installningar, ["_id", "lage"]), siden: () => las(K_DK.installningar, ["_id", "lage"]) }, { friskMs: TIO_MINUTER });

/** `languages` för sidans metadata, eller undefined när sidan inte finns i Danmark. */
export async function sprakLankar(vag: string, id?: string): Promise<Record<string, string> | undefined> {
  try {
    const { lage } = tolkaInstallningar((await installningar()).rader.get("default"));
    if (lage !== "oppen") return undefined;
    const [[vara], [pris]] = id ? await Promise.all([las(K_DK.varor, ["_id", "aktiv", "adress", "svenskAdress"], { _id: id }), las(K_DK.priser, ["_id", "pris"], { _id: id })]) : [[], []];
    return sprakPar(lage, vag, vara, pris);
  } catch (e) {
    console.warn("[hreflang] gick inte att läsa:", e instanceof Error ? e.message.slice(0, 200) : e);
    return undefined;
  }
}
