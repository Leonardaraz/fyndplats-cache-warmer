// Byt namn på ETT val i en option på en publicerad produkt ("1 kärl" → "2 kärl"), 2026-11-29.
//
// Varför det här finns: sammanslagningen (lib/aosom/sammanslagning.ts) sätter givarens val när en variant
// läggs till, men inget kan ändra ett valnamn efteråt. Sidan med odlingskärl fick en storlek som hette
// "1 kärl" fast givarens utkast säljer ett set om två, så en kund som valde "1 kärl" fick två. Poleringens
// skrivplan rör text, bilder, kategorier och SKU, aldrig optionerna.
//
// ☠️ BARA NAMNET ÄNDRAS. Valets id (`choiceId`) står kvar, och därmed varianternas koppling, variantbilden och
// färgbilderna, som alla pekar på id:t och inte på namnet. Skrivningen skickar produktens egna `options`
// ordagrant ur GET:en med exakt ett namn utbytt (samma round-trip-princip som lib/wix/v3-products.ts), och
// återläsningen jämför ALLT annat före och efter: variantlistan, SKU, pris, synlighet, bildkopplingar, galleriet
// och lagret. Ändras något annat är det en avvikelse och körningen rapporterar fel.
//
// ☠️ MAPPNINGEN BÄR VALNAMNET. `variants[].choices` i mappningen (axel → valnamn) används för att para ihop en
// orderrads val med en artikel (lib/aosom/artiklar.ts, `sammaVal`). Byts bara Wix får nya ordrar det nya namnet
// medan mappningen säger det gamla, och orderns artikel går inte att avgöra. Därför sparas mappningen om efter
// en verifierad Wix-skrivning, och en omkörning efter en avbruten körning lagar bara mappningen.
//
// ☠️ `visible` SKICKAS ALLTID TILLBAKA OFÖRÄNDRAD. Wix behandlar vissa skrivningar som en publicering, och en
// produkt vars synlighet vi inte läst ska aldrig få den ändrad som bieffekt.
//
// ☠️ SVARET GÅR TILL EN PUBLIK ACTIONS-LOGG. Det bär Wix-id, räknare och valnamnen (butikens egen publika text),
// aldrig artikelnummer, priser eller kostnader. Ett nytt namn med artikelnummerform vägras.

import { artikelnummerformer, felText, produktAv, type Obj, type WixAnrop } from "../polish/skrivplan";
import type { ProductMappingRecord } from "../store";

export const MAX_VALNAMN = 50;
const WIX_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// Värden som ändå inte får ligga i ett valnamn: styrtecken. Tabb och radbrytning har ingen plats i en etikett.
// eslint-disable-next-line no-control-regex
const STYRTECKEN = /[\u0000-\u001f\u007f]/;

const FALT = "fields=VARIANT_OPTION_CHOICE_NAMES&fields=MEDIA_ITEMS_INFO";

export interface BytValnamnInput {
  produktId: string;
  option: string;
  fran: string;
  till: string;
  torr: boolean;
}

export interface BytValnamnDeps {
  wix: WixAnrop;
  getMapping: (wixProductId: string) => Promise<ProductMappingRecord | null>;
  saveMapping: (m: ProductMappingRecord) => Promise<void>;
  /** Pausen mellan återläsningarna. Testerna sätter en tom. */
  vanta?: (ms: number) => Promise<void>;
}

export interface BytValnamnPlan {
  /** `bytt` = Wix har redan det nya namnet och bara mappningen återstår. */
  tillstand: "byt" | "redan_bytt";
  optionId: string;
  choiceId: string;
  /** Varianter på sidan som bär valet. */
  varianter: number;
  /** Varianter i mappningen som bär det gamla namnet. */
  mappningsvarianter: number;
  harMappning: boolean;
}

export interface BytValnamnSvar {
  ok: boolean;
  /** Kort kod när planen vägrades: ingenting skrevs. */
  hinder?: string;
  /** Förklaring till hindret eller felet (publik text, utan artikelnummer). */
  skal?: string;
  plan?: BytValnamnPlan;
  steg: string[];
  /** Det som skiljde före och efter och inte skulle göra det. */
  avvikelser?: string[];
}

