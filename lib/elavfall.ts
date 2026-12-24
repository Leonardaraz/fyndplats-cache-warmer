// Gamla elprodukter. En källa för texten på retursidan och i vanliga frågor.
//
// Förordningen (2022:1276) om producentansvar för elutrustning:
//   70 § — den som säljer ny konsumentelutrustning tar gratis emot en gammal av
//          samma slag eller med samma funktion.
//   74 § — och berättar om det när varan säljs, eller tydligt i butiken.
//
// Naturvårdsverket skriver om e-handel att elavfall inte ska skickas med post,
// och att kunden i stället får veta var närmaste återvinningscentral finns:
// naturvardsverket.se, "Butiks producentansvar för elutrustning" (läst
// 2026-12-23). Därför står återvinningscentralen först.
//
// Texten säger inget om posten: kunden mejlar oss först, och då bestäms när och
// var. Ingen adress i texten: returadressen står bara i mejlen.
//
// Omskriven 2026-12-23: Leonard förstod inte den första versionen, och då gör
// kunden det inte heller.

export const ELAVFALL_RUBRIK = "Gamla elprodukter";

export const ELAVFALL_FRAGA = "Jag har köpt en ny elprodukt. Var lämnar jag den gamla?";

const LAMNA = "Lämna den gratis på kommunens återvinningscentral.";

export const ELAVFALL_TEXT = `Har du köpt en ny elprodukt av oss och vill bli av med den gamla? ${LAMNA}`;

export const ELAVFALL_MEJL =
  "Du kan också lämna den gratis till oss, om den är av samma slag som den nya. Mejla info@fyndplats.com först, så kommer vi överens om när och var.";

// Frågan i vanliga frågor säger redan att kunden har köpt en ny.
export const ELAVFALL_SVAR = `${LAMNA} ${ELAVFALL_MEJL}`;
