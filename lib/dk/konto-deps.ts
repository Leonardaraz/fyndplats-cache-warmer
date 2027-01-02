// Koblingerne for "Min konto". Kun på serveren.
import { cookies } from "next/headers";
import type { Nivalage } from "../medlem/niva";
import { lasSession, SESSION_KAKA, type Session } from "../medlem/session";
import { andringar, fraga, hamta, infoga, patcha, taBortManga } from "../wix-lager";
import type { Ordre } from "./kasse/flow";
import type { Kontodeps, Loginrad } from "./konto";
import { sendLoginkode } from "./mejl";
import { medlemsniveau } from "./niveau";
import { K_DK } from "./samlingar";

/** Feltet i orderens `kunde`. */
const MEJLFELT: keyof Ordre["kunde"] = "mejl";

/** Nøglen til kagen og koderne. Uden en lang hemmelighed er login lukket. */
export function hemlighed(): string | null {
  const h = process.env.MEDLEM_JWT_SECRET || process.env.CRON_SECRET || "";
  return h.length >= 16 ? h : null;
}

export function kontodeps(): Kontodeps | null {
  const nogle = hemlighed();
  if (!nogle) return null;
  return {
    nu: () => new Date(),
    hemlighed: nogle,
    seneste: async (q, fra) =>
      (await fraga(K_DK.login, { filter: { ...(q.epost ? { epost: q.epost } : { ip: q.ip }), skapad: { $gte: fra } }, limit: 100 })) as unknown as Loginrad[],
    opret: async (id, felter) => (await infoga(K_DK.login, id, felter)) === "skapad",
    hent: async (id) => (await hamta(K_DK.login, id)) as unknown as Loginrad | null,
    tael: async (id, foer) => (await patcha(K_DK.login, id, andringar({ forsok: foer + 1 }), { forsok: foer })).utfall === "applied",
    brug: async (id) => (await patcha(K_DK.login, id, andringar({ anvand: new Date().toISOString() }), { anvand: { $exists: false } })).utfall === "applied",
    sendKode: sendLoginkode,
    logg: (r) => console.error(r),
  };
}

export async function session(): Promise<Session | null> {
  const kage = (await cookies()).get(SESSION_KAKA)?.value;
  return kage ? lasSession(kage, hemlighed(), Date.now()) : null;
}

/** Koderne er brugt eller udløbet efter et kvarter. To døgn er nok til spærrerne. */
export async function rydLogin(): Promise<number> {
  const foer = new Date(Date.now() - 2 * 86_400_000).toISOString();
  const gamle = (await fraga(K_DK.login, { filter: { $or: [{ skapad: { $lt: foer } }, { tid: { $lt: foer } }] }, limit: 500 })) as { _id?: unknown }[];
  if (gamle.length === 0) return 0;
  return (await taBortManga(K_DK.login, gamle.map((r) => String(r._id)))).borttagna;
}

/** Kundens ordrer, de nyeste først. Påbegyndte køb er ikke ordrer. */
export async function mineOrdrer(epost: string): Promise<Ordre[]> {
  const rader = (await fraga(K_DK.ordrer, { filter: { [`kunde.${MEJLFELT}`]: epost }, sort: [{ fieldName: "oprettet", order: "DESC" }], limit: 200 })) as unknown as Ordre[];
  return rader.filter((o) => o.status !== "paabegyndt" && o.status !== "afbrudt");
}

/** Ordrerne og niveauet i dag. */
export async function minKonto(epost: string): Promise<{ ordrer: Ordre[]; niveau: Nivalage }> {
  const ordrer = await mineOrdrer(epost);
  return { ordrer, niveau: medlemsniveau(ordrer, Date.now()) };
}

/** Medlemsrabatten i procent for den, der er logget ind. 0 for alle andre. */
export async function minRabat(): Promise<number> {
  const s = await session();
  return s ? (await minKonto(s.email)).niveau.niva.rabattProcent : 0;
}
