// "Fortryd aftale" (forbrugeraftaleloven § 20 a): kunden lämnar namn, order och
// e-postadress, bekräftar i ett andra steg och får ett kvitto med innehåll, datum och
// tid. Ren modul.
//
// ☠️ En ånger tas alltid emot, också när ordernumret är fel eller mejlet inte går iväg.
// Fristen räknas från när kunden skickade den.

const ALFABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export interface Felter {
  navn: string;
  mejl: string;
  ordre: string;
  varer: string;
  besked: string;
}
export interface Sag extends Felter {
  /** Sagsnummer: "F7K3QFPA". */
  _id: string;
  tid: string;
  kvitteret: boolean;
}
export type Feltfejl = Partial<Record<"navn" | "mejl" | "ordre", string>>;

export interface Fortrydelsesdeps {
  nu(): Date;
  /** Falskt när numret redan finns. */
  gem(s: Sag): Promise<boolean>;
  ret(id: string, felter: Partial<Sag>): Promise<void>;
  kvitter(s: Sag): Promise<void>;
  /** Till Leonard. `status` är orderns läge, eller null när den inte hittas. */
  besked(s: Sag, status: string | null): Promise<void>;
  ordre(nummer: string, mejl: string): Promise<string | null>;
  logg(rad: string): void;
}

export function provFortrydelse(x: unknown): { ok: true; f: Felter } | { ok: false; fejl: Feltfejl } {
  const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const t = (k: string, max: number) => (typeof r[k] === "string" ? (r[k] as string).replace(/\s+/g, " ").trim().slice(0, max) : "");
  const f: Felter = { navn: t("navn", 120), mejl: t("mejl", 120).toLowerCase(), ordre: t("ordre", 40).toUpperCase(), varer: t("varer", 500) || "Hele ordren", besked: t("besked", 1000) };
  const fejl: Feltfejl = {};
  if (!f.navn) fejl.navn = "Skriv dit navn.";
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/.test(f.mejl)) fejl.mejl = "Skriv den e-mailadresse, kvitteringen skal sendes til.";
  if (!f.ordre) fejl.ordre = "Skriv ordrenummeret. Det står i ordrebekræftelsen.";
  return Object.keys(fejl).length ? { ok: false, fejl } : { ok: true, f };
}

export function tidspunktAf(iso: string): string {
  const d = new Date(iso);
  const dato = d.toLocaleDateString("da-DK", { timeZone: "Europe/Copenhagen", day: "numeric", month: "long", year: "numeric" });
  const tid = d.toLocaleTimeString("da-DK", { timeZone: "Europe/Copenhagen", hour: "2-digit", minute: "2-digit" });
  return `${dato} kl. ${tid.replace(":", ".")}`;
}

/** Skickar kvittot och märker saken. Falskt när mejlet inte gick iväg. */
export async function kvitter(d: Fortrydelsesdeps, s: Sag): Promise<boolean> {
  try {
    await d.kvitter(s);
    await d.ret(s._id, { kvitteret: true });
    return true;
  } catch (e) {
    d.logg(`[dk-fortryd] kvittot gick inte iväg: ${e instanceof Error ? e.message.slice(0, 200) : e}`);
    return false;
  }
}

export type Modtaget = { ok: true; nummer: string; tidspunkt: string; sendt: boolean } | { ok: false; fejl: Feltfejl };

export async function modtag(d: Fortrydelsesdeps, x: unknown): Promise<Modtaget> {
  const p = provFortrydelse(x);
  if (!p.ok) return p;
  const tid = d.nu().toISOString();
  for (let i = 0; i < 5; i++) {
    const id = `F${[...crypto.getRandomValues(new Uint8Array(7))].map((n) => ALFABET[n % 32]).join("")}`;
    const sag: Sag = { _id: id, tid, kvitteret: false, ...p.f };
    if (!(await d.gem(sag))) continue;
    const sendt = await kvitter(d, sag);
    try {
      await d.besked(sag, await d.ordre(sag.ordre, sag.mejl));
    } catch (e) {
      d.logg(`[dk-fortryd] beskedet till oss gick inte iväg: ${e instanceof Error ? e.message.slice(0, 200) : e}`);
    }
    return { ok: true, nummer: id, tidspunkt: tidspunktAf(tid), sendt };
  }
  throw new Error("fandt intet ledigt sagsnummer");
}
