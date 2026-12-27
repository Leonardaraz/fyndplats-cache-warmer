// Omsorteringen av befintliga sidor: valen i en storleks- eller antalsoption
// från minst till störst (Leonard 2026-12-09, "Ja fixa noggrant, inga buggar").
//
// VARFÖR. Butiken visar valen i den ordning Wix har dem. Sammanslagningarna la
// ett nytt värde SIST, och en katalogsökning 2026-12-09 hittade ett trettiotal
// publicerade sidor där största storleken eller antalet stod först. Motorn
// sorterar nu själv (sammanslagningarna och importen, `val-ordning.ts`). Det här
// rättar sidorna som redan finns.
//
// VAD SOM SKRIVS. Bara ordningen på valen i en option. Valobjekten är GET:ens,
// med sina id och kopplade bilder. Skrivningen är variantbildens beprövade
// recept (`byggVariantbildKropp`, kört på 566 publicerade produkter 2026-10-03):
// varianterna med valen angivna med NAMN, inget `inventoryItem`, `visible` och
// varukostnaden med. Ett recept med val-id (som sammanslagningens bildkoppling)
// kan nollställa variantens bild till huvudbilden när en vallista ändras
// (`variant-media.ts`, 2026-10-23). Med namn räknar Wix om den ur valens
// kopplade bilder, och den beror inte på valens ordning — bara på optionernas,
// och den rörs inte.
//
// ☠️ HELLRE ORÖRD ÄN FEL. En option sorteras bara när varje val går att läsa som
// ett mått eller ett antal (`val-ordning.ts`). Färgoptioner rörs aldrig. En sida
// där variantbilden redan avviker skrivs inte: skrivningen hade rättat bilden
// också, och då är det inte längre bara ordningen som ändras. Kör variantbild
// först.
//
// ☠️ KONTROLLEN EFTER ÄR HELA PRODUKTEN. Efter skrivningen läses produkten och
// lagret om, och allt jämförs med läget före: varje fält på produkten utom
// revisionen, tidsstämpeln och Wix händelseräknare, varje option och varje val (på val-id, med
// kopplade bilder), varje variant (id, SKU, pris, kostnad, synlighet, bild och
// valen som en mängd), och lagrets poster med revision. Den enda tillåtna
// skillnaden är valens ordning, och den ska vara exakt den planerade. Minsta
// avvikelse stoppar körningen: inget mer skrivs.
//
// ☠️ ALDRIG I ETT SYNKFÖNSTER: Aosoms :12–:29 var tredje timme, VEVOR-synkens
// minut 45–57. Prövas före varje skrivning.
//
// ☠️ SVARET BÄR ALDRIG EN KOSTNAD, EN SKU ELLER ETT ARTIKELNUMMER — det går till
// en publik Actions-logg. Bara produktens namn, optionernas namn och valens namn.

import type { WixAnrop } from "../polish/skrivplan";
import { iSynkfonster } from "./synkfonster";
import { iVevorSynkfonster } from "../vevor/sammanslagning";
import { FARGAXEL, ordnadeIndex } from "./val-ordning";
import {
  VARIANTBILD_FALT,
  bildId,
  byggVariantbildKropp,
  kanonisk,
  lagerAvtryck,
  lasLager,
  lasProdukt,
  optionerAv,
  variantbildLage,
  varianterAv,
  type LagerPost,
} from "./variant-media";

type Obj = Record<string, unknown>;

const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const lista = (v: unknown): Obj[] => (Array.isArray(v) ? (v as Obj[]).filter((x) => x && typeof x === "object") : []);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

/**
 * Läsningen före och efter: valens namn och varukostnaden (`VARIANTBILD_FALT`),
 * plus bilderna, beskrivningen och kategorierna, så att kontrollen efter ser
 * dem också.
 */
export const VALORDNING_FALT = `${VARIANTBILD_FALT}&fields=MEDIA_ITEMS_INFO&fields=PLAIN_DESCRIPTION&fields=DIRECT_CATEGORIES_INFO`;

/** Högst så här många produkter per körning. */
export const VALORDNING_MAX = 40;

/** Paus mellan två skrivna produkter (Wix edge-spärr, CLAUDE.md). */
const PAUS_MS = 1_000;
const OMLASNING_PAUS_MS = 1_500;
const OMLASNINGAR = 5;

export type AxelBeslut = "sorteras" | "redan_ratt" | "orord" | "farg";

export interface ValordningAxel {
  axel: string;
  fore: string[];
  /** Ordningen efteråt; bara när axeln sorteras. */
  efter?: string[];
  beslut: AxelBeslut;
}

