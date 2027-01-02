// Det, ordrens side siger øverst: hvor ordren er, og hvad der er sket med pengene. Ren modul.
import { kr } from "../pris.ts";
import type { Ordre, Ordrestatus } from "./flow.ts";

export interface Ordrebesked {
  titel: string;
  tekst: string;
  /** En linje for hver gang, der er betalt penge tilbage. */
  tilbage: string[];
  kanFortryde: boolean;
  /** Annulleret eller udløbet: der er ikke sendt noget, så der er intet at fortryde eller reklamere over. */
  stoppet: boolean;
}

const STATUS: Partial<Record<Ordrestatus, [string, string]>> = {
  reserveret: ["Vi gør din ordre klar", "Beløbet er reserveret. Vi trækker først pengene, når hele ordren er sendt."],
  trukket: ["Din ordre er sendt", "Vi har trukket pengene."],
  annulleret: ["Din ordre er annulleret", "Reservationen er ophævet, og der er ikke trukket penge."],
  udloebet: ["Reservationen er udløbet", "Der er ikke trukket penge. Vi kontakter dig om ordren."],
};
const dato = (iso: string) => new Date(iso).toLocaleDateString("da-DK", { timeZone: "Europe/Copenhagen", day: "numeric", month: "long", year: "numeric" });

/** `null` for et køb, der aldrig blev til en ordre. */
export function ordrebesked(o: Pick<Ordre, "status" | "sumOre" | "trukketOre" | "tilbagebetalt">, pakker: number): Ordrebesked | null {
  const status = STATUS[o.status];
  if (!status) return null;
  const betalt = o.tilbagebetalt ?? [];
  const alt = o.status === "trukket" && betalt.length > 0 && betalt.reduce((s, x) => s + x.ore, 0) >= (o.trukketOre ?? o.sumOre);
  const [titel, tekst] = alt
    ? ["Vi har betalt pengene tilbage", "Der går normalt 5–10 hverdage, før du kan se dem på din konto."]
    : o.status === "reserveret" && pakker > 0
      ? ["En del af din ordre er sendt", status[1]]
      : status;
  return {
    titel,
    tekst,
    tilbage: betalt.map((x) => `Vi har betalt ${kr(x.ore / 100)} tilbage den ${dato(x.tid)}.`),
    kanFortryde: !alt && (o.status === "reserveret" || o.status === "trukket"),
    stoppet: o.status === "annulleret" || o.status === "udloebet",
  };
}
