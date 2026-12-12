// Plan för att flytta befintliga sidors axel "Storlek" till "Mått" (docs/claude/49-valtaket.md).
//
// Wix delar en vallista per namn över hela butiken, och en lista rymmer 1 000
// val. "Storlek" stod på 925 val 2026-12-12 och bar mest mått med flera led
// ("120 × 60 cm"). Nya produkter får sedan 2026-12-11 axeln "Mått" när varje
// värde är ett sådant mått (lib/import/valnamn.ts). Den här modulen räknar ut vad
// samma regel skulle göra med sidorna som redan finns: vilka som kan flyttas,
// vilka som står kvar och varför, och hur många val det ger och tar i de två
// listorna.
//
// Fem egenskaper som inte ska tas bort:
//
// 1. ☠️ Modulen skriver ingenting. Den tar emot det som lästs och svarar med en
//    plan. Att flytta en sida är ett eget steg som kräver Leonards ja
//    (valnamn.ts egenskap 2: befintliga sidor rörs inte annars).
// 2. Samma regel som importen: valnamnFor med sidans alla axlar. En sida som
//    redan har en axel som heter Mått flyttas inte (egenskap 3 i valnamn.ts).
// 3. En sida flyttas bara om kopplingen i FyndplatsMappings bär värdet under
//    "Storlek" på VARJE variant, och värdet finns bland sidans val. Ordern hittar
//    varianten på SKU och därefter på valens namn (lib/orders/place-order.ts),
//    så kopplingen måste byta nyckel i samma steg som sidan.
// 4. Valen räknas per namn, eftersom Wix delar listan på det sättet. Ett namn som
//    också används av en sida som står kvar frigörs inte i Storlek.
// 5. Ett namn som redan finns i Mått tar ingen ny plats där.
//
// Ren modul.

import { STORLEK, valnamnEfterSort, valnamnFor } from "../import/valnamn";

/** Axeln som sidorna flyttas till. */
export const MATT = "Mått";

export interface PlanVal {
  namn: string;
  /** Bilder som valet pekar på (`linkedMedia`). */
  bilder: number;
}

export interface PlanAxel {
  /** Listans id i Wix (customization-id). */
  listId: string;
  namn: string;
  val: PlanVal[];
}

export interface PlanProdukt {
  id: string;
  synlig: boolean;
  axlar: PlanAxel[];
}

/** Det planen behöver ur en rad i FyndplatsMappings. Inga artikelnummer. */
export interface PlanKoppling {
  /** aosom, vevor, aliexpress eller okand (lib/store/supplier.ts). */
  leverantor: string;
  varianter: number;
  /** Varianter med ett värde under "Storlek" som finns bland sidans val. */
  storlekSomFinns: number;
  /** Varianter vars val redan har nyckeln "Mått". */
  medMatt: number;
}

export type FlyttStatus =
  /** Varje värde är ett mått med flera led, och kopplingen följer sidan. */
  | "flyttas"
  /** Värdena är mått, men sidan har redan en axel som heter Mått. */
  | "har_matt"
  /** Volym, vikt eller diameter. De ingår inte i den här planen. */
  | "annan_sort"
  /** Minst ett värde är inget rent mått, så axeln heter Storlek som förut. */
  | "inte_matt"
  /** Värdena är mått, men sidan saknar rad i FyndplatsMappings. */
  | "ingen_koppling"
  /** Raden finns, men varje variant bär inte sidans värde under "Storlek". */
  | "kopplingen_avviker";

export const FLYTT_STATUSAR: readonly FlyttStatus[] = [
  "flyttas",
  "har_matt",
  "annan_sort",
  "inte_matt",
  "ingen_koppling",
  "kopplingen_avviker",
];

export interface FlyttRad {
  id: string;
  status: FlyttStatus;
  synlig: boolean;
  /** Kopplingens leverantör, eller "ingen" när raden saknas. */
  leverantor: string;
  /** Valens namn på axeln Storlek. */
  val: string[];
  /** Sidans andra axlar, i ordning. */
  andraAxlar: string[];
  /** Val på axeln som pekar på minst en bild. */
  valMedBilder: number;
}