const lika = (a: unknown, b: unknown) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();
const arObj = (x: unknown): x is Obj => !!x && typeof x === "object" && !Array.isArray(x);
const lista = (x: unknown): Obj[] => (Array.isArray(x) ? x.filter(arObj) : []);

/** Indata som inte går att lita på. Returnerar ett skäl, eller null när allt är rimligt. */
export function valideraInput(i: BytValnamnInput): string | null {
  if (!WIX_ID.test(i.produktId)) return "produkt ska vara ett Wix-produkt-id (uuid)";
  for (const [namn, v] of [["option", i.option], ["fran", i.fran], ["till", i.till]] as const) {
    const t = v.trim();
    if (!t) return `${namn} får inte vara tomt`;
    if (t !== v) return `${namn} har blanksteg i början eller slutet`;
    if (t.length > MAX_VALNAMN) return `${namn} är längre än ${MAX_VALNAMN} tecken`;
    if (STYRTECKEN.test(t)) return `${namn} innehåller styrtecken`;
  }
  if (i.fran === i.till) return "fran och till är samma namn";
  if (artikelnummerformer(i.till) > 0) return "till har artikelnummerform: ett valnamn syns för kunden och får inte bära ett nummer av den typen";
  return null;
}

function optionerAv(p: Obj): Obj[] {
  return lista(p.options);
}

function valAv(o: Obj): Obj[] {
  return lista((o.choicesSettings as Obj | undefined)?.choices);
}

/** Varianter vars val pekar på (optionId, choiceId). */
function variantAvVal(p: Obj, optionId: string, choiceId: string): Obj[] {
  const v = lista((p.variantsInfo as Obj | undefined)?.variants);
  return v.filter((x) => lista(x.choices).some((c) => {
    const ids = c.optionChoiceIds as Obj | undefined;
    return ids?.optionId === optionId && ids?.choiceId === choiceId;
  }));
}

/** Mappningens varianter som bär `fran` på axeln `option`. Axelnamnet jämförs utan hänsyn till versaler. */
function mappningsTraffar(m: ProductMappingRecord | null, option: string, fran: string): { index: number; nyckel: string }[] {
  if (!m) return [];
  const ut: { index: number; nyckel: string }[] = [];
  (m.variants ?? []).forEach((v, index) => {
    const nyckel = Object.keys(v.choices ?? {}).find((k) => lika(k, option));
    if (nyckel && String((v.choices ?? {})[nyckel] ?? "").trim() === fran) ut.push({ index, nyckel });
  });
  return ut;
}

type Planerat = { hinder: string; skal: string } | { plan: BytValnamnPlan; nyaOptions: Obj[] };

/** Ren planering ur produktens GET. Skriver ingenting och rör inte indata. */
export function planera(produkt: Obj, input: BytValnamnInput, mappning: ProductMappingRecord | null): Planerat {
  const optioner = optionerAv(produkt);
  const o = optioner.find((x) => lika(x.name, input.option));
  if (!o) {
    return { hinder: "option_saknas", skal: `sidan har ingen option som heter ${input.option} (finns: ${optioner.map((x) => String(x.name ?? "")).join(", ") || "inga"})` };
  }
  const val = valAv(o);
  const optionId = String(o.id ?? "");
  const mal = val.find((c) => String(c.name ?? "").trim() === input.fran);
  const nytt = val.find((c) => String(c.name ?? "").trim() === input.till);

  if (!mal) {
    if (nytt) {
      // Wix har redan det nya namnet: en tidigare körning föll efter Wix-skrivningen. Bara mappningen återstår.
      const choiceId = String(nytt.choiceId ?? "");
      const m = mappningsTraffar(mappning, input.option, input.fran);
      return {
        plan: {
          tillstand: "redan_bytt",
          optionId,
          choiceId,
          varianter: variantAvVal(produkt, optionId, choiceId).length,
          mappningsvarianter: m.length,
          harMappning: !!mappning,
        },
        nyaOptions: [],
      };
    }
    return { hinder: "valet_saknas", skal: `valet ${input.fran} finns inte på ${input.option} (finns: ${val.map((c) => String(c.name ?? "")).join(", ") || "inga"})` };
  }
  if (nytt || val.some((c) => c !== mal && lika(c.name, input.till))) {
    return { hinder: "valet_finns_redan", skal: `${input.option} har redan ett val som heter ${input.till}: bytet hade gett två lika val` };
  }
  const choiceId = String(mal.choiceId ?? "");
  if (!optionId || !choiceId) return { hinder: "saknar_id", skal: "optionen eller valet saknar id i svaret" };

  const nyaOptions = structuredClone(optioner);
  const nyOption = nyaOptions.find((x) => lika(x.name, input.option))!;
  const nyttVal = valAv(nyOption).find((c) => String(c.choiceId ?? "") === choiceId)!;
  nyttVal.name = input.till;

  return {
    plan: {
      tillstand: "byt",
      optionId,
      choiceId,
      varianter: variantAvVal(produkt, optionId, choiceId).length,
      mappningsvarianter: mappningsTraffar(mappning, input.option, input.fran).length,
      harMappning: !!mappning,
    },
    nyaOptions,
  };
}

