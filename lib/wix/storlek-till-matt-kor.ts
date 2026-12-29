// Flytten av en sidas val från vallistan "Storlek" till "Mått" (Leonard
// 2026-12-28, "Ja gör allt noggrant").
//
// VARFÖR. Wix delar en vallista per namn över hela butiken, och en lista rymmer
// 1 000 val (docs/claude/49-valtaket.md). "Storlek" stod på 950. Över hundra
// sidor bär bara rena mått med flera led ("120 × 60 cm") under det namnet, och
// de hör hemma i "Mått", som importen redan använder (lib/import/valnamn.ts).
// Vilka sidor det gäller räknar `storlek-till-matt.ts` ut. Den här modulen
// flyttar dem, en i taget.
//
// VAD SOM SKRIVS. Valets namn, och ingenting annat. Skrivningen är
// variantbildens beprövade recept (`byggVariantbildKropp`): varianterna med sina
// id och valen angivna med NAMN, inget `inventoryItem`, `visible` och
// varukostnaden med. Wix behåller en variant som skickas med sitt id, och en
// variant utan id blir en ny (Wix dokumentation, Update Product With Inventory).
//
// ☠️ VALEN FÅR NYA ID. De hör till listan, och sidan byter lista. Tre ställen
// sparar något om valen, och alla tre följer med i samma steg:
//   - kopplingen i FyndplatsMappings (`variants[].choices`: nyckeln byter namn),
//   - färgbildstabellen (`choiceId`),
//   - butiken läser dem ur produkten varje gång och behöver inget.
// Ordern hittar varianten på variant-id och SKU, som inte ändras.
//
// ☠️ KONTROLLEN EFTER ÄR HELA PRODUKTEN, som i `valordning-kor.ts`: varje fält,
// varje option, varje variant (id, SKU, pris, kostnad, synlighet, bild) och
// lagrets poster med revision. Den enda tillåtna skillnaden är axelns namn och
// valens id på den axeln. Minsta avvikelse stoppar körningen, och kopplingen
// skrivs då inte.
//
// ☠️ HALVGJORT GÅR ATT GÖRA KLART. Faller kopplingen efter Wix-skrivningen heter
// valet Mått på sidan och Storlek i kopplingen. Ordrar fungerar ändå (variant-id
// och SKU), och sammanslagningen vägrar sidan. En omkörning ser läget
// (`halvgjord`) och gör bara resten: kopplingen, bildtabellen eller båda.
//
// ☠️ TILLBAKA GÅR OCKSÅ. `tillbaka: true` flyttar samma sidor från Mått till
// Storlek med samma kontroll.
//
// ☠️ BARA AOSOM OCH VEVOR. AliExpress-varorna rörs inte (Leonard 2026-12-23).
//
// ☠️ ALDRIG I ETT SYNKFÖNSTER: Aosoms :12–:29 var tredje timme, VEVOR-synkens
// minut 45–57. Prövas före varje skrivning.
//
// ☠️ SVARET BÄR ALDRIG EN KOSTNAD, EN SKU ELLER ETT ARTIKELNUMMER — det går till
// en publik Actions-logg. Bara produktens namn, axlarnas namn och valens namn.

import { assertNever } from "../assert-never";
import type { WixAnrop } from "../polish/skrivplan";
import type { ProductMappingRecord } from "../store";
import type { FargbildLager } from "../store/fargbilder";
import { mappingSupplier } from "../store/supplier";
import { STORLEK, arMattMedFleraLed } from "../import/valnamn";
import { iVevorSynkfonster } from "../vevor/sammanslagning";
import { WIX_MAX_CHOICES_PER_CUSTOMIZATION } from "./limits";
import type { WixCustomization } from "./prune-customizations";
import { MATT } from "./storlek-till-matt";
import { iSynkfonster } from "./synkfonster";
import { VALORDNING_FALT, hinderFor, kontrollera } from "./valordning-kor";
import { bildId, byggVariantbildKropp, lasLager, lasProdukt, optionerAv, varianterAv } from "./variant-media";

type Obj = Record<string, unknown>;

const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const lista = (v: unknown): Obj[] => (Array.isArray(v) ? (v as Obj[]).filter((x) => x && typeof x === "object") : []);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const lika = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const RENDER = "TEXT_CHOICES";

/** Högst så här många sidor per körning: en sida tar några sekunder, och rutten har fem minuter. */
export const FLYTT_MAX = 25;

/** Paus mellan två skrivna sidor (Wix edge-spärr, CLAUDE.md). */
const PAUS_MS = 1_000;
const OMLASNING_PAUS_MS = 1_500;
const OMLASNINGAR = 5;

