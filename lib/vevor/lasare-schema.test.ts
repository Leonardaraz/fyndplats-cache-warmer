import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { korVevorLasare, KONTROLLER } from "./lasare";
import { MinnesVevorLager, type Sidklass } from "./lager";
import { INTERVALL_MS } from "./prioritet";
import { reglerFor, tolkaRobots } from "./robots";
import { testAvlasning, testsida, VEVOR_ROBOTS } from "./testsida";

// Hinner läsaren med? Behovet står i INTERVALL_MS, kapaciteten i vercel.json:
// hur ofta jobbet går och hur många sidor det får läsa (`?max=`).
//
// Mätt 2026-12-26: hundra sidor var femte minut räckte inte till hälften av
// behovet. Kön låg fem och en halv timme efter, och en synlig vara lästes
// ungefär var nionde timme fast den ska läsas var fjärde. Ingenting sa till:
// varje körning svarade "klar".

const TIMME = 3_600_000;

/** Sidorna per klass 2026-12-26 03:00 UTC. */
const MATT: Record<Sidklass, number> = { katalog: 0, het: 919, publicerad: 7_464, utkast: 7_663 };

interface Cron {
  path: string;
  schedule: string;
}

const schemat = () => {
  const { crons } = JSON.parse(readFileSync("vercel.json", "utf8")) as { crons: Cron[] };
  const cron = crons.find((c) => c.path.split("?")[0] === "/api/cron/vevor-lasare");
  const minuter = Number(/^\*\/(\d+) \* \* \* \*$/.exec(cron?.schedule ?? "")?.[1]);
  // Utan `max` läser rutten hundra sidor (MAX_STANDARD i dess route.ts).
  const max = Number(new URL(cron?.path ?? "/", "https://motorn.test").searchParams.get("max") ?? 100);
  return { minuter, max };
};

/**
 * Så många timmar för sent en sida läses när kön är i balans. Kön är äldst
 * först, så varje klass väntar lika länge utöver sitt eget intervall.
 */
function forsening(antal: Record<Sidklass, number>, sidorPerTimme: number): number {
  const behov = (sen: number) =>
    (Object.keys(antal) as Sidklass[]).reduce((s, k) => s + antal[k] / (INTERVALL_MS[k] / TIMME + sen), 0);
  if (behov(0) <= sidorPerTimme) return 0;
  let lag = 0;
  let hog = 1_000;
  for (let i = 0; i < 60; i++) {
    const mitt = (lag + hog) / 2;
    if (behov(mitt) > sidorPerTimme) lag = mitt;
    else hog = mitt;
  }
  return hog;
}

describe("schemat och kön", () => {
  it("räknesättet ger den försening som mättes med hundra sidor var femte minut", () => {
    expect(forsening(MATT, 1_200)).toBeGreaterThan(5);
    expect(forsening(MATT, 1_200)).toBeLessThan(6);
  });

  it("☠️ en synlig vara läses inom sex timmar, och en vara som snart är slut inom tre", () => {
    const { minuter, max } = schemat();
    const sen = forsening(MATT, (60 / minuter) * max);
    expect(INTERVALL_MS.publicerad / TIMME + sen).toBeLessThan(6);
    expect(INTERVALL_MS.het / TIMME + sen).toBeLessThan(3);
  });

  it("☠️ alla sidor i schemat hinns med på en körning, i takten en sida i sekunden", async () => {
    const { max } = schemat();
    let nu = Date.parse("2026-12-26T12:00:00.000Z");
    const start = nu;
    const iso = (ms: number) => new Date(ms).toISOString();
    const wid = (n: number) => String(n).padStart(12, "0");
    const lager = new MinnesVevorLager();
    const antal = max + KONTROLLER;
    for (let n = 1; n <= antal; n++) {
      lager.sidrader.set(wid(n), {
        webbId: wid(n),
        sokvag: `/test-c_1/produkt-${n}-p_${wid(n)}`,
        klass: "publicerad",
        nastaLasning: iso(n <= KONTROLLER ? start + TIMME : start - TIMME),
        sku: `TESTSKU${wid(n)}`,
        senastForsokAt: null,
        senastUtfall: null,
        senastOkAt: null,
        iKartan: true,
        saknadIKartanSedan: null,
        saknasForstaAt: null,
        borta: false,
      });
      lager.avlasningsrader.set(`TESTSKU${wid(n)}`, testAvlasning({ sku: `TESTSKU${wid(n)}`, webbId: wid(n) }));
    }
    lager.tillstand = {
      ...lager.tillstand,
      aktiv: true,
      kartaAt: iso(start),
      prioriteradAt: iso(start),
      kontroller: Array.from({ length: KONTROLLER }, (_, i) => wid(i + 1)),
      robots: { at: iso(start), ...reglerFor(tolkaRobots(VEVOR_ROBOTS)) },
    };
    const s = await korVevorLasare(
      {
        lager,
        klocka: () => nu,
        vanta: async (ms) => {
          nu += ms;
        },
        hamtare: async (url) => {
          nu += 300;
          const n = Number(/-p_(\d+)$/.exec(new URL(url).pathname)?.[1]);
          return new Response(testsida({ sku: `TESTSKU${wid(n)}`, webbId: wid(n) }), { status: 200 });
        },
        prioritetsunderlag: async () => ({ produkter: [], obestallda: new Set(), iAuktion: new Set() }),
        larma: async () => undefined,
        slump: () => 0.5,
      },
      // Budgeten i app/api/cron/vevor-lasare/route.ts.
      { manuell: false, maxSidor: max, budgetMs: 240_000 },
    );
    expect(s.utfall).toBe("klar");
    expect(s.lasta).toBe(antal);
  });
});