export interface FlyttPlan {
  /** Sidor med listan Storlek. */
  produkter: number;
  perStatus: Record<FlyttStatus, number>;
  rader: FlyttRad[];
  /** Olika namn i Storlek före och efter flytten. */
  storlek: { fore: number; efter: number; frigjorda: number };
  /** Olika namn i Mått före och efter flytten. */
  matt: { fore: number; efter: number; nya: number };
  /** Hur sidorna som flyttas fördelar sig. */
  flyttas: {
    synliga: number;
    dolda: number;
    perLeverantor: Record<string, number>;
    ensamAxel: number;
    medAndraAxlar: number;
    medBilderPaVal: number;
  };
}

function statusFor(p: PlanProdukt, axel: PlanAxel, koppling: PlanKoppling | undefined): FlyttStatus {
  const varden = axel.val.map((v) => v.namn);
  const sort = valnamnEfterSort(STORLEK, varden);
  if (sort === STORLEK) return "inte_matt";
  if (sort !== MATT) return "annan_sort";
  const namn = valnamnFor(
    p.axlar.map((a) => a.namn),
    (a) => p.axlar.find((x) => x.namn === a)?.val.map((v) => v.namn) ?? [],
  );
  if (namn.get(axel.namn) !== MATT) return "har_matt";
  if (!koppling) return "ingen_koppling";
  const avviker =
    koppling.varianter === 0 || koppling.storlekSomFinns !== koppling.varianter || koppling.medMatt > 0;
  return avviker ? "kopplingen_avviker" : "flyttas";
}

/** Vad en flytt från Storlek till Mått skulle göra. Läser bara det den får. */
export function planeraStorlekTillMatt(indata: {
  storlekListId: string;
  mattNamn: readonly string[];
  produkter: readonly PlanProdukt[];
  kopplingar: ReadonlyMap<string, PlanKoppling>;
}): FlyttPlan {
  const perStatus = Object.fromEntries(FLYTT_STATUSAR.map((s) => [s, 0])) as Record<FlyttStatus, number>;
  const rader: FlyttRad[] = [];
  const storlekFore = new Set<string>();
  const storlekEfter = new Set<string>();
  const mattEfter = new Set(indata.mattNamn);
  const flyttas: FlyttPlan["flyttas"] = {
    synliga: 0,
    dolda: 0,
    perLeverantor: {},
    ensamAxel: 0,
    medAndraAxlar: 0,
    medBilderPaVal: 0,
  };

  for (const p of indata.produkter) {
    const axel = p.axlar.find((a) => a.listId === indata.storlekListId);
    if (!axel) continue;
    const koppling = indata.kopplingar.get(p.id);
    const status = statusFor(p, axel, koppling);
    const val = axel.val.map((v) => v.namn);
    const rad: FlyttRad = {
      id: p.id,
      status,
      synlig: p.synlig,
      leverantor: koppling?.leverantor ?? "ingen",
      val,
      andraAxlar: p.axlar.filter((a) => a !== axel).map((a) => a.namn),
      valMedBilder: axel.val.filter((v) => v.bilder > 0).length,
    };
    rader.push(rad);
    perStatus[status]++;
    for (const n of val) storlekFore.add(n);

    if (status !== "flyttas") {
      for (const n of val) storlekEfter.add(n);
      continue;
    }
    for (const n of val) mattEfter.add(n);
    if (rad.synlig) flyttas.synliga++;
    else flyttas.dolda++;
    flyttas.perLeverantor[rad.leverantor] = (flyttas.perLeverantor[rad.leverantor] ?? 0) + 1;
    if (rad.andraAxlar.length === 0) flyttas.ensamAxel++;
    else flyttas.medAndraAxlar++;
    if (rad.valMedBilder > 0) flyttas.medBilderPaVal++;
  }

  const mattFore = new Set(indata.mattNamn).size;
  return {
    produkter: rader.length,
    perStatus,
    rader,
    storlek: { fore: storlekFore.size, efter: storlekEfter.size, frigjorda: storlekFore.size - storlekEfter.size },
    matt: { fore: mattFore, efter: mattEfter.size, nya: mattEfter.size - mattFore },
    flyttas,
  };
}
