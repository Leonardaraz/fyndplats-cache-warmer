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
// VEVOR har ett eget pris i landets valuta, och det är det svenska gånger en fast kurs
// (`VEVOR_KURS`). Den svenska avläsningen räcker därför: samma besked som synken får
// (lib/vevor/rad.ts), och samma regler. Ett nytt pris kräver två avläsningar som säger
// samma sak, och en vara vi inte har läst på länge är okänd, inte slut.
//
// LAGRET är leverantörens, med samma avdrag som i Sverige för det vi har sålt men som
// leverantören inte visar än. Ordrar från alla länder drar från samma hylla. Talet
// skrivs aldrig högre än `LAGERTAK`: annars ändras tusentals rader varje körning utan
// att någon kund ser skillnad.
//
// ☠️ EL OCH BATTERIER säljs inte i ett land där bolaget inte är registrerat för dem.
// Varan stoppas både av leverantörens text och av märkningen i landets lista (`el`).
// Spärren släpps med `danskElTillatet` i FyndplatsAppConfig, aldrig i kod.
//
// ☠️ EN VARA SOM SKA HA ENERGIMÄRKE (kyl, frys, vinkyl, varmvattenberedare, luftvärme och
// liknande) får inte säljas på nätet utan märket och produktbladet på sidan. Den är märkt
// `energi` i landets lista och står stilla tills märket finns, också när el är tillåtet.
//
// ☠️ EN VARA SOM VÄNTAR PÅ ETT BESKED är märkt `vantar` i landets lista. Det gäller varor som
// kanske inte får säljas i landet, till exempel möbler med ett eluttag av fel sort.
//
// ☠️ VARJE VARA FÅR ETT PRIS ELLER ETT SKÄL. En vara som saknar underlag säljs inte,
// och raden säger varför.

import type { PricingRules } from "../import/types";
import type { FulfillmentTask } from "../orders/types";
import type { ProductMappingRecord } from "../store";
import { mappingSupplier } from "../store/supplier";
import type { Leverantorsrad } from "../sync/leverantorsrad";
import { SYNKPROFILER } from "../sync/leverantorsrad";
import { artikelbild, artikelForTask } from "./artiklar";
import { medFundpriser, type Fundrad } from "../landvaror/fund";
import { klassaElOchBatteri } from "./el-och-batteri";
import { arVerkligFrakt, type AosomRow } from "./feed";
import { UnderlagetOfullstandigt } from "./frakt-per-land";
import { landadILand, prisAvLandad, regelprisILand, SKAL as SORTIMENTSSKAL, type Kurser, type Saljland } from "./landsortiment";
import { MIN_FEED_RADER, synligtSaldo, vantarPaFlodet } from "./sync";
import { htmlToText } from "./to-product";

export const STOPPSKAL = ["ingen_koppling", "dold_i_sverige", "inte_avlast", "saknar_energimarke", "vantar_pa_besked", ...SORTIMENTSSKAL] as const;
export type Stoppskal = (typeof STOPPSKAL)[number];

/** Så många kan en kund köpa av en vara. Fler än så gör ingen skillnad för butiken. */
export const LAGERTAK = 20;

/**
 * VEVOR:s pris i landets valuta delat med det svenska. Uppmätt 2026-12-24 på femton
 * varor: kvoten var densamma på alla, och saldot och leveransländerna också.
 */
const VEVOR_KURS: Record<Saljland, number> = { DK: 0.70527 };

export interface Landsprisvariant {
  /** Wix-variantens id, eller null när priset gäller hela varan. */
  variant: string | null;
  /** I landets valuta, inklusive moms. Null när varianten inte får säljas. */
  pris: number | null;
  lager: number;
  /** Lägsta priset en medlemsrabatt får ge: landad kostnad gånger `GOLVFAKTOR`. */
  golv: number | null;
  /** Dagen då varje pris började gälla, äldst först. */
  hist: Prispunkt[];
}

/** "ÅÅÅÅ-MM-DD" och priset som gäller från och med den dagen. */
export type Prispunkt = [dag: string, pris: number];

export interface Landsprisrad {
  varianter: Landsprisvariant[];
  /** Lägsta priset som går att köpa, annars lägsta kända. Null när varan är stoppad. */
  pris: number | null;
  /** Går minst en variant att köpa just nu? */
  saljbar: boolean;
  /** Varför varan, eller en av varianterna, är stoppad. Tom när allt är som det ska. */
  skal: Stoppskal[];
}

