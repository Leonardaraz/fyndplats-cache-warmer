// lib/land.ts
//
// Vilket land bygget gäller: valuta, språk, adress, moms, bolag och betalsätt.
//
// Butikerna byggs ur samma kod, med ett Vercel-projekt per land. Projektet säger
// sitt land med miljövariabeln NEXT_PUBLIC_LAND. Sverige gäller när inget är satt,
// så den svenska butiken behöver ingen inställning.
//
// ☠️ Ett okänt land kastar, redan i bygget. Hade det blivit Sverige kunde ett
// stavfel i Vercel ge en andra svensk butik med svenska jobb och svenska mejl.
//
// ☠️ Jämför aldrig landet på fler ställen än som behövs. Ordrarna skiljs åt i
// lib/order-land.ts och jobben i lib/jobb.ts.
//
// Ren modul utan importer: proven laddar den direkt, och webbläsaren får den med
// (NEXT_PUBLIC_ byts ut mot värdet när Next bygger).

export type Landskod = "SE" | "DK";

/** Säljaren som den är registrerad. Står bara här. */
export interface Bolag {
  namn: string;
  /** Om namnet står i bolagsregistret. Till dess är butiken stängd, som när adressen saknas. */
  namnRegistrerat: boolean;
  orgnr: string;
  momsnr: string;
  /** Momsnumret i landet varorna säljs till, när bolaget har fått ett. */
  momsnrILandet: string | null;
  /** Postadressen, när den är bekräftad. */
  adress: { gata: string; postnr: string; ort: string; land: string; landkod: string } | null;
  mejl: string;
  telefon: string;
}

export interface Land {
  kod: Landskod;
  sprak: string;
  locale: string;
  valuta: "SEK" | "DKK";
  tidszon: string;
  doman: string;
  /** Adressen som canonical, kartan och mejlen bygger på, utan avslutande snedstreck. */
  adress: string;
  /** Momsen som ingår i priset. */
  moms: number;
  telefonprefix: string;
  postnummer: RegExp;
  /** Betalsätten i den ordning kassan visar dem. Apple Pay och Google Pay hör till kort. */
  betalsatt: readonly string[];
  /** `metadata.kalla` på kassans Stripe-betalningar. Två kassor kan dela Stripekonto. */
  stripeKalla: string;
  /** Null i Sverige: där står säljaren i villkorstexterna. */
  bolag: Bolag | null;
}

export const LANDER: Record<Landskod, Land> = {
  SE: {
    kod: "SE",
    sprak: "sv",
    locale: "sv-SE",
    valuta: "SEK",
    tidszon: "Europe/Stockholm",
    doman: "www.fyndplats.se",
    adress: "https://www.fyndplats.se",
    moms: 0.25,
    telefonprefix: "+46",
    postnummer: /^\d{3} ?\d{2}$/,
    betalsatt: ["card", "klarna"],
    stripeKalla: "fp-kassa-stripe",
    bolag: null,
  },
  DK: {
    kod: "DK",
    sprak: "da",
    locale: "da-DK",
    valuta: "DKK",
    tidszon: "Europe/Copenhagen",
    doman: "www.fyndplats.dk",
    adress: "https://www.fyndplats.dk",
    moms: 0.25,
    telefonprefix: "+45",
    postnummer: /^\d{4}$/,
    betalsatt: ["card", "mobilepay", "klarna"],
    stripeKalla: "fp-kassa-stripe-dk",
    bolag: {
      namn: "Fyndplats AB",
      // ☠️ Sätts till true först när namnet syns i Bolagsverkets register: en webbplats ska
      // bära bolagets registrerade namn (aktiebolagslagen 28 kap. 5 §).
      namnRegistrerat: false,
      orgnr: "559282-3164",
      momsnr: "SE559282316401",
      momsnrILandet: null,
      adress: { gata: "Bergviksgatan 10", postnr: "152 44", ort: "Södertälje", land: "Sverige", landkod: "SE" },
      mejl: "info@fyndplats.com",
      telefon: "+46 73 663 09 90",
    },
  },
};

export function landUrMiljo(varde: string | undefined): Landskod {
  const kod = (varde ?? "").trim().toUpperCase();
  if (!kod) return "SE";
  if (Object.hasOwn(LANDER, kod)) return kod as Landskod;
  throw new Error(`NEXT_PUBLIC_LAND är "${varde}", men butiken känner bara ${Object.keys(LANDER).join(" och ")}`);
}

/** Landet det här bygget gäller. */
export const LAND: Land = LANDER[landUrMiljo(process.env.NEXT_PUBLIC_LAND)];
