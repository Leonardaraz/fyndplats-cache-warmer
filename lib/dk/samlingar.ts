// Den danska butikens egna Wix-samlingar. Alla är bara för admin.
export const K_DK = {
  varor: "FyndplatsDkVaror",
  priser: "FyndplatsDkPriser",
  kategorier: "FyndplatsDkKategorier",
  installningar: "FyndplatsDkInstallningar",
  blog: "FyndplatsDkBlog",
  /** Dagens fund, en række pr. vare og dag. Motoren vælger dem, og kassen melder dem solgt. */
  fund: "FyndplatsDkFund",
  /** Köparnas omdömen på danska, en rad per vara. */
  omtaler: "FyndplatsDkOmtaler",
  /** Kundernes egne omtaler, en række per ordre og vare. */
  anmeldelser: "FyndplatsDkAnmeldelser",
  /** En rad per påbörjat köp, och köpets hela liv. */
  ordrer: "FyndplatsDkOrdrar",
  /** Saker som bara får göras en gång: raden finns = gjort. */
  krav: "FyndplatsDkKrav",
  /** Kundernas ångeranmälningar. */
  fortrydelser: "FyndplatsDkAnger",
  /** Kunder som väntar på en utsåld vara. Raden tas bort när mejlet är skickat. */
  ventende: "FyndplatsDkVentende",
  /** Tilmeldinger til nyhedsbrevet, med beviset for samtykket (nyhedsbrev.ts). */
  nyhedsbrev: "FyndplatsDkNyhedsbrev",
  /** Efterladte kurve, højst et døgn, og kun for tilmeldte (kurvhusk.ts). */
  kurve: "FyndplatsDkKurve",
  /** Koder til "Min konto". Hverken koden eller linket står i klartekst. */
  login: "FyndplatsDkLogin",
} as const;