/** Samma golv som i Sverige (lib/medlem/golv.ts), uppåt till hela kronor. */
const GOLVFAKTOR = 1.1;
const golvAv = (landad: number) => Math.ceil(landad * GOLVFAKTOR - 1e-6);

/**
 * Ett tidigare pris får bara visas när det är det lägsta under de trettio dagarna före
 * sänkningen. Minnet räcker längre än så, för en sänkning som redan pågår.
 */
const MINNE_DAGAR = 60;

/** Lägger till dagens pris när det är nytt, och glömmer det som är för gammalt. */
function medPrisminne(hist: readonly Prispunkt[], pris: number | null, nuMs: number): Prispunkt[] {
  const ut = [...hist];
  if (pris !== null && ut.at(-1)?.[1] !== pris) ut.push([new Date(nuMs).toISOString().slice(0, 10), pris]);
  const grans = new Date(nuMs - MINNE_DAGAR * 86_400_000).toISOString().slice(0, 10);
  // Priset som gällde när fönstret började hör till, även om det sattes långt innan.
  while (ut.length > 1 && ut[1][0] <= grans) ut.shift();
  return ut;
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
  /** VEVOR:s besked per artikel, samma som synken får. */
  vevor?: ReadonlyMap<string, Leverantorsrad>;
  /** Orderrader som leverantören kanske inte visar än. */
  salda: readonly FulfillmentTask[];
  /** Märkt med el eller batterier i landets lista. */
  el?: boolean;
  /** Märkt i landets lista: varan ska ha ett energimärke, och det saknas. */
  energi?: boolean;
  /** Märkt i landets lista: varan får inte säljas förrän ett besked har kommit. */
  vantar?: boolean;
  /** Raden som ligger sparad. */
  fore?: Record<string, unknown>;
}

export interface Landsunderlag {
  land: Saljland;
  regler: PricingRules;
  multiplikator: number;
  kurser: Kurser;
  nuMs: number;
  /** Är bolaget registrerat för el och batterier i landet? */
  elTillatet: boolean;
}

function harEl(row: AosomRow): boolean {
  return klassaElOchBatteri([row.name, row.category, htmlToText(row.bulletsHtml), htmlToText(row.descriptionHtml)]).starka.length > 0;
}

type Besked = { stopp: Stoppskal } | { behall: Landsprisvariant } | { pris: number | null; saldo: number; golv: number | null };

function aosomBesked(row: AosomRow | undefined, u: Landsunderlag): Besked {
  if (!row) return { stopp: "saknas_i_flodet" };
  const inkop = row.wholesaleEur ?? 0;
  const frakt = row.fraktPerLand?.[u.land];
  if (!(inkop > 0)) return { stopp: "utan_inkopspris" };
  if (!arVerkligFrakt(frakt)) return { stopp: "ej_skeppbar" };
  if (frakt > inkop) return { stopp: "frakttung" };
  const golv = golvAv(landadILand(row, u.land, u.kurser) ?? 0);
  return { pris: regelprisILand(row, u.land, u.regler, u.kurser, u.multiplikator), saldo: row.qty, golv };
}

function vevorBesked(rad: Leverantorsrad | undefined, sparad: Landsprisvariant | undefined, u: Landsunderlag): Besked {
  // Okänt är inte slut. Finns en sparad rad med pris gäller den tills vi vet.
  if (!rad || rad.status === "okand") return sparad?.pris ? { behall: sparad } : { stopp: "inte_avlast" };
  if (rad.status === "borta") return { stopp: "saknas_i_flodet" };
  if (rad.status === "ej_levererbar") return { stopp: "ej_skeppbar" };
  if (!rad.landadKostnadSek) return sparad?.pris ? { pris: sparad.pris, saldo: rad.saldo, golv: sparad.golv } : { stopp: "utan_inkopspris" };
  // Moms ingår i den svenska kostnaden, och satsen är densamma i landet.
  const pris = (sek: number) => prisAvLandad(sek * VEVOR_KURS[u.land], u.regler, u.kurser, u.multiplikator);
  const nytt = pris(rad.landadKostnadSek);
  const forra = rad.forraLandadKostnadSek ? pris(rad.forraLandadKostnadSek) : null;
  // Den högsta av de två avläsningarna: golvet ska hålla vilken som än stämmer.
  const golv = golvAv(Math.max(rad.landadKostnadSek, rad.forraLandadKostnadSek ?? 0) * VEVOR_KURS[u.land]);
  if (nytt === forra) return { pris: nytt, saldo: rad.saldo, golv };
  return { pris: sparad?.pris ?? Math.max(nytt, forra ?? 0), saldo: rad.saldo, golv };
}

