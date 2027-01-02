// Butikens läge och de få texter som ska gå att ändra utan ett bygge. Ren modul.
//
// Raden "default" i FyndplatsDkInstallningar. Tre lägen:
//   stangd   sajten är hemlig: noindex överallt. Köp går att prova, för sidan ligger
//            bakom en inloggning (miljövariabeln BUTIK_LOSEN).
//   visning  sidorna är öppna för Google, men ingenting går att köpa, inte heller med
//            en direktlänk.
//   oppen    allt är på.
//
// ☠️ Saknas raden, eller är läget felstavat, är butiken stängd. Den är också stängd så
// länge säljarens postadress saknas i lib/land.ts, eller namnet inte är registrerat än: båda
// måste stå på sidan, i villkoren och i orderbekräftelsen.

import { LANDER, type Bolag } from "../land.ts";

export type Lage = "stangd" | "visning" | "oppen";

export interface Installningar {
  lage: Lage;
  /** Leveranstiden som visas, som "3–6 hverdage". */
  leveranstid: string;
  returdage: number;
  /** Datumet i texten "Åbner …" i läget visning. */
  oppnar: string;
  /** Dagen butiken öppnade, "ÅÅÅÅ-MM-DD". Utan den visas inget tidigare pris. */
  aabnet: string | null;
  /** Varorna i startsidans topp, som adresser. Tom lista: en vara ur varje avdelning. */
  startsida: string[];
}

export const STANDARD: Installningar = { lage: "stangd", leveranstid: "3–6 hverdage", returdage: 30, oppnar: "snart", aabnet: null, startsida: [] };

const text = (v: unknown, reserv: string) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 80) : reserv);

const adresser = (v: unknown): string[] =>
  (Array.isArray(v) ? v : typeof v === "string" ? v.split(/[\s,;]+/) : [])
    .map((x) => (typeof x === "string" ? x.trim().toLowerCase() : ""))
    .filter((x) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x));

/** Säljarens uppgifter är sådana att butiken får öppna. */
export const saljarenKlar = (b: Bolag | null = LANDER.DK.bolag): boolean => Boolean(b?.adress && b.namnRegistrerat);

export function tolkaInstallningar(rad: Record<string, unknown> | null | undefined, klar = saljarenKlar()): Installningar {
  const lage = typeof rad?.lage === "string" ? rad.lage.trim().toLowerCase() : "";
  const dagar = Number(rad?.returdage ?? NaN);
  return {
    lage: klar && (lage === "visning" || lage === "oppen") ? lage : "stangd",
    leveranstid: text(rad?.leveranstid, STANDARD.leveranstid),
    returdage: Number.isInteger(dagar) && dagar >= 14 && dagar <= 365 ? dagar : STANDARD.returdage,
    oppnar: text(rad?.oppnar, STANDARD.oppnar),
    aabnet: typeof rad?.aabnet === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rad.aabnet) ? rad.aabnet : null,
    startsida: adresser(rad?.startsida),
  };
}

export function tillatelser(lage: Lage): { google: boolean; kop: boolean } {
  return { google: lage !== "stangd", kop: lage !== "visning" };
}
