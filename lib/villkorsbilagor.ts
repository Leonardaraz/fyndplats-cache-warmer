// lib/villkorsbilagor.ts
//
// Köpvillkoren och ångerblanketten som pdf i orderbekräftelsen.
//
// Distansavtalslagen 2 kap. 4 §: bekräftelsen ska ges i en form som går att
// spara och innehålla informationen i 2 § och blanketten i 2 a §. En länk räcker
// inte (EU-domstolen, C-49/11). Säljarens uppgifter, betalning, leverans,
// ångerrätt, returkostnad, reklamation och ARN står alla i köpvillkoren.
//
// ☠️ Bilagorna får ALDRIG stoppa mejlet. Går något fel loggas det, och
// bekräftelsen går utan dem.
import { createElement } from "react";
import { Villkorstext, VILLKOR_DATUM } from "../app/kopvillkor/villkorstext";
import { BLANKETT } from "./angerblankett";
import { pdfBlock } from "./pdf-block";
import { ritaBlankett, ritaText } from "./pdf-dokument";
import { RETURADRESS_NAR } from "./retur-policy";

export interface Bilaga { filename: string; content: string; contentType: string }

export const kopvillkorPdf = () =>
  ritaText("Köpvillkor", `Senast uppdaterad: ${VILLKOR_DATUM}`, pdfBlock(createElement(Villkorstext)));

export const angerblankettPdf = () =>
  ritaBlankett(BLANKETT, [
    "Mejla blanketten till info@fyndplats.com eller skicka den med post. Skriv gärna ditt ordernummer.",
    "Du kan också ångra köpet direkt på www.fyndplats.se/angra-kop.",
    RETURADRESS_NAR,
  ]);

const bilaga = (filename: string, pdf: Uint8Array): Bilaga => ({
  filename,
  content: Buffer.from(pdf).toString("base64"),
  contentType: "application/pdf",
});

export async function byggVillkorsbilagor(villkor: () => Promise<Uint8Array> = kopvillkorPdf): Promise<Bilaga[] | undefined> {
  try {
    const [v, b] = await Promise.all([villkor(), angerblankettPdf()]);
    return [bilaga("Kopvillkor-Fyndplats.pdf", v), bilaga("Angerblankett-Fyndplats.pdf", b)];
  } catch (err) {
    console.error("[villkorsbilagor] pdf:erna gick inte att bygga, mejlet går utan dem", err);
    return undefined;
  }
}

let klara: Bilaga[] | undefined;

/** Samma två filer till varje kund, så de byggs en gång per instans. */
export async function villkorsbilagor(): Promise<Bilaga[] | undefined> {
  return (klara ??= await byggVillkorsbilagor());
}
