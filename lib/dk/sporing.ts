// Länken till paketet: transportörens egen när Wix har den, annars en sida som känner
// igen de flesta transportörer. Ren modul.
import type { Forsendelse } from "./kasse/flow.ts";

export const sporingslink = (f: Pick<Forsendelse, "nummer" | "link">): string =>
  f.link && /^https:\/\//.test(f.link) ? f.link : `https://t.17track.net/da#nums=${encodeURIComponent(f.nummer ?? "")}`;