/** Allt som ska vara oförändrat per variant, som en jämförbar sträng. */
function variantAvtryck(v: Obj): string {
  const val = lista(v.choices).map((c) => {
    const ids = c.optionChoiceIds as Obj | undefined;
    return `${String(ids?.optionId ?? "")}:${String(ids?.choiceId ?? "")}`;
  }).sort();
  const pris = ((v.price as Obj | undefined)?.actualPrice as Obj | undefined)?.amount;
  const jamfor = ((v.price as Obj | undefined)?.compareAtPrice as Obj | undefined)?.amount;
  const bild = (v.media as Obj | undefined)?.id ?? (((v.media as Obj | undefined)?.image as Obj | undefined)?.id);
  return JSON.stringify([String(v.id ?? ""), String(v.sku ?? ""), v.visible !== false, val, String(pris ?? ""), String(jamfor ?? ""), String(bild ?? "")]);
}

function valAvtryck(c: Obj, medNamn: boolean): string {
  const lank = lista(c.linkedMedia).map((m) => String(m.id ?? (m.image as Obj | undefined)?.id ?? (m.image as Obj | undefined)?.url ?? ""));
  return JSON.stringify([String(c.choiceId ?? ""), medNamn ? String(c.name ?? "") : "", String(c.type ?? ""), lank]);
}

function galleriAvtryck(p: Obj): string {
  const items = lista(((p.media as Obj | undefined)?.itemsInfo as Obj | undefined)?.items);
  return JSON.stringify(items.map((m) => String(m.id ?? m.url ?? "")));
}

/**
 * Jämför produkten före och efter: exakt ett valnamn ska ha ändrats. Returnerar avvikelserna (tom lista = rent).
 */
