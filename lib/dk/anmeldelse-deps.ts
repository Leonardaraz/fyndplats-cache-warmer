// Kundomdömenas kopplingar. Bara på servern.
import { revalidatePath } from "next/cache";
import { andringar, hamta, infoga, patcha } from "../wix-lager";
import { tillAnmeldelse, type Anmeldelse, type Anmeldelsesdeps } from "./anmeldelse";
import { absolut } from "./butik";
import { hamtaKatalog } from "./data";
import { kassedeps } from "./kasse/deps";
import type { Ordre } from "./kasse/flow";
import { sendTilOs } from "./mejl";
import { K_DK } from "./samlingar";

const adressAv = async (vare: string, frisk = false): Promise<string | undefined> => (await hamtaKatalog(frisk)).varor.get(vare)?.adress;

export const anmeldelsesdeps: Anmeldelsesdeps = {
  nu: () => new Date(),
  ordre: (id) => kassedeps.hent(id),
  gem: async (a) => {
    // Raden finns redan: bara betyget och texten byts, så ett dolt omdöme förblir dolt.
    if ((await infoga(K_DK.anmeldelser, a._id, { ...a })) === "fanns") await patcha(K_DK.anmeldelser, a._id, andringar({ stjerner: a.stjerner, tekst: a.tekst, dato: a.dato }));
    // Katalogen läses om först, annars byggs sidan på den gamla kopian.
    const adress = await adressAv(a.vare, true);
    if (adress) revalidatePath(`/produkt/${adress}`);
  },
  besked: async (a, varenavn) => {
    const adress = await adressAv(a.vare);
    await sendTilOs(
      `Danmark: omdöme ${a.stjerner} av 5, ${varenavn}`,
      [
        a.tekst,
        "",
        `Vara: ${varenavn}${adress ? `, ${absolut(`/produkt/${adress}`)}` : ""}`,
        `Order: ${a.ordre}`,
        "",
        "Omdömet visas på varan med märket Verificeret køb. Dansk lag kräver att alla omdömen visas, också de dåliga.",
        `Är det olagligt, grovt eller handlar om något annat: öppna raden ${a._id} i samlingen ${K_DK.anmeldelser} i Wix och slå på fältet skjult.`,
      ].join("\n"),
      `dk-omtale-${a._id}-${a.dato}-${a.stjerner}-${a.tekst.length}`,
    );
  },
  logg: (r) => console.error(r),
};

/** Det kunden redan har skrivit om orderns varor, per vara. */
export async function egneForOrdre(o: Ordre): Promise<Map<string, Anmeldelse>> {
  const rader = await Promise.all([...new Set(o.linjer.map((l) => l.v))].map((v) => hamta(K_DK.anmeldelser, `${o._id}-${v.slice(0, 8)}`).catch(() => null)));
  return new Map(rader.flatMap((r) => tillAnmeldelse(r) ?? []).map((a) => [a.vare, a] as const));
}