/** Det flytten behöver ur en rad i FyndplatsMappings. */
export type Koppling = Pick<ProductMappingRecord, "supplier" | "supplierProductId" | "variants">;

export type FlyttSidstatus =
  | "flyttad" // skriven och läst tillbaka: bara valets namn ändrades
  | "skulle_flyttas" // planen
  | "halvgjord" // planen: Wix är redan flyttad, kopplingen eller bildtabellen återstår
  | "redan_flyttad"
  | "inget_att_flytta" // sidan har inte valet
  | "hinder" // går inte att flytta säkert (skälet står i `hinder`)
  | "avvikelse" // skrivningen ändrade något mer — STOPP
  | "fel"; // läsning eller skrivning föll — STOPP

export interface FlyttUtfall {
  productId: string;
  namn: string;
  synlig: boolean | null;
  status: FlyttSidstatus;
  fran: string;
  till: string;
  /** Valens namn på axeln, i sidans ordning. */
  val: string[];
  andraAxlar: string[];
  /** Rader i färgbildstabellen som fick valens nya id. */
  bildrader?: number;
  hinder?: string[];
  avvikelser?: string[];
  fel?: string;
}

export interface FlyttSvar {
  ok: boolean;
  apply: boolean;
  utfall: FlyttUtfall[];
  /** Varför körningen stannade före sista sidan. */
  stoppad?: string;
  /** Sidor som aldrig nåddes för att körningen stannade. */
  ejNadda: string[];
}

export interface FlyttDeps {
  wix: WixAnrop;
  /** Raden i FyndplatsMappings, läst på nytt varje gång. */
  lasKoppling: (wixProductId: string) => Promise<Koppling | null>;
  /**
   * Skriver BARA fältet `variants`. Synken skriver samma rader, och en hel rad
   * läst före synken och skriven efter hade tagit tillbaka synkens värden.
   * Svarar false när raden inte finns.
   */
  skrivVarianter: (wixProductId: string, variants: Koppling["variants"]) => Promise<boolean>;
  lasListor: () => Promise<WixCustomization[]>;
  fargbilder: Pick<FargbildLager, "lasForProdukt" | "bytValId">;
  now?: () => Date;
  vanta?: (ms: number) => Promise<void>;
}

export interface FlyttOpts {
  apply: boolean;
  /** Från Mått till Storlek i stället. */
  tillbaka?: boolean;
}

// ── Läsa ur produkten ────────────────────────────────────────────────────

const axelnamn = (p: Obj): string[] => optionerAv(p).map((o) => str(o.name));
const valAv = (o: Obj | undefined): Obj[] => lista(obj(o?.choicesSettings).choices);
const optionMed = (p: Obj, namn: string): Obj | undefined => optionerAv(p).find((o) => str(o.name) === namn);
const valnamnen = (p: Obj, axel: string): string[] => valAv(optionMed(p, axel)).map((c) => str(c.name));

/** Variantens värde på axeln. */
function vardeAv(v: Obj, axel: string): string {
  for (const c of lista(v.choices)) {
    const n = obj(c.optionChoiceNames);
    if (str(n.optionName) === axel) return str(n.choiceName);
  }
  return "";
}

// ── Kopplingen ───────────────────────────────────────────────────────────

type Kopplingsvariant = Koppling["variants"][number];

/** Kopplingens variant för en Wix-variant: på variant-id, annars på en unik SKU. */
function kopplingFor(k: Koppling, v: Obj): Kopplingsvariant | undefined {
  const paId = k.variants.filter((m) => !!m.wixVariantId && m.wixVariantId === str(v.id));
  if (paId.length === 1) return paId[0];
  const paSku = k.variants.filter((m) => !!m.sku && m.sku === str(v.sku));
  return paId.length === 0 && paSku.length === 1 ? paSku[0] : undefined;
}

/**
 * Bär kopplingen sidans värden under `nyckel`, på varje variant? `sidans` är
 * axelns namn på sidan i dag. Tom lista = den följer sidan.
 */
