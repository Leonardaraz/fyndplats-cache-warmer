// Pris och lager för varorna som säljs i ett annat land.
//
// Den svenska synken (sync.ts) skriver pris och lager på Wix-produkten. Ett annat
// lands butik har egna priser i egen valuta, så de skrivs i en egen samling
// (`LANDSKOL`, lib/db/wix-kollektioner.ts), en rad per vara, och butiken läser dem
// där. Ingenting här rör den svenska produkten.
//
// VILKA VAROR: de som står i landets egen varulista i Wix. Listan fylls på för hand.
// Klassningen här stoppar el och batterier, men känner inte igen till exempel
// leksaker, och en ny vara får därför aldrig komma med av sig själv.
//
// PRISET är landets regelpris (`regelprisILand`): inköp plus frakten dit, landets
// moms, landets egen multiplikator och husets avrundning.
//
// ☠️ MULTIPLIKATORN STÅR BARA I `FyndplatsAppConfig`. Saknas den, eller är den
// orimlig, skrivs ingenting. Husets svenska multiplikator används aldrig i stället:
// då hade varorna sålts för fel pris utan att något syntes. Talet får inte stå i kod,
// tester, loggar eller svar.
//
// LAGRET är Aosoms, med samma avdrag som i Sverige för det vi har sålt men som
// Aosoms lista inte visar än. Ordrar från alla länder drar från samma hylla.
//
// ☠️ VARJE VARA FÅR ETT PRIS ELLER ETT SKÄL. En vara som saknar underlag säljs inte,
// och raden säger varför.

import type { PricingRules } from "../import/types";
import type { FulfillmentTask } from "../orders/types";
import type { ProductMappingRecord } from "../store";
import { mappingSupplier } from "../store/supplier";
import { aosomArtikelbild, aosomArtikelForTask } from "./artiklar";
import { klassaElOchBatteri } from "./el-och-batteri";
import { arVerkligFrakt, type AosomRow } from "./feed";
import { UnderlagetOfullstandigt } from "./frakt-per-land";
import { regelprisILand, SKAL as SORTIMENTSSKAL, type Kurser, type Saljland } from "./landsortiment";
import { MIN_FEED_RADER, synligtSaldo, vantarPaFlodet } from "./sync";
import { htmlToText } from "./to-product";

export const STOPPSKAL = ["ingen_koppling", "dold_i_sverige", ...SORTIMENTSSKAL] as const;
export type Stoppskal = (typeof STOPPSKAL)[number];

export interface Landsprisvariant {
  /** Wix-variantens id, eller null när priset gäller hela varan. */
  variant: string | null;
  /** I landets valuta, inklusive moms. Null när varianten inte får säljas. */
  pris: number | null;
  lager: number;
}

export interface Landsprisrad {
  varianter: Landsprisvariant[];
  /** Lägsta priset som går att köpa, annars lägsta kända. Null när varan är stoppad. */
  pris: number | null;
  /** Går minst en variant att köpa just nu? */
  saljbar: boolean;
  /** Varför varan, eller en av varianterna, är stoppad. Tom när allt är som det ska. */
  skal: Stoppskal[];
}

/** Raden med körningens tid och räknare. Id:t kan aldrig vara en vara. */
export const STATUSRAD = "_status";

/** "1,5" eller "1.5" → 1.5. Allt utanför 1–3 är ett skrivfel, inte ett pris. */
export function tolkaMultiplikator(text: string | undefined): number {
  const t = (text ?? "").trim().replace(",", ".");
  const n = /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  if (!(n >= 1 && n <= 3)) {
    throw new UnderlagetOfullstandigt("landets multiplikator saknas eller är orimlig i FyndplatsAppConfig");
  }
  return n;
}

export interface Varuunderlag {
  mappning: ProductMappingRecord | undefined;
  /** Är den svenska sidan synlig? En vara som tagits bort där säljs inte här heller. */
  synlig: boolean;
  perArtikel: ReadonlyMap<string, AosomRow>;
  /** Orderrader som Aosoms lista kanske inte visar än. */
  salda: readonly FulfillmentTask[];
}

export interface Landsunderlag {
  land: Saljland;
  regler: PricingRules;
  multiplikator: number;
  kurser: Kurser;
  nuMs: number;
}

