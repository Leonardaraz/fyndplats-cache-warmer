// "Giv mig besked": kunden skriver sin mail ved en udsolgt vare og får én mail, når
// den er på lager igen. Ren modul.
//
// ☠️ Adressen bruges til den ene mail og bliver slettet, når den er sendt. Venter
// varen i et år, bliver den slettet uden mail.

import { createHash } from "node:crypto";

export const VENTER_HOEJST_DAGE = 365;

export interface Venter {
  _id: string;
  v: string;
  t: string | null;
  mejl: string;
  tid: string;
}
export interface Beskedvare {
  navn: string;
  adresse: string;
  /** "Sort, 80 cm", eller tomt. */
  valg: string;
  lager: number;
}
export interface Beskeddeps {
  nu(): Date;
  vare(v: string, t: string | null): Promise<Beskedvare | null>;
  /** Samme række igen skriver over sig selv. */
  gem(r: Venter): Promise<void>;
  alle(): Promise<Venter[]>;
  slet(id: string): Promise<void>;
  send(r: Venter, vare: Beskedvare): Promise<void>;
  logg(rad: string): void;
}
export type Anmodet = { ok: true } | { ok: false; kode: "mejl" | "vare" | "paa_lager" };

export async function anmod(d: Beskeddeps, x: unknown): Promise<Anmodet> {
  const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const mejl = typeof r.mejl === "string" ? r.mejl.trim().toLowerCase().slice(0, 120) : "";
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/.test(mejl)) return { ok: false, kode: "mejl" };
  const v = typeof r.v === "string" ? r.v.slice(0, 60) : "";
  const t = typeof r.t === "string" ? r.t.slice(0, 60) : null;
  const vare = await d.vare(v, t);
  if (!vare) return { ok: false, kode: "vare" };
  if (vare.lager > 0) return { ok: false, kode: "paa_lager" };
  await d.gem({ _id: createHash("sha256").update(`${mejl}|${v}|${t ?? ""}`).digest("hex").slice(0, 32), v, t, mejl, tid: d.nu().toISOString() });
  return { ok: true };
}

export async function sendBeskeder(d: Beskeddeps): Promise<{ sendt: number; venter: number; fejl: number }> {
  const ud = { sendt: 0, venter: 0, fejl: 0 };
  const graense = new Date(d.nu().getTime() - VENTER_HOEJST_DAGE * 86_400_000).toISOString();
  for (const r of await d.alle()) {
    if (r.tid < graense) {
      await d.slet(r._id);
      continue;
    }
    try {
      const vare = await d.vare(r.v, r.t);
      if (!vare || vare.lager <= 0) {
        ud.venter++;
        continue;
      }
      await d.send(r, vare);
      await d.slet(r._id);
      ud.sendt++;
    } catch (e) {
      ud.fejl++;
      ud.venter++;
      d.logg(`[dk-besked] mejlet gick inte iväg: ${e instanceof Error ? e.message.slice(0, 200) : e}`);
    }
  }
  return ud;
}