function kopplingensHinder(k: Koppling | null, p: Obj, sidans: string, nyckel: string, annan: string): string[] {
  if (!k) return ["sidan saknar koppling i motorn"];
  const leverantor = mappingSupplier(k);
  switch (leverantor) {
    case "aosom":
    case "vevor":
      break;
    case "aliexpress":
      return ["AliExpress-varorna rörs inte"];
    case "okand":
      return ["kopplingen har en okänd leverantör"];
    default:
      return assertNever(leverantor, "leverantör");
  }
  const varianter = varianterAv(p);
  if (k.variants.length !== varianter.length) {
    return [`kopplingen har ${k.variants.length} varianter och sidan ${varianter.length}`];
  }
  const anvanda = new Set<Kopplingsvariant>();
  for (const v of varianter) {
    const m = kopplingFor(k, v);
    if (!m || anvanda.has(m)) return ["en variant på sidan hittas inte i kopplingen"];
    anvanda.add(m);
    const val = m.choices ?? {};
    if (annan in val || String(val[nyckel] ?? "") !== vardeAv(v, sidans)) {
      return [`kopplingen följer inte sidans ${sidans.toLowerCase()}`];
    }
  }
  return [];
}

/** Kopplingens varianter med axelns nyckel utbytt. Allt annat, också nycklarnas ordning, står kvar. */
export function medNyNyckel(variants: Koppling["variants"], fran: string, till: string): Koppling["variants"] {
  return variants.map((v) => ({
    ...v,
    choices: Object.fromEntries(Object.entries(v.choices ?? {}).map(([k, x]) => [k === fran ? till : k, x])),
  }));
}

/** Det som ska stå still och det som ska ha bytt namn, per variant. */
const kopplingsavtryck = (variants: Koppling["variants"]): string =>
  JSON.stringify(variants.map((v) => [v.supplierVariantId, v.sku, v.wixVariantId ?? "", Object.entries(v.choices ?? {})]));

// ── Skrivkroppen ─────────────────────────────────────────────────────────

/**
 * Produkten med axeln under sitt nya namn, som underlag för skrivkroppen. Det
 * nya valet skickas utan id: Wix kopplar det till listan med samma namn och
 * lägger till de val som saknas där. Bilderna pekas ut med sitt id. Andra axlar
 * följer med ordagrant ur GET:en.
 */
function medNyttAxelnamn(p: Obj, fran: string, till: string): Obj {
  const options = optionerAv(p).map((o) => {
    if (str(o.name) !== fran) return o;
    return {
      name: till,
      optionRenderType: o.optionRenderType,
      choicesSettings: {
        choices: valAv(o).map((c) => {
          const bilder = lista(c.linkedMedia).map(bildId).filter(Boolean);
          return {
            choiceType: c.choiceType,
            name: c.name,
            ...(bilder.length ? { linkedMedia: bilder.map((id) => ({ id })) } : {}),
          };
        }),
      },
    };
  });
  const variants = varianterAv(p).map((v) => ({
    ...v,
    choices: lista(v.choices).map((c) => {
      const n = obj(c.optionChoiceNames);
      return str(n.optionName) === fran ? { optionChoiceNames: { ...n, optionName: till } } : c;
    }),
  }));
  return { ...p, options, variantsInfo: { ...obj(p.variantsInfo), variants } };
}

// ── Kontrollen efter ─────────────────────────────────────────────────────

/**
 * Produkten med axelns namn och id bortplockade, så att läget före och efter går
 * att jämföra fält för fält med `kontrollera`. `key` räknar Wix ur namnen.
 *
 * Före plockas `fran` bort och efter `till`. Behöll Wix det gamla namnet hittas
 * axeln inte efter skrivningen, och jämförelsen fäller den som en ändrad option.
 */
function utanAxelnsId(p: Obj, axel: string): Obj {
  const options = optionerAv(p).map((o) => {
    if (str(o.name) !== axel) return o;
    return {
      ...o,
      id: "axeln",
      name: "axeln",
      key: undefined,
      choicesSettings: {
        ...obj(o.choicesSettings),
        choices: valAv(o).map((c) => ({ ...c, choiceId: `val ${str(c.name)}`, key: undefined })),
      },
    };
  });
  const variants = varianterAv(p).map((v) => ({
    ...v,
    choices: lista(v.choices).map((c) => {
      const n = obj(c.optionChoiceNames);
      if (str(n.optionName) !== axel) return c;
      return {
        ...c,
        optionChoiceIds: { optionId: "axeln", choiceId: `val ${str(n.choiceName)}` },
        optionChoiceNames: { ...n, optionName: "axeln" },
      };
    }),
  }));
  return { ...p, options, variantsInfo: { ...obj(p.variantsInfo), variants } };
}

// ── Färgbildstabellen ────────────────────────────────────────────────────

/**
 * Raderna som pekar på ett val som inte finns på sidan längre, men vars namn
 * finns på axeln `axel`: gammalt id → valets id i dag. En rad vars val inte går
 * att hitta lämnas.
 */
