// Det kassan minns i kundens egen webbläsare. Ren modul: lagringen skickas in.
//
//   fp-kasse        i fliken: det pågående försöket och det kunden skrev. MobilePay och
//                   Klarna lämnar sidan, så den som avbryter slipper skriva om allt.
//   fp-oplysninger  i webbläsaren: bara när kunden själv har satt krysset.

import type { Kunde } from "./felter.ts";

export const FORSOEG = "fp-kasse";
export const OPLYSNINGER = "fp-oplysninger";
export const TOM: Kunde = { fornavn: "", efternavn: "", adresse: "", adresse2: "", postnr: "", by: "", mejl: "", telefon: "" };
const HOEJST = 120;

export interface Forsoeg {
  ordre: string;
  noegle: string;
  kunde?: Kunde | null;
}
type Lager = Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;

/** Lagringen, eller null när webbläsaren nekar redan vid åtkomsten. */
export function lager(hvor: "fane" | "browser"): Lager {
  try {
    return hvor === "fane" ? sessionStorage : localStorage;
  } catch {
    return null;
  }
}

function laes(l: Lager, noegle: string): Record<string, unknown> | null {
  try {
    const x: unknown = JSON.parse(l?.getItem(noegle) ?? "null");
    return x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
function gem(l: Lager, noegle: string, v: unknown): void {
  try {
    if (v === null) l?.removeItem(noegle);
    else l?.setItem(noegle, JSON.stringify(v));
  } catch {
    // Privat läge eller fullt: kassan fungerar ändå.
  }
}

/** Bara de kända fälten, och bara text. Null när inget är ifyllt. */
function kundeAv(x: unknown): Kunde | null {
  const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const k = Object.fromEntries(Object.keys(TOM).map((f) => [f, typeof r[f] === "string" ? (r[f] as string).slice(0, HOEJST) : ""])) as unknown as Kunde;
  return Object.values(k).some(Boolean) ? k : null;
}

export function laesForsoeg(l: Lager): Forsoeg | null {
  const x = laes(l, FORSOEG);
  return x && typeof x.ordre === "string" && typeof x.noegle === "string" ? { ordre: x.ordre, noegle: x.noegle, kunde: kundeAv(x.kunde) } : null;
}
/** Utan lagring blir nästa försök en ny order. Den gamla släpps av jobbet. */
export const gemForsoeg = (l: Lager, f: Forsoeg | null): void => gem(l, FORSOEG, f);

export const laesOplysninger = (l: Lager): Kunde | null => kundeAv(laes(l, OPLYSNINGER));
export const gemOplysninger = (l: Lager, k: Kunde | null): void => gem(l, OPLYSNINGER, k);