function harEl(row: AosomRow): boolean {
  return klassaElOchBatteri([row.name, row.category, htmlToText(row.bulletsHtml), htmlToText(row.descriptionHtml)]).starka.length > 0;
}

export function raknaLandspris(id: string, v: Varuunderlag, u: Landsunderlag): Landsprisrad {
  const stoppad = (skal: Stoppskal, varianter: (string | null)[] = [null]): Landsprisrad => ({
    varianter: varianter.map((variant) => ({ variant, pris: null, lager: 0 })),
    pris: null,
    saljbar: false,
    skal: [skal],
  });

  const m = v.mappning;
  if (!m || mappingSupplier(m) !== "aosom") return stoppad("ingen_koppling");
  if (!v.synlig) return stoppad("dold_i_sverige");
  const bild = aosomArtikelbild(m);
  if (bild.typ === "tvetydig") return stoppad("tvetydig");
  const delar =
    bild.typ === "flera"
      ? bild.varianter.map((x) => ({ artikel: x.artikel, variant: x.wixVariantId as string | null }))
      : bild.artikel
        ? [{ artikel: bild.artikel, variant: null }]
        : [];
  if (delar.length === 0) return stoppad("utan_artikel");

  const rader = delar.map((d) => v.perArtikel.get(d.artikel));
  if (rader.some((r) => r && harEl(r))) return stoppad("el_eller_batteri", delar.map((d) => d.variant));

  // Det vi sålt men som listan inte visar än, per artikel. En orderrad som inte går
  // att knyta till en färg dras från alla: hellre en för lite än samma vara två gånger.
  const avdrag = new Map<string, number>();
  let okopplade = 0;
  for (const r of v.salda) {
    if (r.wixCatalogItemId !== id || !vantarPaFlodet(r, u.nuMs)) continue;
    const antal = Number.isFinite(r.quantity) && r.quantity > 0 ? Math.trunc(r.quantity) : 0;
    const a = delar.length === 1 ? { artikel: delar[0].artikel } : aosomArtikelForTask(r, m);
    if ("artikel" in a) avdrag.set(a.artikel, (avdrag.get(a.artikel) ?? 0) + antal);
    else okopplade += antal;
  }

  const skal = new Set<Stoppskal>();
  const varianter = delar.map((d, i): Landsprisvariant => {
    const row = rader[i];
    const stopp = (s: Stoppskal): Landsprisvariant => {
      skal.add(s);
      return { variant: d.variant, pris: null, lager: 0 };
    };
    if (!row) return stopp("saknas_i_flodet");
    const inkop = row.wholesaleEur ?? 0;
    const frakt = row.fraktPerLand?.[u.land];
    if (!(inkop > 0)) return stopp("utan_inkopspris");
    if (!arVerkligFrakt(frakt)) return stopp("ej_skeppbar");
    if (frakt > inkop) return stopp("frakttung");
    const saldo = synligtSaldo(row.qty) - (avdrag.get(d.artikel) ?? 0) - okopplade;
    return {
      variant: d.variant,
      pris: regelprisILand(row, u.land, u.regler, u.kurser, u.multiplikator),
      lager: Math.max(0, saldo),
    };
  });

  const medPris = varianter.filter((x): x is Landsprisvariant & { pris: number } => x.pris !== null);
  const koplbara = medPris.filter((x) => x.lager > 0);
  const urval = koplbara.length > 0 ? koplbara : medPris;
  return {
    varianter,
    pris: urval.length > 0 ? Math.min(...urval.map((x) => x.pris)) : null,
    saljbar: koplbara.length > 0,
    skal: STOPPSKAL.filter((s) => skal.has(s)),
  };
}

export interface LandsprisDeps {
  /** Feeden tolkad med `{ fraktPerLand: true }`. */
  hamtaFlodet(): Promise<AosomRow[]>;
  /** Wix-id för varorna i landets lista. */
  varor(): Promise<string[]>;
  mappningar(ids: string[]): Promise<Map<string, ProductMappingRecord>>;
  /** De av id:na vars svenska sida är synlig. */
  synliga(ids: string[]): Promise<Set<string>>;
  salda(): Promise<FulfillmentTask[]>;
  regler(): Promise<PricingRules>;
  /** Som den står i konfigurationen, oprövad. */
  multiplikator(): Promise<string | undefined>;
  /** Raderna som ligger sparade nu, per id. */
  forra(): Promise<Map<string, Record<string, unknown>>>;
  spara(rader: { id: string; data: Record<string, unknown> }[]): Promise<{ fel: { id: string; fel: string }[] }>;
  kurser: Kurser;
  nu?: () => number;
}

