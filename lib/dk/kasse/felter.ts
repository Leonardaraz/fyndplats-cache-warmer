// Kundens uppgifter i kassan. Ren modul: samma regler i webbläsaren och på servern,
// och servern provar alltid på nytt.
//
// ☠️ Leverantören levererar inte till Bornholm (3700–3799), Grönland eller Färöerna.
// Kassan nekar dem före betalningen och säger varför.

import { avstand } from "../../kassa/epost-forslag.ts";

export interface Kunde {
  fornavn: string;
  efternavn: string;
  adresse: string;
  adresse2: string;
  postnr: string;
  by: string;
  mejl: string;
  /** Med landskod: "+4520304050". */
  telefon: string;
}
export type Felt = keyof Kunde;
export type Fejl = Partial<Record<Felt, string>>;
export type Proev = { ok: true; kunde: Kunde } | { ok: false; fejl: Fejl };

export type Omraade = "Bornholm" | "Grønland" | "Færøerne";

const BYER: [Omraade, RegExp][] = [
  ["Bornholm", /^(bornholm|rønne|aakirkeby|åkirkeby|nexø|neksø|svaneke|østermarie|gudhjem|allinge|klemensker|hasle|christiansø)\b/i],
  ["Grønland", /\b(grønland|greenland|kalaallit nunaat|nuuk|sisimiut|ilulissat|qaqortoq|aasiaat|maniitsoq|tasiilaq|narsaq|paamiut|uummannaq|upernavik)\b/i],
  ["Færøerne", /(færøerne|faroe|føroyar|tórshavn|torshavn|klaksvík|klaksvik|runavík|tvøroyri|hoyvík|argir|vágur|sørvágur)/i],
];

export function spaerretOmraade(postnr: string, by: string): Omraade | null {
  const p = postnr.trim();
  // Färöernas nummer har tre siffror. Utan "FO" kan det lika gärna vara en siffra för lite.
  if (/^fo[- ]?\d{3}$/i.test(p)) return "Færøerne";
  if (/^\d{4}$/.test(p)) {
    const n = Number(p);
    if (n >= 3700 && n <= 3799) return "Bornholm";
    if (n >= 3900 && n <= 3999) return "Grønland";
  }
  return BYER.find(([, re]) => re.test(by.trim()))?.[0] ?? null;
}

export const spaerretBesked = (o: Omraade): string => `Vi kan desværre ikke levere til ${o}. Vores transportør kører ikke dertil. Vælg en anden leveringsadresse.`;

const MEJL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i;
const FARLIGT = /[<>{}\u0000-\u001f]/;

function telefonAv(t: string): string | null {
  const n = t.replace(/[\s().-]/g, "").replace(/^00/, "+");
  // Danska nummer börjar på 2–9.
  const dansk = n.replace(/^\+45/, "");
  if (/^[2-9]\d{7}$/.test(dansk)) return `+45${dansk}`;
  return /^\+(?!45)\d{8,15}$/.test(n) ? n : null;
}

export function provKunde(x: unknown): Proev {
  const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const tekst = (k: string) => (typeof r[k] === "string" ? (r[k] as string).replace(/\s+/g, " ").trim() : "");
  const fejl: Fejl = {};
  const kunde: Kunde = {
    fornavn: tekst("fornavn"),
    efternavn: tekst("efternavn"),
    adresse: tekst("adresse"),
    adresse2: tekst("adresse2"),
    postnr: tekst("postnr"),
    by: tekst("by"),
    mejl: tekst("mejl").toLowerCase(),
    telefon: tekst("telefon"),
  };
  if (!kunde.fornavn) fejl.fornavn = "Skriv dit fornavn.";
  if (!kunde.efternavn) fejl.efternavn = "Skriv dit efternavn.";
  if (!kunde.adresse) fejl.adresse = "Skriv vej og husnummer.";
  else if (!/\d/.test(kunde.adresse)) fejl.adresse = "Skriv også husnummer.";
  if (!kunde.by) fejl.by = "Skriv byen.";
  const omraade = spaerretOmraade(kunde.postnr, kunde.by);
  if (omraade) fejl.postnr = spaerretBesked(omraade);
  else if (!/^\d{4}$/.test(kunde.postnr)) fejl.postnr = "Skriv et dansk postnummer med fire cifre. Vi leverer ikke til Færøerne og Grønland.";
  if (!MEJL.test(kunde.mejl)) fejl.mejl = "Skriv en e-mailadresse, for eksempel navn@eksempel.dk.";
  const telefon = telefonAv(kunde.telefon);
  if (telefon) kunde.telefon = telefon;
  else fejl.telefon = "Skriv et telefonnummer med otte cifre. Transportøren bruger det.";
  const laengder: Record<Felt, number> = { fornavn: 60, efternavn: 80, adresse: 120, adresse2: 80, postnr: 10, by: 60, mejl: 120, telefon: 20 };
  for (const [k, max] of Object.entries(laengder) as [Felt, number][]) {
    if (!fejl[k] && kunde[k].length > max) fejl[k] = "Teksten er for lang.";
    if (!fejl[k] && FARLIGT.test(kunde[k])) fejl[k] = "Fjern specialtegn.";
  }
  return Object.keys(fejl).length ? { ok: false, fejl } : { ok: true, kunde };
}

const KENDTE = ["gmail.com", "hotmail.com", "hotmail.dk", "outlook.com", "outlook.dk", "live.dk", "icloud.com", "me.com", "mail.dk", "yahoo.dk", "yahoo.com", "jubii.dk", "mail.tele.dk", "stofanet.dk", "webspeed.dk", "msn.com"];

/** "mette@gmial.com" → "mette@gmail.com", eller null när adressen ser rätt ut. */
export function mejlForslag(mejl: string): string | null {
  const [navn, doman] = mejl.trim().toLowerCase().split("@");
  if (!navn || !doman || KENDTE.includes(doman)) return null;
  const naermest = KENDTE.map((d) => ({ d, a: avstand(doman, d) })).sort((x, y) => x.a - y.a)[0];
  // Korta domäner ligger nära varandra av en slump: där får bara slutet vara fel.
  const max = naermest.d.length > 9 ? 2 : 1;
  return naermest.a <= max && doman[0] === naermest.d[0] ? `${navn}@${naermest.d}` : null;
}