export function kontrolleraEfter(
  fore: Obj,
  efter: Obj,
  plan: BytValnamnPlan,
  input: BytValnamnInput,
  lagerFore: Map<string, number>,
  lagerEfter: Map<string, number>,
): string[] {
  const avv: string[] = [];
  const oFore = optionerAv(fore);
  const oEfter = optionerAv(efter);
  if (oFore.length !== oEfter.length) avv.push(`antalet optioner ${oFore.length} → ${oEfter.length}`);
  oFore.forEach((o, i) => {
    const e = oEfter[i];
    if (!e) return;
    if (String(o.id ?? "") !== String(e.id ?? "") || String(o.name ?? "") !== String(e.name ?? "")) avv.push(`option ${i + 1}: id eller namn ändrades`);
    const vf = valAv(o);
    const ve = valAv(e);
    if (vf.length !== ve.length) avv.push(`option ${i + 1}: antalet val ${vf.length} → ${ve.length}`);
    vf.forEach((c, j) => {
      const x = ve.find((y) => String(y.choiceId ?? "") === String(c.choiceId ?? "")) ?? ve[j];
      if (!x) {
        avv.push(`option ${i + 1}: valet på plats ${j + 1} försvann`);
        return;
      }
      const ar = String(c.choiceId ?? "") === plan.choiceId;
      if (valAvtryck(c, !ar) !== valAvtryck(x, !ar)) avv.push(`option ${i + 1}: val ${j + 1} ändrades utöver namnet (id, typ eller bildkoppling)`);
      if (ar && String(x.name ?? "").trim() !== input.till) avv.push(`valet har inte fått namnet ${input.till}`);
    });
  });

  const vFore = lista((fore.variantsInfo as Obj | undefined)?.variants);
  const vEfter = lista((efter.variantsInfo as Obj | undefined)?.variants);
  if (vFore.length !== vEfter.length) avv.push(`antalet varianter ${vFore.length} → ${vEfter.length}`);
  const efterPerId = new Map(vEfter.map((v) => [String(v.id ?? ""), v]));
  for (const v of vFore) {
    const e = efterPerId.get(String(v.id ?? ""));
    if (!e) {
      avv.push("en variant försvann");
      continue;
    }
    if (variantAvtryck(v) !== variantAvtryck(e)) avv.push("en variant ändrades (SKU, pris, synlighet, val eller bild)");
    // Det nya namnet ska synas på varianterna som bär valet.
    if (variantAvVal(fore, plan.optionId, plan.choiceId).some((x) => String(x.id ?? "") === String(v.id ?? ""))) {
      const namn = lista(e.choices).map((c) => String((c.optionChoiceNames as Obj | undefined)?.choiceName ?? ""));
      if (namn.length && !namn.some((n) => n.trim() === input.till)) avv.push("en variant visar inte det nya valnamnet");
    }
  }

  if (fore.visible !== efter.visible) avv.push("produktens synlighet ändrades");
  if (galleriAvtryck(fore) !== galleriAvtryck(efter)) avv.push("galleriet ändrades");

  const ider = new Set([...lagerFore.keys(), ...lagerEfter.keys()]);
  for (const id of ider) {
    if (lagerFore.get(id) !== lagerEfter.get(id)) {
      avv.push("lagret ändrades under körningen");
      break;
    }
  }
  return avv;
}

async function lasProdukt(wix: WixAnrop, id: string): Promise<Obj | null> {
  try {
    return produktAv(await wix("GET", `/stores/v3/products/${encodeURIComponent(id)}?${FALT}`));
  } catch (e) {
    if (/Wix 404/.test(String((e as Error)?.message ?? e))) return null;
    throw e;
  }
}

async function lasLager(wix: WixAnrop, id: string): Promise<Map<string, number>> {
  const svar = (await wix("POST", "/stores/v3/inventory-items/query", {
    query: { filter: { productId: id } },
  })) as { inventoryItems?: { id?: string; variantId?: string; quantity?: number }[] };
  const ut = new Map<string, number>();
  for (const x of svar.inventoryItems ?? []) ut.set(String(x.variantId ?? x.id ?? ""), Number(x.quantity ?? 0));
  return ut;
}

function svar(ok: boolean, steg: string[], extra: Partial<BytValnamnSvar> = {}): BytValnamnSvar {
  return { ok, steg, ...extra };
}

/** Sparar mappningen med det nya namnet och läser tillbaka den. Returnerar ett felskäl, eller null. */
async function sparaMappning(input: BytValnamnInput, deps: BytValnamnDeps, steg: string[]): Promise<string | null> {
  const m = await deps.getMapping(input.produktId);
  if (!m) {
    steg.push("mappning: ingen rad (inte en leverantörssida)");
    return null;
  }
  const traffar = mappningsTraffar(m, input.option, input.fran);
  if (traffar.length === 0) {
    steg.push("mappning: inga varianter bär det gamla namnet (redan rätt, eller valet saknas där)");
    return null;
  }
  const ny: ProductMappingRecord = {
    ...m,
    variants: (m.variants ?? []).map((v, i) => {
      const t = traffar.find((x) => x.index === i);
      return t ? { ...v, choices: { ...(v.choices ?? {}), [t.nyckel]: input.till } } : v;
    }),
  };
  await deps.saveMapping(ny);
  const efter = await deps.getMapping(input.produktId);
  const kvarGamla = mappningsTraffar(efter, input.option, input.fran).length;
  const nya = mappningsTraffar(efter, input.option, input.till).length;
  if (kvarGamla !== 0 || nya !== traffar.length) {
    return `mappningen läste inte tillbaka rätt (${nya} av ${traffar.length} varianter har det nya namnet, ${kvarGamla} har kvar det gamla)`;
  }
  steg.push(`mappning: ${traffar.length} varianter bär nu det nya namnet (återläst)`);
  return null;
}

