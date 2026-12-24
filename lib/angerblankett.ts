// lib/angerblankett.ts
//
// Standardformuläret för ångerrätten (distansavtalslagen 2 kap. 2 a §).
// Texten är ordagrant bilaga I B till direktiv 2011/83/EU i lydelsen från
// 2022-05-28; direktiv (EU) 2023/2673 ändrade bara del A. Skriv inte om den.
// Den står på /kopvillkor, i /angerblankett.pdf och i orderbekräftelsens bilaga.

export interface Blankettrad {
  text: string;
  /** Antal tomma rader att skriva på i pdf:en. */
  skrivrader: number;
}

export const BLANKETT = {
  rubrik: "Ångerblankett",
  nar: "(Blanketten ska fyllas i och återsändas bara om du vill frånträda avtalet)",
  rader: [
    { text: "Till Fyndplats, Bergviksgatan 10, 152 44 Södertälje, info@fyndplats.com:", skrivrader: 0 },
    { text: "Jag/Vi (*) meddelar härmed att jag/vi (*) frånträder mitt/vårt (*) köpeavtal avseende följande varor (*)/tjänster (*)", skrivrader: 3 },
    { text: "Beställdes den (*)/mottogs den (*)", skrivrader: 1 },
    { text: "Konsumentens/konsumenternas namn:", skrivrader: 1 },
    { text: "Konsumentens/konsumenternas adress:", skrivrader: 2 },
    { text: "Konsumentens/konsumenternas underskrift (endast om denna blankett meddelas på papper)", skrivrader: 1 },
    { text: "Datum:", skrivrader: 1 },
  ] as Blankettrad[],
  fot: "(*) Stryk det som inte är tillämpligt.",
};
