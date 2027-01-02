// Et billede, som det står i en række. Ren modul for sig selv: guiderne og omtalerne læses også
// i browseren, og varens række (rader.ts) har mønstre, som ældre iPhones ikke kan læse.
import type { Bild } from "./katalog.ts";

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** Et billede uden id eller mål er intet billede. */
export const tillBild = (v: unknown): Bild[] => {
  const b = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return text(b.id) && typeof b.b === "number" && typeof b.h === "number" ? [{ id: text(b.id), b: b.b, h: b.h, ...(text(b.alt) ? { alt: text(b.alt) } : {}) }] : [];
};
