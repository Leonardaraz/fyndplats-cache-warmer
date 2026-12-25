// En vara för vägguttaget har samma stickpropp i alla länder. I ett land med egna uttag kan
// den passa men sakna jord, och det ska kunden få veta före köpet. Frågan läggs därför på
// varans sida av sig själv, så att ingen behöver komma ihåg den i texten.

import type { Saljland } from "@/lib/aosom/landsortiment";

export type Fraga = [fraga: string, svar: string];

/** Ett danskt uttag tar en schukopropp, men jorden når bara fram med en adapter. */
export const NATFRAGA: Record<Saljland, Fraga> = {
  DK: ["Passer stikket i en dansk stikkontakt?", "Ja. Er det et schukostik, altså et rundt stik med to metalfjedre, skal du bruge en adapter, så varen får jordforbindelse."],
};

const NAT = /(?<![\d.,])2[2-4]0(?:\s?[-–/]\s?2[2-4]0)?\s?V(?![A-Za-zåäö])/;
/** En växelriktare gör 230 V av bilens batteri, och har uttag i stället för stickpropp. */
const LAMNAR = /\b(?:12|24|48)\s?V\b[^.<]{0,40}(?:till|utgång)\s+(?:ren\s+)?2[2-4]0\s?V|2[2-4]0\s?V(?:\s?AC)?\s+ut\b/i;

/** Den svenska texten säger att varan ansluts till vägguttaget. */
export const tillVagguttag = (svensk: string): boolean => NAT.test(svensk) && !LAMNAR.test(svensk);

/** Texten på landets språk säger att varan kopplas in fast: av en elektriker, eller i lamputtaget i taket. Då har den ingen stickpropp. */
export const kopplasIn = (text: string): boolean => /tilsluttes af en autoriseret elinstallatør|tilslutning skal laves af en autoriseret elinstallatør|sætter lampen op/i.test(text);
