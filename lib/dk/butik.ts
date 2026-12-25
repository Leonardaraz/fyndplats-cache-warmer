// Den danska butikens uppgifter, ur lib/land.ts. Bolaget står bara där.

import { LANDER, type Bolag } from "../land.ts";

export const DK = LANDER.DK;

export type Butiksbolag = Bolag & {
  /** "Svensk org.nr. 559282-3164", för sidfoten och mejlen. */
  registrering: string;
  /** "Momsnr. SE559282316401", eller landets eget nummer når bolaget har fått ett. */
  moms: string;
};

export const momslinje = (b: Pick<Bolag, "momsnr" | "momsnrILandet">): string => `Momsnr. ${b.momsnrILandet ?? b.momsnr}`;

export function bolag(): Butiksbolag {
  const b = DK.bolag!;
  return { ...b, registrering: `Svensk org.nr. ${b.orgnr}`, moms: momslinje(b) };
}

/** Adressen på en rad, eller null tills den är bekräftad. */
export function adresselinje(b: Bolag = DK.bolag!): string | null {
  return b.adress ? `${b.adress.gata}, ${b.adress.postnr} ${b.adress.ort}, ${b.adress.land}` : null;
}

export const absolut = (sti: string): string => `${DK.adress}${sti}`;
