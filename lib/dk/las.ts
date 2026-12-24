// Lösenordet framför den danska butiken i läget stängd (proxy.las.ts). Ren modul.

import { createHash, timingSafeEqual } from "node:crypto";

/** Kortare än så gissas för lätt, och då släpps ingen in. */
const MINST = 10;

/** Stämmer lösenordet i begärans Authorization-rad? Namnet spelar ingen roll. */
export function rattLosen(rad: string | null, losen: string): boolean {
  if (losen.length < MINST || !rad?.startsWith("Basic ")) return false;
  const text = Buffer.from(rad.slice(6), "base64").toString("utf8");
  const summa = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(summa(text.slice(text.indexOf(":") + 1)), summa(losen));
}