export type ValordningStatus =
  | "sorterad" // skriven, läst om, bara ordningen ändrades
  | "skulle_sorteras" // planen: något sorteras
  | "redan_ratt" // allt som går att sortera står redan rätt
  | "inget_att_sortera" // ingen option går att läsa som mått eller antal
  | "hinder" // går inte att skriva säkert (skälet står i `hinder`)
  | "avvikelse" // skrivningen ändrade något mer än ordningen — STOPP
  | "fel"; // läsning eller skrivning föll — STOPP

export interface ValordningUtfall {
  productId: string;
  namn: string;
  synlig: boolean | null;
  status: ValordningStatus;
  axlar: ValordningAxel[];
  hinder?: string[];
  avvikelser?: string[];
  fel?: string;
}

export interface ValordningSvar {
  ok: boolean;
  apply: boolean;
  utfall: ValordningUtfall[];
  /** Varför körningen stannade före sista produkten. */
  stoppad?: string;
  /** Produkter som aldrig nåddes för att körningen stannade. */
  ejNadda: string[];
}

export interface ValordningDeps {
  wix: WixAnrop;
  now?: () => Date;
  vanta?: (ms: number) => Promise<void>;
}

function valAv(o: Obj): Obj[] {
  return lista(obj(o.choicesSettings).choices);
}

function namnAv(o: Obj): string[] {
  return valAv(o).map((c) => str(c.name));
}

/** Planen för en option. Rör ingenting. */
export function planeraAxel(o: Obj): ValordningAxel {
  const axel = str(o.name);
  const fore = namnAv(o);
  if (o.optionRenderType === "SWATCH_CHOICES" || FARGAXEL.test(axel)) return { axel, fore, beslut: "farg" };
  const idx = ordnadeIndex(axel, fore);
  if (!idx) return { axel, fore, beslut: "orord" };
  if (idx.every((v, i) => v === i)) return { axel, fore, beslut: "redan_ratt" };
  return { axel, fore, efter: idx.map((i) => fore[i]), beslut: "sorteras" };
}

/**
 * Skäl att inte skriva produkten, även om en option skulle sorteras. Tom lista =
 * den kan skrivas.
 */
export function hinderFor(p: Obj): string[] {
  const ut: string[] = [];
  if (typeof p.visible !== "boolean") ut.push("produktens synlighet går inte att läsa");
  if (!str(p.revision)) ut.push("produktens revision saknas");
  for (const o of optionerAv(p)) {
    const namn = namnAv(o);
    const idn = valAv(o).map((c) => str(c.choiceId));
    if (namn.some((n) => !n)) ut.push(`optionen ${str(o.name)} har ett val utan namn`);
    if (new Set(namn).size !== namn.length) ut.push(`optionen ${str(o.name)} har två val med samma namn`);
    if (idn.some((x) => !x) || new Set(idn).size !== idn.length) ut.push(`optionen ${str(o.name)} har val utan eget id`);
  }
  for (const v of varianterAv(p)) {
    for (const c of lista(v.choices)) {
      const n = obj(c.optionChoiceNames);
      if (!str(n.optionName) || !str(n.choiceName)) {
        ut.push("en variant saknar valens namn");
        break;
      }
    }
  }
  const lage = variantbildLage(p);
  if (lage.avvikande.length > 0) {
    ut.push(`variantbilden avviker redan på ${lage.avvikande.length} variant(er) — kör variantbild först`);
  }
  return [...new Set(ut)];
}

/** Optionerna med de planerade valen i ny ordning. Valobjekten är GET:ens, hela. */
export function omsorteradeOptioner(p: Obj, axlar: ValordningAxel[]): Obj[] {
  return optionerAv(p).map((o, i) => {
    const plan = axlar[i];
    if (!plan || plan.beslut !== "sorteras" || !plan.efter) return o;
    const val = valAv(o);
    const efter = plan.efter.map((n) => val.find((c) => str(c.name) === n));
    if (efter.some((c) => !c) || efter.length !== val.length) {
      throw new Error(`optionen ${plan.axel}: den planerade ordningen stämmer inte med valen`);
    }
    return {
      ...o,
      choicesSettings: { ...obj(o.choicesSettings), choices: efter as Obj[] },
    };
  });
}

// ── Kontrollen efter ─────────────────────────────────────────────────────

