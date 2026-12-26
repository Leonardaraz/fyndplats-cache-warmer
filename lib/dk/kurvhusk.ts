// Påmindelsen om en efterladt kurv. Ren modul.
//
// ☠️ EN PÅMINDELSE ER REKLAME og kræver et samtykke (Forbrugerombudsmandens vejledning om
// spamforbuddet, "tabt kurv"). Den går kun til den, der har bekræftet nyhedsbrevet, hvor
// teksten nævner den. Et felt i kassen duer ikke: krydser kunden af og går, er det ikke et
// samtykke. Er adressen ikke tilmeldt, bliver hverken den eller kurven gemt.

import { createHash } from "node:crypto";
import { normaliseraEpost } from "../medlem/inloggning.ts";
import { lasRader, type Korgrad, type Raknad, type Raknadrad } from "./katalog.ts";
import type { Tilmelding } from "./nyhedsbrev.ts";

const MINUT = 60_000;
const TIME = 60 * MINUT;
const EFTER_MS = TIME;
/** Jobbet kører hver time: så er kurven væk, før døgnet i privatlivspolitikken er gået. */
const SENEST_MS = 23 * TIME;
const PAUSE_MS = 72 * TIME;

export interface Husket {
  /** Én række pr. adresse: den nyeste kurv gælder. */
  _id: string;
  mejl: string;
  linjer: Korgrad[];
  tid: string;
}
export interface Huskedeps {
  nu(): Date;
  samtykke(mejl: string): Promise<Pick<Tilmelding, "_id" | "brugt"> | null>;
  gem(h: Husket): Promise<void>;
  alle(): Promise<Husket[]>;
  slet(id: string): Promise<void>;
  /** Hvornår kunden sidst købte, eller null. */
  senesteKoeb(mejl: string): Promise<string | null>;
  raekning(linjer: Korgrad[]): Promise<Raknad>;
  send(h: Husket, varer: Raknadrad[], samtykkeId: string): Promise<void>;
  /** Samtykket er brugt nu. */
  brugt(samtykkeId: string, tid: string): Promise<void>;
  logg(rad: string): void;
}

export async function husk(d: Huskedeps, x: unknown): Promise<void> {
  const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const mejl = normaliseraEpost(r.mejl);
  const linjer = lasRader(r.rader);
  if (!mejl || !linjer?.length || !(await d.samtykke(mejl))) return;
  await d.gem({ _id: createHash("sha256").update(mejl).digest("hex").slice(0, 32), mejl, linjer, tid: d.nu().toISOString() });
}

export async function sendPaamindelser(d: Huskedeps, aaben = true): Promise<{ sendt: number; venter: number; fejl: number }> {
  const ud = { sendt: 0, venter: 0, fejl: 0 };
  const nuMs = d.nu().getTime();
  /** Varerne og samtykket, når mailen skal afsted. Ellers null, og kurven glemmes. */
  const klar = async (h: Husket) => {
    const tid = Date.parse(h.tid);
    if (!aaben || nuMs - tid >= SENEST_MS) return null;
    const s = await d.samtykke(h.mejl);
    if (!s || (s.brugt && nuMs - Date.parse(s.brugt) < PAUSE_MS)) return null;
    const koeb = await d.senesteKoeb(h.mejl);
    if (koeb && Date.parse(koeb) > tid - 5 * MINUT) return null;
    const varer = (await d.raekning(h.linjer)).rader.filter((v) => v.antal > 0);
    return varer.length ? { varer, samtykkeId: s._id } : null;
  };
  for (const h of await d.alle()) {
    if (nuMs - Date.parse(h.tid) < EFTER_MS) {
      ud.venter++;
      continue;
    }
    try {
      const k = await klar(h);
      if (k) {
        await d.send(h, k.varer, k.samtykkeId);
        await d.brugt(k.samtykkeId, d.nu().toISOString());
        ud.sendt++;
      }
      await d.slet(h._id);
    } catch (e) {
      ud.fejl++;
      ud.venter++;
      d.logg(`[dk-kurv] påminnelsen gick inte iväg: ${e instanceof Error ? e.message.slice(0, 200) : e}`);
    }
  }
  return ud;
}