export async function bytValnamn(input: BytValnamnInput, deps: BytValnamnDeps): Promise<BytValnamnSvar> {
  const steg: string[] = [];
  const vanta = deps.vanta ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  const ogiltigt = valideraInput(input);
  if (ogiltigt) return svar(false, steg, { hinder: "ogiltig_indata", skal: ogiltigt });

  let fore: Obj | null;
  let lagerFore: Map<string, number>;
  let mappning: ProductMappingRecord | null;
  try {
    [fore, lagerFore, mappning] = await Promise.all([
      lasProdukt(deps.wix, input.produktId),
      lasLager(deps.wix, input.produktId),
      deps.getMapping(input.produktId),
    ]);
  } catch (e) {
    return svar(false, steg, { hinder: "lasning_foll", skal: felText(e) });
  }
  if (!fore) return svar(false, steg, { hinder: "produkten_saknas", skal: "Wix hittar ingen produkt med det id:t" });

  const p = planera(fore, input, mappning);
  if ("hinder" in p) return svar(false, steg, { hinder: p.hinder, skal: p.skal });
  const { plan } = p;
  steg.push(`plan: ${plan.tillstand === "byt" ? "byt namnet i Wix" : "Wix har redan det nya namnet, bara mappningen återstår"}; ${plan.varianter} varianter bär valet, ${plan.mappningsvarianter} i mappningen`);

  if (input.torr) {
    steg.push("torrkörning: ingenting skrevs");
    return svar(true, steg, { plan });
  }

  if (plan.tillstand === "byt") {
    const bevaraSynlighet = typeof fore.visible === "boolean";
    try {
      await deps.wix("PATCH", `/stores/v3/products/${encodeURIComponent(input.produktId)}`, {
        product: {
          revision: fore.revision,
          options: p.nyaOptions,
          ...(bevaraSynlighet ? { visible: fore.visible } : {}),
        },
        fieldMask: { paths: ["options", ...(bevaraSynlighet ? ["visible"] : [])] },
      });
    } catch (e) {
      return svar(false, steg, { hinder: "skrivning_foll", skal: felText(e), plan });
    }
    steg.push("wix: namnet skrivet");

    // Läsningen kan släpa efter skrivningen: vänta in det nya namnet.
    let efter: Obj | null = null;
    for (const paus of [0, 1500, 3000, 6000]) {
      if (paus) await vanta(paus);
      try {
        efter = await lasProdukt(deps.wix, input.produktId);
      } catch {
        efter = null;
      }
      const o = efter ? optionerAv(efter).find((x) => lika(x.name, input.option)) : undefined;
      if (o && valAv(o).some((c) => String(c.choiceId ?? "") === plan.choiceId && String(c.name ?? "").trim() === input.till)) break;
      efter = null;
    }
    if (!efter) {
      return svar(false, steg, { hinder: "aterlasning_foll", skal: "det nya namnet syntes inte vid återläsningen — kontrollera sidan och kör om (en omkörning lagar bara mappningen)", plan });
    }
    let lagerEfter: Map<string, number>;
    try {
      lagerEfter = await lasLager(deps.wix, input.produktId);
    } catch (e) {
      return svar(false, steg, { hinder: "aterlasning_foll", skal: felText(e), plan });
    }
    const avvikelser = kontrolleraEfter(fore, efter, plan, input, lagerFore, lagerEfter);
    if (avvikelser.length) {
      return svar(false, steg, { hinder: "avvikelse", skal: "något annat än valnamnet ändrades", plan, avvikelser });
    }
    steg.push(`återläst: ${plan.varianter} varianter, valet har namnet ${input.till}, allt annat oförändrat`);
  }

  try {
    const fel = await sparaMappning(input, deps, steg);
    if (fel) return svar(false, steg, { hinder: "mappning_foll", skal: `Wix är bytt men ${fel}. Kör om: en omkörning lagar bara mappningen.`, plan });
  } catch (e) {
    return svar(false, steg, { hinder: "mappning_foll", skal: `Wix är bytt men mappningen sparades inte: ${felText(e)}. Kör om: en omkörning lagar bara mappningen.`, plan });
  }
  return svar(true, steg, { plan });
}