async function bildradernasKarta(p: Obj, axel: string, lager: FlyttDeps["fargbilder"]): Promise<Record<string, string>> {
  const finns = new Set(optionerAv(p).flatMap((o) => valAv(o).map((c) => str(c.choiceId))));
  const karta: Record<string, string> = {};
  for (const r of await lager.lasForProdukt(str(p.id))) {
    if (!r.choiceId || finns.has(r.choiceId)) continue;
    const nytt = valAv(optionMed(p, axel)).find((c) => lika(str(c.name), r.choiceName));
    if (nytt) karta[r.choiceId] = str(nytt.choiceId);
  }
  return karta;
}

// ── Körningen ────────────────────────────────────────────────────────────

/** Valens namn i listan, eller en tom lista när den inte finns än. */
function namnIListan(listor: readonly WixCustomization[], namn: string): string[] {
  return listor
    .filter((c) => c.customizationType === "PRODUCT_OPTION" && c.name === namn && c.renderType === RENDER)
    .flatMap((c) => (c.choices ?? []).map((x) => x.name));
}

/**
 * Planerar och (med `apply`) flyttar valet på sidorna, en i taget. Stannar vid
 * första fel eller avvikelse: resten lämnas orörda och listas i `ejNadda`. Ett
 * hinder stoppar bara den sidan. Kastar aldrig.
 */