/**
 * Fälten på produkten som får ändras av en skrivning. `revision`,
 * `updatedDate` och `entityEventSequence` räknas upp av Wix vid varje
 * skrivning (det sista mätt 2026-12-09 på kakelskäraren ce4a4e15: 44 → 45,
 * allt annat lika). Optionerna och varianterna kontrolleras för sig nedan.
 */
const UTANFOR_KONTROLLEN = new Set(["revision", "updatedDate", "entityEventSequence", "options", "variantsInfo"]);

/**
 * Ett fält på varianten att jämföra. Ett saknat `physicalProperties` är ett
 * tomt: receptet skickar `physicalProperties ?? {}` (`byggVariantbildKropp`), och
 * Wix svarar sedan med `{}` där fältet saknades förut. Mätt 2026-12-09 på
 * VEVOR-utkastet ed5bc697: fyra varianter utan fältet fick `{}`, och inget
 * annat ändrades. Ett tomt objekt och inget objekt betyder samma sak: ingen
 * vikt och inga mått. Har fältet ett innehåll jämförs det som vanligt.
 */
function variantFalt(v: Obj, k: string): unknown {
  if (k === "physicalProperties" && v[k] === undefined) return {};
  return v[k];
}

/** Valen i en variant som en mängd: ordningen läggs om med flit (färgen först). */
function variantensVal(v: Obj): string[] {
  return lista(v.choices).map((c) => kanonisk(c)).sort();
}

/**
 * Allt som skiljer `efter` från `fore`, utöver den planerade ordningen.
 * Tom lista = bara ordningen ändrades, och den är exakt den planerade.
 */
export function kontrollera(
  fore: { produkt: Obj; lager: LagerPost[] },
  efter: { produkt: Obj; lager: LagerPost[] },
  axlar: ValordningAxel[],
): string[] {
  const ut: string[] = [];
  const a = fore.produkt;
  const b = efter.produkt;

  // Produkten: varje fält utom revisionen, tidsstämpeln, optionerna och varianterna.
  const nycklar = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of [...nycklar].sort()) {
    if (UTANFOR_KONTROLLEN.has(k)) continue;
    if (kanonisk(a[k]) !== kanonisk(b[k])) ut.push(`produktens ${k} ändrades`);
  }

  // Optionerna: samma optioner i samma ordning, samma val (på id, hela objektet),
  // och valens ordning exakt den planerade.
  const oa = optionerAv(a);
  const ob = optionerAv(b);
  if (oa.length !== ob.length) {
    ut.push(`antalet optioner ändrades (${oa.length} → ${ob.length})`);
  } else {
    for (let i = 0; i < oa.length; i++) {
      const namn = str(oa[i].name) || `#${i + 1}`;
      const utanVal = (o: Obj) => ({ ...o, choicesSettings: { ...obj(o.choicesSettings), choices: undefined } });
      if (kanonisk(utanVal(oa[i])) !== kanonisk(utanVal(ob[i]))) ut.push(`optionen ${namn} ändrades (namn, id eller visning)`);
      const perId = (o: Obj) => valAv(o).map((c) => `${str(c.choiceId)}=${kanonisk(c)}`).sort();
      if (kanonisk(perId(oa[i])) !== kanonisk(perId(ob[i]))) ut.push(`valen i ${namn} ändrades (id, namn eller kopplade bilder)`);
      const plan = axlar[i];
      const vantad = plan?.beslut === "sorteras" && plan.efter ? plan.efter : namnAv(oa[i]);
      if (kanonisk(namnAv(ob[i])) !== kanonisk(vantad)) {
        ut.push(`valen i ${namn} står i fel ordning: ${namnAv(ob[i]).join(" · ")}`);
      }
    }
  }

  // varianterna: samma id, och varje fält lika — valen som en mängd.
  const viA = obj(a.variantsInfo);
  const viB = obj(b.variantsInfo);
  if (kanonisk({ ...viA, variants: undefined }) !== kanonisk({ ...viB, variants: undefined })) {
    ut.push("variantsInfo ändrades utanför varianterna");
  }
  const va = varianterAv(a);
  const vb = varianterAv(b);
  const idA = va.map((v) => str(v.id)).sort();
  const idB = vb.map((v) => str(v.id)).sort();
  if (kanonisk(idA) !== kanonisk(idB)) {
    ut.push(`variant-id ändrades (${va.length} → ${vb.length} varianter)`);
  } else {
    for (const v of va) {
      const w = vb.find((x) => str(x.id) === str(v.id))!;
      const kort = str(v.id).slice(0, 8);
      if (kanonisk(variantensVal(v)) !== kanonisk(variantensVal(w))) ut.push(`variant ${kort}: valen ändrades`);
      if (bildId(v.media) !== bildId(w.media)) ut.push(`variant ${kort}: bilden ändrades`);
      const nycklarV = new Set([...Object.keys(v), ...Object.keys(w)]);
      for (const k of [...nycklarV].sort()) {
        if (k === "choices" || k === "media") continue;
        // Fältets NAMN, aldrig värdet: SKU och kostnad får inte nå loggen.
        if (kanonisk(variantFalt(v, k)) !== kanonisk(variantFalt(w, k))) ut.push(`variant ${kort}: ${k} ändrades`);
      }
    }
  }

  // Lagret: varje post med antal, spårning, status och revision.
  if (kanonisk(lagerAvtryck(fore.lager)) !== kanonisk(lagerAvtryck(efter.lager))) {
    ut.push("lagret (antal, spårning, status eller revision) ändrades");
  }
  return ut;
}

