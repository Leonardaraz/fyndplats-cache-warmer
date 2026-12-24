// Ångerfunktionens kopplingar. Bara på servern.
import { allaRader, andringar, infoga, patcha } from "../wix-lager";
import { kvitter, tidspunktAf, type Fortrydelsesdeps, type Sag } from "./fortrydelse";
import { kassedeps } from "./kasse/deps";
import { sendFortrydelse, sendTilOs } from "./mejl";
import { K_DK } from "./samlingar";

const HVAD: Record<string, string> = {
  reserveret: "Ordern är inte skickad i sin helhet. Är ingenting skickat: avbryt ordern i Wix, så släpps reservationen av sig själv. Annars: mejla returadressen inom en arbetsdag.",
  trukket: "Ordern är skickad och betald. Mejla returadressen inom en arbetsdag. Återbetala i Wix när varan är tillbaka, eller när kunden visat att den är skickad.",
  annulleret: "Ordern är redan avbruten.",
};

export const fortrydelsesdeps: Fortrydelsesdeps = {
  nu: () => new Date(),
  gem: async (s) => (await infoga(K_DK.fortrydelser, s._id, { ...s })) === "skapad",
  ret: async (id, f) => void (await patcha(K_DK.fortrydelser, id, andringar({ ...f }))),
  kvitter: (s) => sendFortrydelse({ nummer: s._id, navn: s.navn, mejl: s.mejl, ordre: s.ordre, varer: s.varer, tidspunkt: tidspunktAf(s.tid) }),
  besked: (s, status) =>
    sendTilOs(
      `Danmark: ångrat köp, order ${s.ordre}`,
      [
        `En dansk kund har ångrat ett köp ${tidspunktAf(s.tid)}. Kunden har fått sitt kvitto.`,
        "",
        `Ärende: ${s._id}`,
        `Order: ${s.ordre}${status ? "" : " (hittas inte med den e-postadressen, kontrollera numret)"}`,
        `Namn: ${s.navn}`,
        `E-post: ${s.mejl}`,
        `Varor: ${s.varer}`,
        ...(s.besked ? [`Meddelande: ${s.besked}`] : []),
        "",
        HVAD[status ?? ""] ?? "Kontrollera ordern i Wix.",
      ].join("\n"),
      `dk-anger-${s._id}`,
    ),
  ordre: async (nummer, mejl) => {
    const o = await kassedeps.hent(nummer);
    return o && o.kunde.mejl === mejl ? o.status : null;
  },
  logg: (r) => console.error(r),
};

/** Jobbet: kvitton som inte gick iväg. */
export async function sendManglendeKvitteringer(): Promise<number> {
  const sager = (await allaRader(K_DK.fortrydelser, { filter: { kvitteret: false } })) as unknown as Sag[];
  let sendt = 0;
  for (const s of sager) if (await kvitter(fortrydelsesdeps, s)) sendt++;
  return sendt;
}