export async function korStorlekTillMatt(ids: string[], deps: FlyttDeps, opts: FlyttOpts): Promise<FlyttSvar> {
  const now = deps.now ?? (() => new Date());
  const vanta = deps.vanta ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const fran = opts.tillbaka ? MATT : STORLEK;
  const till = opts.tillbaka ? STORLEK : MATT;
  const unika = [...new Set(ids.map((x) => x.trim()).filter(Boolean))];
  const utfall: FlyttUtfall[] = [];
  let skrivna = 0;
  const stopp = (skal: string, i: number): FlyttSvar => ({
    ok: false,
    apply: opts.apply,
    utfall,
    stoppad: skal,
    ejNadda: unika.slice(i + 1),
  });

  let iListan: string[];
  try {
    iListan = namnIListan(await deps.lasListor(), till);
  } catch (e) {
    return stopp(`vallistorna gick inte att läsa: ${String((e as Error)?.message ?? e).slice(0, 200)}`, -1);
  }

  for (let i = 0; i < unika.length; i++) {
    const id = unika[i];
    const u: FlyttUtfall = { productId: id, namn: "", synlig: null, status: "fel", fran, till, val: [], andraAxlar: [] };
    utfall.push(u);
    let iWix = false;
    let kopplingenKlar = false;
    try {
      const fore = await lasProdukt(deps.wix, id, VALORDNING_FALT);
      if (!fore) {
        u.fel = "produkten gick inte att läsa";
        return stopp(`${id}: ${u.fel}`, i);
      }
      u.namn = str(fore.name);
      u.synlig = typeof fore.visible === "boolean" ? fore.visible : null;
      const namn = axelnamn(fore);
      u.andraAxlar = namn.filter((n) => n !== fran && n !== till);
      const koppling = await deps.lasKoppling(id);

      // ── Är sidan redan flyttad i Wix? ──
      let nu = fore;
      if (!namn.includes(fran)) {
        if (!namn.includes(till)) {
          u.status = "inget_att_flytta";
          continue;
        }
        u.val = valnamnen(fore, till);
        kopplingenKlar = kopplingensHinder(koppling, fore, till, till, fran).length === 0;
        if (kopplingenKlar && Object.keys(await bildradernasKarta(fore, till, deps.fargbilder)).length === 0) {
          u.status = "redan_flyttad";
          continue;
        }
        const h = kopplingenKlar ? [] : kopplingensHinder(koppling, fore, till, fran, till);
        if (h.length > 0) {
          u.status = "hinder";
          u.hinder = h;
          continue;
        }
        if (!opts.apply) {
          u.status = "halvgjord";
          continue;
        }
        iWix = true;
      } else {
        u.val = valnamnen(fore, fran);

        // ── Hindren ──
        const h = [...hinderFor(fore), ...kopplingensHinder(koppling, fore, fran, fran, till)];
        if (namn.filter((n) => n === fran).length > 1) h.push(`sidan har två val som heter ${fran}`);
        if (namn.includes(till)) h.push(`sidan har redan ett val som heter ${till}`);
        if (optionMed(fore, fran)?.optionRenderType !== RENDER) h.push("valet visas inte som text");
        if (!opts.tillbaka) {
          const annat = u.val.filter((v) => !arMattMedFleraLed(v));
          if (u.val.length === 0 || annat.length > 0) h.push(`inget rent mått med flera led: ${annat.join(" · ") || "sidan har inga val"}`);
        }
        const stavade = u.val.filter((v) => !iListan.includes(v) && iListan.some((x) => lika(x, v)));
        if (stavade.length > 0) h.push(`stavas annorlunda i listan ${till}: ${stavade.join(" · ")}`);
        const nya = u.val.filter((v) => !iListan.includes(v)).length;
        if (iListan.length + nya > WIX_MAX_CHOICES_PER_CUSTOMIZATION) {
          h.push(`listan ${till} har ${iListan.length} av ${WIX_MAX_CHOICES_PER_CUSTOMIZATION} val och sidan behöver ${nya} nya`);
        }
        if (h.length > 0) {
          u.status = "hinder";
          u.hinder = [...new Set(h)];
          continue;
        }
        if (!opts.apply) {
          u.status = "skulle_flyttas";
          continue;
        }

        const klockan = now();
        if (iSynkfonster(klockan) || iVevorSynkfonster(klockan)) {
          u.status = "hinder";
          u.hinder = ["synkfönstret är öppet — ingenting skrevs"];
          return stopp("synkfönstret öppnade under körningen; kör om resten efteråt", i);
        }

        // ── Wix ──
        if (skrivna > 0) await vanta(PAUS_MS);
        const kropp = byggVariantbildKropp(medNyttAxelnamn(fore, fran, till));
        const lagerFore = await lasLager(deps.wix, id);
        await deps.wix("PATCH", `/stores/v3/products-with-inventory/${encodeURIComponent(id)}`, kropp);
        iWix = true;
        skrivna++;

        // ☠️ Läs om tills revisionen gått fram: en läsning direkt efter en PATCH
        // kan visa produkten som den var före.
        let efter: Obj | null = null;
        for (let varv = 0; varv < OMLASNINGAR; varv++) {
          if (varv > 0) await vanta(OMLASNING_PAUS_MS);
          efter = await lasProdukt(deps.wix, id, VALORDNING_FALT);
          if (efter && Number(efter.revision) > Number(fore.revision)) break;
        }
        if (!efter || !(Number(efter.revision) > Number(fore.revision))) {
          u.status = "avvikelse";
          u.avvikelser = ["produkten gick inte att läsa om efter skrivningen (revisionen gick inte fram)"];
          return stopp(`${id}: ${u.avvikelser[0]}`, i);
        }
        const lagerEfter = await lasLager(deps.wix, id);
        const avvikelser = kontrollera(
          { produkt: utanAxelnsId(fore, fran), lager: lagerFore },
          { produkt: utanAxelnsId(efter, till), lager: lagerEfter },
          [],
        );
        if (avvikelser.length > 0) {
          u.status = "avvikelse";
          u.avvikelser = avvikelser;
          return stopp(`${id}: skrivningen ändrade mer än valets namn — körningen stannade, kopplingen skrevs inte`, i);
        }
        for (const v of u.val) if (!iListan.includes(v)) iListan.push(v);
        nu = efter;
      }

      // ── Kopplingen, på den färska raden ──
      if (!kopplingenKlar) {
        const farsk = await deps.lasKoppling(id);
        const h = kopplingensHinder(farsk, nu, till, fran, till);
        if (h.length > 0) {
          u.fel = `sidan är flyttad, men ${h.join("; ")} — kopplingen skrevs inte`;
          return stopp(`${id}: ${u.fel}`, i);
        }
        const nya = medNyNyckel(farsk!.variants, fran, till);
        if (!(await deps.skrivVarianter(id, nya))) {
          u.fel = "sidan är flyttad, men kopplingen fanns inte — kör om";
          return stopp(`${id}: ${u.fel}`, i);
        }
        // Ett svar utan fel är inget kvitto.
        const last = await deps.lasKoppling(id);
        if (!last || kopplingsavtryck(last.variants) !== kopplingsavtryck(nya)) {
          u.fel = "sidan är flyttad, men kopplingen läste inte tillbaka — kör om";
          return stopp(`${id}: ${u.fel}`, i);
        }
      }

      // ── Färgbildstabellen ──
      const karta = await bildradernasKarta(nu, till, deps.fargbilder);
      u.bildrader = Object.keys(karta).length > 0 ? await deps.fargbilder.bytValId(id, karta) : 0;
      u.status = "flyttad";
    } catch (e) {
      u.status = "fel";
      u.fel = `${iWix ? "sidan är flyttad i Wix, kör om för resten: " : ""}${String((e as Error)?.message ?? e).slice(0, 300)}`;
      return stopp(`${id}: ${u.fel}`, i);
    }
  }
  return { ok: true, apply: opts.apply, utfall, ejNadda: [] };
}
