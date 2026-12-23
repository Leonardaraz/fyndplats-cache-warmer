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
// Ingen adress i texten: returadressen står bara i mejlen.

export const ELAVFALL_RUBRIK = "Gamla elprodukter";

export const ELAVFALL_FRAGA = "Var lämnar jag min gamla elprodukt?";

export const ELAVFALL_TEXT =
  "När du köper en ny elprodukt av oss får du lämna en gammal av samma slag gratis. Enklast är att lämna den på kommunens återvinningscentral. Skicka den inte med posten.";

export const ELAVFALL_MEJL =
  "Vill du hellre lämna den till oss? Mejla info@fyndplats.com, så bestämmer vi tid och plats.";

export const ELAVFALL_SVAR = `${ELAVFALL_TEXT} ${ELAVFALL_MEJL}`;
