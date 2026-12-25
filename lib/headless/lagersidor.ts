// Säger till butiken vilka produktsidor som visar fel antal efter en lagersynk.
//
// Varför synken måste säga till står i lib/sync/synlig-andring.ts. Butiken
// tömmer sidorna, väntar tjugo sekunder (Wix läsning kan släpa efter en
// skrivning) och bygger om dem.
//
// Best-effort, kastar aldrig för butikens skull: lagret i Wix är rätt även om
// sidan är gammal, och kassan läser Wix. Men felet går ut i svaret, så att en
// körning aldrig ser ut att ha uppdaterat butiken när den inte gjort det.

import type { AndradProdukt, ButikensSvar } from "./produktsidor";

/** Butikens tak per anrop (app/api/admin/uppdatera-produkter). */
const PER_ANROP = 500;
const PAUS_FORE_OMFORSOK_MS = 1_000;

export interface Sidutfall {
  /** Sidor butiken tog emot. */
  sidor: number;
  /** Varför någon sida inte förnyades, eller null. Bara antal och statuskod. */
  fel: string | null;
}

export interface LagersidorDeps {
  /** Synlighet och adress per Wix-id. En produkt som inte finns saknas i svaret. */
  produkter: (ids: string[]) => Promise<ReadonlyMap<string, { slug?: string; visible?: boolean }>>;
  uppdatera: (produkter: readonly AndradProdukt[], orsak: string) => Promise<ButikensSvar>;
  vanta?: (ms: number) => Promise<void>;
}

export async function fornyaLagersidor(wixProductIds: readonly string[], deps: LagersidorDeps): Promise<Sidutfall> {
  const ids = [...new Set(wixProductIds.filter(Boolean))];
  if (ids.length === 0) return { sidor: 0, fel: null };
  const vanta = deps.vanta ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  // ☠️ DE DOLDA SORTERAS BORT, och Wix `visible` är facit, inte mappningens
  // `draftStatus` (318 synliga varor stod som ogranskade 2026-12-25). En dold
  // vara har ingen sida, och importens utkast går från noll till lager i
  // hundratal på en gång. Går synligheten inte att läsa skickas alla.
  let attForny: AndradProdukt[];
  try {
    const info = await deps.produkter(ids);
    attForny = ids.flatMap((id) => {
      const p = info.get(id);
      return p && p.visible !== false ? [{ id, ...(p.slug ? { slug: p.slug } : {}) }] : [];
    });
  } catch {
    attForny = ids.map((id) => ({ id }));
  }

  let sidor = 0;
  let fel: string | null = null;
  for (let i = 0; i < attForny.length; i += PER_ANROP) {
    const del = attForny.slice(i, i + PER_ANROP);
    let svar = await deps.uppdatera(del, "lager");
    if (svar.utfall === "misslyckades") {
      await vanta(PAUS_FORE_OMFORSOK_MS);
      svar = await deps.uppdatera(del, "lager");
    }
    if (svar.utfall === "ingen_nyckel") return { sidor, fel: "ADMIN_SECRET saknas i motorn" };
    if (svar.utfall === "misslyckades") {
      fel ??= `butiken svarade ${svar.status ?? "inte"} för ${del.length} sidor`;
      continue;
    }
    sidor += del.length;
  }
  return { sidor, fel };
}

type Sidrakning = { synligaAndringar: number; sidorFornyade: number; sidorFel: string | null };

/** Sidornas del av synkarnas loggrad. Det första talet räknar även dolda utkast. */
export function sidradText(s: Sidrakning): string {
  return `${s.synligaAndringar} med nytt synligt antal, ${s.sidorFornyade} sidor förnyade, `;
}

/** Sist på loggraden, och bara när butiken inte fick veta allt. */
export function sidfelText(s: Sidrakning): string {
  return s.sidorFel ? ` — BUTIKENS SIDOR FÖRNYADES INTE: ${s.sidorFel}` : "";
}