function sparadVariant(fore: Record<string, unknown> | undefined, variant: string | null): Landsprisvariant | undefined {
  const x = ((fore?.varianter ?? []) as Partial<Landsprisvariant>[]).find((y) => (y.variant ?? null) === variant);
  return x ? { variant, pris: x.pris ?? null, lager: x.lager ?? 0, golv: x.golv ?? null, hist: x.hist ?? [] } : undefined;
}

export function raknaLandspris(id: string, v: Varuunderlag, u: Landsunderlag): Landsprisrad {
  const stoppad = (skal: Stoppskal, varianter: (string | null)[] = [null]): Landsprisrad => ({
    varianter: varianter.map((variant) => ({ variant, pris: null, lager: 0, golv: null, hist: sparadVariant(v.fore, variant)?.hist ?? [] })),
    pris: null,
    saljbar: false,
    skal: [skal],
  });

  const m = v.mappning;
  const leverantor = m ? mappingSupplier(m) : null;
  if (!m || (leverantor !== "aosom" && leverantor !== "vevor")) return stoppad("ingen_koppling");
  if (!v.synlig) return stoppad("dold_i_sverige");
  const profil = SYNKPROFILER[leverantor];
  const bild = artikelbild(m, profil.prefix);
  if (bild.typ === "tvetydig") return stoppad("tvetydig");
  const delar =
    bild.typ === "flera"
      ? bild.varianter.map((x) => ({ artikel: x.artikel, variant: x.wixVariantId as string | null }))
      : bild.artikel
        ? [{ artikel: bild.artikel, variant: null }]
        : [];
  if (delar.length === 0) return stoppad("utan_artikel");

  const elIText = () => leverantor === "aosom" && delar.some((d) => { const r = v.perArtikel.get(d.artikel); return r !== undefined && harEl(r); });
  if (v.vantar) return stoppad("vantar_pa_besked", delar.map((d) => d.variant));
  if (!u.elTillatet && (v.el || elIText())) return stoppad("el_eller_batteri", delar.map((d) => d.variant));
  if (v.energi) return stoppad("saknar_energimarke", delar.map((d) => d.variant));

  // Det vi sålt men som leverantören inte visar än, per artikel. En orderrad som inte går
  // att knyta till en färg dras från alla: hellre en för lite än samma vara två gånger.
  const avdrag = new Map<string, number>();
  let okopplade = 0;
  for (const r of v.salda) {
    if (r.wixCatalogItemId !== id || !vantarPaFlodet(r, u.nuMs, profil.bestalldOsynligMs)) continue;
    const antal = Number.isFinite(r.quantity) && r.quantity > 0 ? Math.trunc(r.quantity) : 0;
    const a = delar.length === 1 ? { artikel: delar[0].artikel } : artikelForTask(r, m, profil.prefix);
    if ("artikel" in a) avdrag.set(a.artikel, (avdrag.get(a.artikel) ?? 0) + antal);
    else okopplade += antal;
  }

  const skal = new Set<Stoppskal>();
  const varianter = delar.map((d): Landsprisvariant => {
    const sparad = sparadVariant(v.fore, d.variant);
    const b = leverantor === "vevor" ? vevorBesked(v.vevor?.get(d.artikel), sparad, u) : aosomBesked(v.perArtikel.get(d.artikel), u);
    if ("stopp" in b) {
      skal.add(b.stopp);
      return { variant: d.variant, pris: null, lager: 0, golv: null, hist: sparad?.hist ?? [] };
    }
    if ("behall" in b) return b.behall;
    const saldo = synligtSaldo(b.saldo, profil.buffert) - (avdrag.get(d.artikel) ?? 0) - okopplade;
    return {
      variant: d.variant,
      pris: b.pris,
      lager: Math.min(LAGERTAK, Math.max(0, saldo)),
      golv: b.golv,
      hist: medPrisminne(sparad?.hist ?? [], b.pris, u.nuMs),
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
  /** VEVOR:s besked per artikel. Läses bara när listan har varor därifrån. */
  lasVevor(): Promise<ReadonlyMap<string, Leverantorsrad>>;
  /** Varorna i landets lista: Wix-id, om de har el eller batterier, om energimärket saknas och om de väntar på ett besked. */
  varor(): Promise<{ id: string; el?: boolean; energi?: boolean; vantar?: boolean }[]>;
  elTillatet(): Promise<boolean>;
  mappningar(ids: string[]): Promise<Map<string, ProductMappingRecord>>;
  /** De av id:na vars svenska sida är synlig. */
  synliga(ids: string[]): Promise<Set<string>>;
  salda(): Promise<FulfillmentTask[]>;
  regler(): Promise<PricingRules>;
  /** Som den står i konfigurationen, oprövad. */
  multiplikator(): Promise<string | undefined>;
  /** Raderna som ligger sparade nu, per id. */
  forra(): Promise<Map<string, Record<string, unknown>>>;
  /** Landets dagens fynd från och med en dag. Deras lägsta pris hör till prisminnet. */
  fund?(franDag: string): Promise<Fundrad[]>;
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
  /** Har underlag men är slut hos leverantören just nu. */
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
  return JSON.stringify([(varianter ?? []).map((v) => [v.variant ?? null, v.pris ?? null, v.lager, v.golv ?? null]), pris ?? null, saljbar, skal ?? []]);
};

export async function korLandspris(land: Saljland, val: { dryRun: boolean }, deps: LandsprisDeps): Promise<Landsprissvar> {
  const nuMs = (deps.nu ?? Date.now)();
  const svar: Landsprissvar = { land, dryRun: val.dryRun, varor: 0, saljbara: 0, slut: 0, stoppade: 0, perSkal: {}, andrade: 0, fel: 0 };
  const lista = new Map((await deps.varor()).map((x) => [x.id, x] as const));
  const varor = [...lista.keys()];
  svar.varor = varor.length;
  if (varor.length === 0) return svar;

  // Multiplikatorn först: utan den finns inget att räkna.
  const multiplikator = tolkaMultiplikator(await deps.multiplikator());
  const mappningar = await deps.mappningar(varor);
  const har = new Set([...mappningar.values()].map((m) => mappingSupplier(m)));
  const idag = new Date(nuMs).toISOString().slice(0, 10);
  const [flodet, vevor, synliga, salda, regler, forra, elTillatet, fynd] = await Promise.all([
    har.has("aosom") ? deps.hamtaFlodet() : [],
    har.has("vevor") ? deps.lasVevor() : undefined,
    deps.synliga(varor),
    deps.salda(),
    deps.regler(),
    deps.forra(),
    deps.elTillatet(),
    deps.fund?.(new Date(nuMs - MINNE_DAGAR * 86_400_000).toISOString().slice(0, 10)) ?? [],
  ]);
  const fyndPerVara = new Map<string, Fundrad[]>();
  for (const f of fynd) fyndPerVara.set(f.vare, [...(fyndPerVara.get(f.vare) ?? []), f]);
  // ☠️ Samma spärrar som synken: en halv lista är ett transportfel, inte ett tomt lager.
  if (har.has("aosom") && flodet.length < MIN_FEED_RADER) {
    throw new UnderlagetOfullstandigt(`varulistan gav ${flodet.length} rader, minst ${MIN_FEED_RADER} krävs`);
  }
  if (har.has("aosom") && !flodet.some((r) => r.fraktPerLand && land in r.fraktPerLand)) {
    throw new UnderlagetOfullstandigt(`varulistan saknar frakten till ${land}`);
  }

  const perArtikel = new Map(flodet.map((r) => [r.sku, r] as const));
  const u: Landsunderlag = { land, regler, multiplikator, kurser: deps.kurser, nuMs, elTillatet };
  const nya: { id: string; data: Record<string, unknown> }[] = [];
  for (const id of varor) {
    const sparad = forra.get(id);
    const fore = medFundpriser(sparad, fyndPerVara.get(id), idag);
    const rad = raknaLandspris(id, { mappning: mappningar.get(id), synlig: synliga.has(id), perArtikel, vevor, salda, el: lista.get(id)?.el, energi: lista.get(id)?.energi, vantar: lista.get(id)?.vantar, fore }, u);
    if (rad.saljbar) svar.saljbara++;
    else if (rad.pris !== null) svar.slut++;
    else svar.stoppade++;
    for (const s of rad.skal) svar.perSkal[s] = (svar.perSkal[s] ?? 0) + 1;
    if (fore && fore === sparad && nyckel(fore) === nyckel(rad)) continue;
    // Null sparas inte i Wix Data: ett tomt pris är ett fält som saknas.
    nya.push({
      id,
      data: {
        varianter: rad.varianter.map((x) => ({
          ...(x.variant ? { variant: x.variant } : {}),
          ...(x.pris !== null ? { pris: x.pris } : {}),
          lager: x.lager,
          ...(x.golv !== null ? { golv: x.golv } : {}),
          ...(x.hist.length ? { hist: x.hist } : {}),
        })),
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
