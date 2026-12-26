// Reglerna för ånger och retur, på ett ställe. Sidorna, villkoren och mejlen läser här.
// Ren modul.
//
// Samma regler som i Sverige (lib/retur-policy.ts): lagens 14 dagar, och därefter ett
// frivilligt returret till och med dag `returdage` med ett avdrag på 10 %.

export const LOVENS_DAGE = 14;
export const FRADRAG_PROCENT = 10;

export const harReturret = (returdage: number): boolean => returdage > LOVENS_DAGE;

/** En rad för varusidan och startsidan. */
export const returKort = (returdage: number): string => (harReturret(returdage) ? `${returdage} dages returret` : `${LOVENS_DAGE} dages fortrydelsesret`);

export function returOpsummering(returdage: number): string {
  if (!harReturret(returdage)) return `Du har ${LOVENS_DAGE} dages fortrydelsesret fra den dag, du modtager varen.`;
  return (
    `Du har ${returdage} dage til at fortryde eller returnere købet, regnet fra den dag, du modtager varen. ` +
    `De første ${LOVENS_DAGE} dage er lovens fortrydelsesret. Fra dag ${LOVENS_DAGE + 1} til dag ${returdage} giver vi frivilligt returret på ubrugte varer.`
  );
}

export const RETURLAGER = "Varen skal sendes til vores returlager i EU, for de fleste varer i Tyskland. Adressen får du på e-mail inden for 1 hverdag, når du har meddelt os, at du fortryder.";
