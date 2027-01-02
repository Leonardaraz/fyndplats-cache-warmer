// Artiklar i tidningar som handlar om Fyndplats. Visas på Om oss.
//
// Rubrikerna är tidningarnas egna, ordagrant. En ny artikel läggs till här och
// syns då av sig själv. Länkarna är vanliga länkar utan nofollow: det är riktiga
// redaktionella texter, och kunden ska kunna läsa dem i original.

export interface Artikel {
  tidning: string;
  rubrik: string;
  /** ÅÅÅÅ-MM-DD, dagen artikeln kom ut. */
  datum: string;
  url: string;
  sprak: "sv" | "da";
}

export const PRESS: readonly Artikel[] = [
  {
    tidning: "Ehandel.se",
    rubrik: "Från 3 till 181 ordrar – AI-kunderna sticker ut: ”Det var en slump”",
    datum: "2026-12-29",
    url: "https://www.ehandel.se/fran-3-till-181-ordrar-ai-kunderna-sticker-ut-det-var-en-slump",
    sprak: "sv",
  },
  {
    tidning: "Telgenytt",
    rubrik: "Hans nätbutik får fler kunder via ChatGPT än Google",
    datum: "2026-12-28",
    url: "https://telgenytt.se/hans-natbutik-far-fler-kunder-via-chatgpt-an-google/",
    sprak: "sv",
  },
  {
    tidning: "Länstidningen Södertälje",
    rubrik: "Tackar AI för ökad trafik till sin butik",
    datum: "2026-12-28",
    url: "https://www.lt.se/sodertalje/tackar-ai-for-okad-trafik-till-sin-butik",
    sprak: "sv",
  },
  {
    tidning: "Ehandel.dk",
    rubrik: "Fyndplats fik flere køb via ChatGPT end via Googles ubundne søgeresultater",
    datum: "2026-12-29",
    url: "https://ehandel.dk/fyndplats-fik-flere-koeb-via-chatgpt-end-via-googles-ubundne-soegeresultater/",
    sprak: "da",
  },
];

/** Artiklarna i butikens ordning: kundens eget språk först, nyast först i varje språk. */
export function pressFor(sprak: Artikel["sprak"]): Artikel[] {
  return [...PRESS].sort((a, b) =>
    Number(b.sprak === sprak) - Number(a.sprak === sprak) || b.datum.localeCompare(a.datum));
}

/** Artiklarna som märkning, så att en sökmotor ser att de handlar om butiken. */
export function pressLd() {
  return PRESS.map((a) => ({
    "@type": "CreativeWork",
    name: a.rubrik,
    url: a.url,
    datePublished: a.datum,
    inLanguage: a.sprak === "da" ? "da-DK" : "sv-SE",
    publisher: { "@type": "Organization", name: a.tidning },
  }));
}