// ── Körningen ────────────────────────────────────────────────────────────

function sammanfatta(axlar: ValordningAxel[]): ValordningStatus {
  if (axlar.some((x) => x.beslut === "sorteras")) return "skulle_sorteras";
  if (axlar.some((x) => x.beslut === "redan_ratt")) return "redan_ratt";
  return "inget_att_sortera";
}

/**
 * Planerar och (med `apply`) sorterar om valen på produkterna, en i taget.
 * Stannar vid första fel eller avvikelse: resten lämnas orörda och listas i
 * `ejNadda`. Kastar aldrig.
 */
export async function korValordning(
  ids: string[],
  deps: ValordningDeps,
  opts: { apply: boolean },
): Promise<ValordningSvar> {
  const now = deps.now ?? (() => new Date());
  const vanta = deps.vanta ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const unika = [...new Set(ids.map((x) => x.trim()).filter(Boolean))];
  const utfall: ValordningUtfall[] = [];
  let skrivna = 0;
  const stopp = (skal: string, i: number): ValordningSvar => ({
    ok: false,
    apply: opts.apply,
    utfall,
    stoppad: skal,
    ejNadda: unika.slice(i + 1),
  });

  for (let i = 0; i < unika.length; i++) {
    const id = unika[i];
    const u: ValordningUtfall = { productId: id, namn: "", synlig: null, status: "fel", axlar: [] };
    utfall.push(u);
    let skrivet = false;
    try {
      const fore = await lasProdukt(deps.wix, id, VALORDNING_FALT);
      if (!fore) {
        u.fel = "produkten gick inte att läsa";
        return stopp(`${id}: ${u.fel}`, i);
      }
      u.namn = str(fore.name);
      u.synlig = typeof fore.visible === "boolean" ? fore.visible : null;
      u.axlar = optionerAv(fore).map(planeraAxel);
      u.status = sammanfatta(u.axlar);
      if (u.status !== "skulle_sorteras") continue;

      const hinder = hinderFor(fore);
      if (hinder.length > 0) {
        u.status = "hinder";
        u.hinder = hinder;
        continue;
      }
      if (!opts.apply) continue;

      const nu = now();
      if (iSynkfonster(nu) || iVevorSynkfonster(nu)) {
        u.status = "hinder";
        u.hinder = ["synkfönstret är öppet — ingenting skrevs"];
        return stopp("synkfönstret öppnade under körningen; kör om resten efteråt", i);
      }

      if (skrivna > 0) await vanta(PAUS_MS);
      const optioner = omsorteradeOptioner(fore, u.axlar);
      const kropp = byggVariantbildKropp({ ...fore, options: optioner });
      const lagerFore = await lasLager(deps.wix, id);
      await deps.wix("PATCH", `/stores/v3/products-with-inventory/${encodeURIComponent(id)}`, kropp);
      skrivet = true;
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
      const avvikelser = kontrollera({ produkt: fore, lager: lagerFore }, { produkt: efter, lager: lagerEfter }, u.axlar);
      if (avvikelser.length > 0) {
        u.status = "avvikelse";
        u.avvikelser = avvikelser;
        return stopp(`${id}: skrivningen ändrade mer än ordningen — körningen stannade`, i);
      }
      u.status = "sorterad";
    } catch (e) {
      u.status = "fel";
      u.fel = `${skrivet ? "efter skrivningen: " : ""}${String((e as Error)?.message ?? e).slice(0, 300)}`;
      return stopp(`${id}: ${u.fel}`, i);
    }
  }
  return { ok: true, apply: opts.apply, utfall, ejNadda: [] };
}
