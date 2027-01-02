// Frågeformulärets kopplingar. Bara på servern.
import { absolut } from "./butik";
import { hamtaKatalog } from "./data";
import { sendSpoergsmaal } from "./mejl";
import type { Spoergedeps } from "./spoerg";

export const spoergedeps: Spoergedeps = {
  vare: async (adress) => {
    const { varor, adresser } = await hamtaKatalog();
    return varor.get(adresser.get(adress) ?? "")?.namn ?? null;
  },
  send: (s, varenavn, nyckel) =>
    sendSpoergsmaal(
      s.mejl,
      `Danmark: fråga från ${s.navn}${varenavn ? `, ${varenavn}` : ""}`,
      [
        s.besked,
        "",
        "Svara på det här mejlet, så går svaret till kunden.",
        "",
        `Namn: ${s.navn}`,
        `E-post: ${s.mejl}`,
        ...(s.ordre ? [`Order: ${s.ordre}`] : []),
        ...(s.vare ? [`Vara: ${varenavn ? `${varenavn}, ` : ""}${absolut(`/produkt/${s.vare}`)}`] : []),
      ].join("\n"),
      `dk-spoerg-${nyckel}`,
    ),
};
