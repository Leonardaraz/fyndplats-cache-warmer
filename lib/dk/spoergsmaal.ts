// Frågorna på kundservicesidan. Ren modul.
import { mobilnavnLangt } from "./betalsaet.ts";
import type { Installningar } from "./lage.ts";
import { returOpsummering } from "./retur.ts";

export function kundeserviceSpoergsmaal(i: Pick<Installningar, "leveranstid" | "returdage">): [string, string][] {
  return [
    ["Hvor lang er leveringstiden?", `Normalt ${i.leveranstid}. Du får en e-mail med et nummer, når varen er sendt, så du kan følge pakken.`],
    ["Hvad koster leveringen?", "Ingenting. Leveringen er med i prisen på alle varer."],
    ["Leverer I til hele Danmark?", "Ja, undtagen til Bornholm, Grønland og Færøerne. Kassen siger til, før du betaler."],
    ["Kommer der told på?", "Nej. Varerne bliver sendt fra et lager i EU, og momsen er med i prisen."],
    ["Hvad sker der, hvis jeg ikke henter min pakke?", "Så bliver den sendt tilbage til lageret. Vi betaler dit beløb tilbage og trækker det, som returfragten har kostet. Skriv til os, hvis du er forhindret."],
    ["Hvordan kan jeg betale?", `Med ${mobilnavnLangt()}, Visa, Mastercard, Apple Pay, Google Pay og Klarna. Der er ingen gebyrer.`],
    ["Hvornår trækker I pengene?", "Når hele ordren er sendt. Indtil da er beløbet kun reserveret."],
    ["Kan jeg fortryde mit køb?", `Ja. ${returOpsummering(i.returdage)} Du betaler selv for at sende varen tilbage.`],
    ["Kan jeg ændre eller annullere min ordre?", "Skriv til os så hurtigt som muligt med dit ordrenummer. Er varen ikke sendt, kan vi annullere, og reservationen bliver ophævet."],
    ["Varen er skadet, eller der mangler en del. Hvad gør jeg?", "Skriv til os med dit ordrenummer og et par billeder. Vent med at sende varen, til du har hørt fra os. Vi sender ofte en reservedel, og det koster dig ikke noget."],
    ["Skal jeg selv samle varen?", "De fleste møbler og ting til haven bliver leveret som samlesæt. Der følger en vejledning og de nødvendige skruer med."],
    ["Har I en fysisk butik?", "Nej, vi er kun på nettet. Vores adresse i Sverige er ikke et lager, og du kan ikke hente eller aflevere varer der."],
    ["Får jeg en kvittering?", "Ja. Ordrebekræftelsen på e-mail er din kvittering. Gem den, for den gælder også som bevis for købet."],
  ];
}
