// Min konto: kunden skriver sin mail og får en kode og et link. Der er ingen adgangskode.
// Koderne, spærrerne og kagen er de samme som i Sverige (lib/medlem/inloggning.ts og
// session.ts). Ren modul: lageret og mailen kommer ind som `Kontodeps`.
//
// ☠️ SVARET ER DET SAMME, HVAD ENTEN ADRESSEN ER KENDT ELLER EJ. Ellers kan enhver
// spørge, hvem der har handlet her.
//
// ☠️ KODEN, LINKET OG IP-ADRESSEN GEMMES ALDRIG I KLAR TEKST, og et forsøg tælles, før
// koden prøves: hundrede gæt på én gang er stadig højst fem.

import {
  arToken,
  farSkicka,
  hashaToken,
  ipNyckel,
  MAX_FEL_PER_DYGN,
  medlemsId,
  normaliseraEpost,
  nyInloggning,
  provaKod,
  provaLank,
  stadaKod,
  strypId,
  taForsok,
  type Inloggningsrad,
} from "../medlem/inloggning.ts";
import { nySession } from "../medlem/session.ts";

const TIME = 3_600_000;

export interface Loginrad extends Inloggningsrad {
  _id: string;
  /** Ikke adressen, kun en nøgle af den. */
  ip: string;
}
export interface Kontodeps {
  nu(): Date;
  hemlighed: string;
  /** Koder skabt efter `fra`, for en adresse eller en ip-nøgle. */
  seneste(q: { epost?: string; ip?: string }, fra: string): Promise<Loginrad[]>;
  /** Falsk, når id'et allerede findes. */
  opret(id: string, felter: Record<string, unknown>): Promise<boolean>;
  hent(id: string): Promise<Loginrad | null>;
  /** Flytter antallet af forsøg fra `foer` til `foer + 1`. Falsk, når en anden kom først. */
  tael(id: string, foer: number): Promise<boolean>;
  /** Mærker koden brugt. Sandt for den ene, der må bruge den. */
  brug(id: string): Promise<boolean>;
  sendKode(epost: string, kode: string, token: string): Promise<void>;
  logg(rad: string): void;
}

export type Kodesvar = { ok: true } | { ok: false; kode: "mejl" | "for_mange" };
export type Loginsvar = { ok: true; token: string; maxAgeS: number } | { ok: false; kode: "mejl" | "kode" | "udloebet" | "for_mange" };

export async function bedOmKode(d: Kontodeps, x: { mejl?: unknown; ip: string }): Promise<Kodesvar> {
  const epost = normaliseraEpost(x.mejl);
  if (!epost) return { ok: false, kode: "mejl" };
  const nuMs = d.nu().getTime();
  const ip = ipNyckel(x.ip, d.hemlighed);
  const fra = new Date(nuMs - TIME).toISOString();
  const [mine, fraIp] = await Promise.all([d.seneste({ epost }, fra), d.seneste({ ip }, fra)]);
  const senasteSkapad = mine.map((r) => r.skapad).sort().at(-1) ?? null;
  const far = farSkicka({ senasteTimmenEpost: mine.length, senasteTimmenIp: fraIp.length, senasteSkapad }, nuMs);
  if (far === "for-manga") return { ok: false, kode: "for_mange" };
  // Koden fra for et øjeblik siden er på vej.
  if (far === "for-tatt" || !(await d.opret(strypId(epost, nuMs, d.hemlighed), { tid: new Date(nuMs).toISOString() }))) return { ok: true };
  const ny = nyInloggning(epost, nuMs, d.hemlighed);
  const rad: Omit<Loginrad, "_id"> = { epost, ip, kodHash: ny.kodHash, skapad: ny.skapad, giltigTill: ny.giltigTill, forsok: 0 };
  if (await d.opret(ny.tokenHash, { ...rad })) await d.sendKode(epost, ny.kod, ny.token);
  return { ok: true };
}

export async function logInd(d: Kontodeps, x: { mejl?: unknown; kode?: unknown; token?: unknown }): Promise<Loginsvar> {
  const nuMs = d.nu().getTime();
  const ind = async (rad: Loginrad): Promise<Loginsvar> =>
    (await d.brug(rad._id)) ? { ok: true, ...nySession(medlemsId(rad.epost), rad.epost, nuMs, d.hemlighed) } : { ok: false, kode: "udloebet" };

  if (x.token !== undefined) {
    const rad = arToken(x.token) ? await d.hent(hashaToken(x.token)) : null;
    return rad && provaLank(rad, nuMs) === "ok" ? ind(rad) : { ok: false, kode: "udloebet" };
  }

  const epost = normaliseraEpost(x.mejl);
  if (!epost) return { ok: false, kode: "mejl" };
  const kode = stadaKod(x.kode);
  if (!kode) return { ok: false, kode: "kode" };
  const doegn = await d.seneste({ epost }, new Date(nuMs - 24 * TIME).toISOString());
  if (doegn.reduce((s, r) => s + (r.anvand ? Math.max(0, r.forsok - 1) : r.forsok), 0) >= MAX_FEL_PER_DYGN) return { ok: false, kode: "for_mange" };
  // Kun den nyeste kode gælder: det er den, kunden har foran sig.
  const rad = doegn.sort((a, b) => b.skapad.localeCompare(a.skapad))[0];
  if (!rad || provaLank({ ...rad, forsok: 0 }, nuMs) !== "ok") return { ok: false, kode: "udloebet" };
  const tag = await taForsok(async () => (await d.hent(rad._id))?.forsok ?? null, (foer) => d.tael(rad._id, foer));
  if (tag !== "ok") return { ok: false, kode: "for_mange" };
  return provaKod({ ...rad, forsok: 0 }, kode, nuMs, d.hemlighed) === "ok" ? ind(rad) : { ok: false, kode: "kode" };
}
