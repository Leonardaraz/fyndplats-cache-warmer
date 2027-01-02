// Kundens favoritter. De ligger kun i browseren, aldrig hos os. Ren modul.

export const NOEGLE = "fp_favoritter";
export const MAX = 100;
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const kunId = (l: unknown[]): string[] => [...new Set(l.filter((x): x is string => typeof x === "string" && ID.test(x)))].slice(0, MAX);

export function laes(raa: string | null): string[] {
  try {
    const l: unknown = JSON.parse(raa ?? "[]");
    return Array.isArray(l) ? kunId(l) : [];
  } catch {
    return [];
  }
}

/** Nyeste først. */
export const skift = (liste: string[], id: string): string[] => (liste.includes(id) ? liste.filter((x) => x !== id) : [id, ...liste].slice(0, MAX));
export const idListe = (tekst: string | null): string[] => kunId((tekst ?? "").split(","));