/** ☠️ Bara antal och skäl. Körningens svar skrivs i loggar. */
export interface Landsprissvar {
  land: Saljland;
  dryRun: boolean;
  varor: number;
  saljbara: number;
  /** Har underlag men är slut hos Aosom just nu. */
  slut: number;
  /** Får inte säljas alls, av skälen i `perSkal`. */
  stoppade: number;
  perSkal: Partial<Record<Stoppskal, number>>;
  /** Rader som skiljer sig från de sparade. */
  andrade: number;
  fel: number;
}

const nyckel = (r: Record<string, unknown> | Landsprisrad): string => {
  const { varianter, pris, saljbar, skal } = r as Landsprisrad;
  return JSON.stringify([(varianter ?? []).map((v) => [v.variant ?? null, v.pris ?? null, v.lager]), pris ?? null, saljbar, skal ?? []]);
};

export async function korLandspris(land: Saljland, val: { dryRun: boolean }, deps: LandsprisDeps): Promise<Landsprissvar> {
  const nuMs = (deps.nu ?? Date.now)();
  const svar: Landsprissvar = { land, dryRun: val.dryRun, varor: 0, saljbara: 0, slut: 0, stoppade: 0, perSkal: {}, andrade: 0, fel: 0 };
  const varor = [...new Set(await deps.varor())];
  svar.varor = varor.length;
  if (varor.length === 0) return svar;

  // Multiplikatorn först: utan den finns inget att räkna.
  const multiplikator = tolkaMultiplikator(await deps.multiplikator());
  const [flodet, mappningar, synliga, salda, regler, forra] = await Promise.all([
    deps.hamtaFlodet(),
    deps.mappningar(varor),
    deps.synliga(varor),
    deps.salda(),
    deps.regler(),
    deps.forra(),
  ]);
  // ☠️ Samma spärrar som synken: en halv lista är ett transportfel, inte ett tomt lager.
  if (flodet.length < MIN_FEED_RADER) {
    throw new UnderlagetOfullstandigt(`varulistan gav ${flodet.length} rader, minst ${MIN_FEED_RADER} krävs`);
  }
  if (!flodet.some((r) => r.fraktPerLand && land in r.fraktPerLand)) {
    throw new UnderlagetOfullstandigt(`varulistan saknar frakten till ${land}`);
  }

  const perArtikel = new Map(flodet.map((r) => [r.sku, r] as const));
  const u: Landsunderlag = { land, regler, multiplikator, kurser: deps.kurser, nuMs };
  const nya: { id: string; data: Record<string, unknown> }[] = [];
  for (const id of varor) {
    const rad = raknaLandspris(id, { mappning: mappningar.get(id), synlig: synliga.has(id), perArtikel, salda }, u);
    if (rad.saljbar) svar.saljbara++;
    else if (rad.pris !== null) svar.slut++;
    else svar.stoppade++;
    for (const s of rad.skal) svar.perSkal[s] = (svar.perSkal[s] ?? 0) + 1;
    const fore = forra.get(id);
    if (fore && nyckel(fore) === nyckel(rad)) continue;
    // Null sparas inte i Wix Data: ett tomt pris är ett fält som saknas.
    nya.push({
      id,
      data: {
        varianter: rad.varianter.map((x) => ({ ...(x.variant ? { variant: x.variant } : {}), ...(x.pris !== null ? { pris: x.pris } : {}), lager: x.lager })),
        ...(rad.pris !== null ? { pris: rad.pris } : {}),
        saljbar: rad.saljbar,
        skal: rad.skal,
        andrad: new Date(nuMs).toISOString(),
      },
    });
  }
  svar.andrade = nya.length;
  if (val.dryRun) return svar;

  const { varor: antal, saljbara, slut, stoppade } = svar;
  const utfall = await deps.spara([...nya, { id: STATUSRAD, data: { tid: new Date(nuMs).toISOString(), varor: antal, saljbara, slut, stoppade } }]);
  svar.fel = utfall.fel.length;
  return svar;
}
