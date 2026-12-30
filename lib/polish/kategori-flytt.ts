// Flyttar många varor mellan butikens kategorier i en runda (Leonard 2026-12-30:
// "full audit på vår kategoristruktur").
//
// Runda S17 och S19 skapade nya kategorier med en handbyggd funktion till Wix. Det
// räckte till några hundra varor som bara skulle läggas till. Runda S20 rör 3 381
// varor: 3 781 nya länkar och 1 669 som ska bort. Det här är den egna åtgärden,
// med planen i en fil i grenen (tools/polish-assets/<runda>/flytt.json).
//
// Sju egenskaper som inte ska tas bort:
//
// 1. ☠️ STEGEN GÅR I ORDNING: skapa, till, [butikens deploy], bort, dolj. `bort`
//    vägrar medan en enda ny länk i planen saknas. Togs de gamla bort först stod
//    varan utan kategori, och butiken visade en sida utan den.
// 2. ☠️ Ingen vara får bli utan synlig underkategori. Det prövas för ALLA varor före
//    första skrivningen.
// 3. ☠️ Skarpt läge kräver `bekrafta` = torrkörningens antal.
// 4. ☠️ `verifiera` läser tillbaka varje vara. Ett svar utan fel är inget kvitto.
// 5. Kategorier anges med SÖKVÄG, som i lib/polish/kategori-bort.ts.
// 6. Varje steg går att köra om. Det skriver bara det som saknas, så en körning som
//    tog slut på tiden fortsätter där den slutade.
// 7. `vand(plan)` är vägen tillbaka. Planen räknas ur butikens läge samma dag: `till`
//    är bara länkar som inte fanns och `bort` bara länkar som fanns, så den vända
//    planen ger exakt det gamla läget.
//
// Bara kategorilänkar, nya kategorier och kategoriers synlighet. Ingen
// produkt-PATCH, så pris, lager, bilder, val och adress kan inte ändras.
//
// ☠️ SVARET GÅR TILL EN PUBLIK LOGG. Det bär kort-id, kategorinamn, utfall och antal.

import { iVevorSynkfonster, VEVOR_SYNK_FRAN_MIN } from "@/lib/vevor/sammanslagning";
import { KATEGORITRAD, kopplaTillKategori, type KategoriNod, lasKategoritradet, taBortFranKategori } from "@/lib/wix/kategoritrad";
import { iSynkfonster, nastaFonsterStart } from "@/lib/wix/synkfonster";
import { asciiSlug } from "@/lib/kategorikoll/adress";
import { sokvagar } from "./kategori-bort";
import { artikelnummerformer, felText, type Obj, RUNDA, strang, UUID, type WixAnrop } from "./skrivplan";

export const FLYTT_STEG = ["skapa", "visa", "till", "bort", "dolj"] as const;
export type FlyttSteg = (typeof FLYTT_STEG)[number];
export const FLYTT_LAGEN = ["torr", "skriv", "verifiera"] as const;
export type FlyttLage = (typeof FLYTT_LAGEN)[number];

export interface FlyttPlan {
  namn: string;
  /** Kategorierna som ska skapas: "Möbler > Barstolar". */
  skapa: { sokvag: string; beskrivning: string }[];
  /** Kategorins sökväg → varorna som ska in. */
  till: Record<string, string[]>;
  /** Kategorins sökväg → varorna som ska ut. */
  bort: Record<string, string[]>;
  /** Kategorier som döljs när de är tomma. */
  dolj: string[];
  /** Kategorier som visas igen. Används av vägen tillbaka. */
  visa: string[];
}

export interface FlyttUtfall {
  ok: boolean;
  /** Det som skrivs (skriv) eller skulle skrivas (torr). Ange det i `bekrafta`. */
  attSkriva: number;
  /** Redan på plats. */
  redan: number;
  /** Varor i planen som inte längre finns i butiken. */
  hoppade: number;
  /** Ogjort när tiden tog slut. */
  kvar: number;
  sammanfattning: string;
  avbrutet?: string;
  /** Bara raderna som inte gick, högst 60. */
  rader: { kort?: string; kat?: string; ok: false; fel: string }[];
}

export interface FlyttVal {
  steg: FlyttSteg;
  lage: FlyttLage;
  bekrafta: number | null;
  nu?: () => Date;
  /** Vägen tillbaka: en vara får då stå kvar i bara sin avdelning, som före rundan. */
  tillbaka?: boolean;
  /** Hur länge skrivningen får hålla på. Funktionen dör efter 300 s. */
  budgetMs?: number;
  /** Så många varor får ha försvunnit sedan planen gjordes. */
  maxHoppade?: number;
}

const SEPARATOR = " > ";
const PER_FRAGA = 100;
const MAX_RADER = 60;
/** En vara kan slås ihop med en annan eller döljas av en annan chatt under kvällen. */
const HOPPADE_ANDEL = 0.02;

// ── planen ──────────────────────────────────────────────────────────────────

export function valideraFlyttPlan(x: unknown): { plan: FlyttPlan } | { fel: string[] } {
  if (typeof x !== "object" || x === null || Array.isArray(x)) return { fel: ["planen måste vara ett objekt"] };
  const p = x as Record<string, unknown>;
  const fel: string[] = [];
  if (!strang(p.namn, 60) || !RUNDA.test(p.namn)) fel.push("namn saknas eller har fel form");

  const sokvag = (s: unknown, var_: string): s is string => {
    if (!strang(s, 120) || s !== s.trim()) {
      fel.push(`${var_}: sökvägen saknas eller har fel form`);
      return false;
    }
    if (artikelnummerformer(s) > 0) fel.push(`${var_}: sökvägen har artikelnummerform`);
    return true;
  };

  const skapa = Array.isArray(p.skapa) ? (p.skapa as Record<string, unknown>[]) : [];
  if (!Array.isArray(p.skapa)) fel.push("skapa ska vara en lista");
  skapa.forEach((k, i) => {
    if (!sokvag(k?.sokvag, `skapa ${i + 1}`)) return;
    if (k.sokvag.split(SEPARATOR).length !== 2) fel.push(`skapa ${i + 1}: ange avdelning och namn ("Möbler > Barstolar")`);
    if (!strang(k.beskrivning, 600) || artikelnummerformer(k.beskrivning) > 0) fel.push(`skapa ${i + 1}: beskrivningen saknas eller har fel form`);
  });

  const lankar = (nyckel: "till" | "bort"): Map<string, Set<string>> => {
    const ut = new Map<string, Set<string>>();
    const v = p[nyckel];
    if (typeof v !== "object" || v === null || Array.isArray(v)) {
      fel.push(`${nyckel} ska vara ett objekt`);
      return ut;
    }
    for (const [s, ids] of Object.entries(v)) {
      if (!sokvag(s, nyckel)) continue;
      if (!Array.isArray(ids) || ids.length === 0) {
        fel.push(`${nyckel} ${s}: varorna saknas`);
        continue;
      }
      const sedda = new Set<string>();
      for (const i of ids) {
        if (typeof i !== "string" || !UUID.test(i)) fel.push(`${nyckel} ${s}: ett id är inget uuid`);
        else if (sedda.has(i)) fel.push(`${nyckel} ${s}: ${i.slice(0, 8)} står två gånger`);
        else sedda.add(i);
      }
      ut.set(s, sedda);
    }
    return ut;
  };
  const till = lankar("till");
  const bort = lankar("bort");
  for (const [s, ids] of bort) for (const i of ids) if (till.get(s)?.has(i)) fel.push(`${s}: ${i.slice(0, 8)} står i både till och bort`);

  for (const nyckel of ["dolj", "visa"] as const) {
    if (!Array.isArray(p[nyckel])) {
      fel.push(`${nyckel} ska vara en lista`);
      continue;
    }
    for (const s of p[nyckel] as unknown[]) if (sokvag(s, nyckel) && nyckel === "dolj" && till.has(s)) fel.push(`${s} döljs men får varor`);
  }
  return fel.length ? { fel } : { plan: x as FlyttPlan };
}

/** Vägen tillbaka: det nya bort, det gamla till, de nya kategorierna dolda. */
export function vand(plan: FlyttPlan): FlyttPlan {
  return { namn: plan.namn, skapa: [], till: plan.bort, bort: plan.till, dolj: plan.skapa.map((k) => k.sokvag), visa: plan.dolj };
}

// ── läsningen ───────────────────────────────────────────────────────────────

const data = (svar: unknown): Obj => (((svar ?? {}) as Obj).data as Obj | undefined) ?? ((svar ?? {}) as Obj);

/** Varje varas direkta kategorier. En vara som inte finns saknas i svaret. */
async function lasVaror(wix: WixAnrop, ids: readonly string[]): Promise<Map<string, { synlig: boolean; kat: Set<string> }>> {
  const ut = new Map<string, { synlig: boolean; kat: Set<string> }>();
  for (let i = 0; i < ids.length; i += PER_FRAGA) {
    const d = data(
      await wix("POST", "/stores/v3/products/query", {
        fields: ["DIRECT_CATEGORIES_INFO"],
        query: { filter: { id: { $in: ids.slice(i, i + PER_FRAGA) } }, cursorPaging: { limit: PER_FRAGA } },
      }),
    );
    for (const p of (d.products ?? []) as Obj[]) {
      if (typeof p.id !== "string") continue;
      const kat = (p.directCategoriesInfo as Obj | undefined)?.categories as Obj[] | undefined;
      // ☠️ Wix kan ignorera `fields` tyst. En tom lista hade sett ut som att varje
      // ny länk saknas och varje gammal redan är borta.
      if (!Array.isArray(kat) || kat.length === 0) throw new Error(`Wix skickade inga kategorier för ${p.id.slice(0, 8)}`);
      ut.set(p.id, { synlig: p.visible !== false, kat: new Set(kat.map((c) => c.id).filter((c): c is string => typeof c === "string")) });
    }
  }
  return ut;
}

/** Varorna i en kategori. */
async function lasKategorinsVaror(wix: WixAnrop, id: string): Promise<string[]> {
  const ut: string[] = [];
  let markor: string | undefined;
  for (let sida = 0; sida < 60; sida++) {
    const d = data(
      await wix("POST", `/categories/v1/categories/${encodeURIComponent(id)}/list-items`, {
        cursorPaging: markor ? { limit: 100, cursor: markor } : { limit: 100 },
        treeReference: KATEGORITRAD,
      }),
    );
    for (const v of (d.items ?? []) as Obj[]) if (typeof v.catalogItemId === "string") ut.push(v.catalogItemId);
    const nasta = (((d.pagingMetadata ?? {}) as Obj).cursors as Obj | undefined)?.next;
    if (typeof nasta !== "string" || !nasta) return ut;
    markor = nasta;
  }
  throw new Error("kategorins varor tog inte slut");
}

// ── körningen ───────────────────────────────────────────────────────────────

const tomt = (o: Partial<FlyttUtfall>): FlyttUtfall => ({ ok: true, attSkriva: 0, redan: 0, hoppade: 0, kvar: 0, sammanfattning: "", rader: [], ...o });
const stopp = (avbrutet: string, o: Partial<FlyttUtfall> = {}): FlyttUtfall =>
  tomt({ ok: false, avbrutet, sammanfattning: "0 skrivna", ...o });

/** Skälet att inte börja skriva nu, eller null. En minut är kortaste meningsfulla tid. */
function forNaraFonstret(nu: Date): string | null {
  const m = nu.getUTCMinutes();
  const minuterTillVevor = (VEVOR_SYNK_FRAN_MIN - m + 60) % 60;
  if (iSynkfonster(nu) || iVevorSynkfonster(nu)) return "inne i en leverantörs synkfönster";
  if (minuterTillVevor <= 2 || nastaFonsterStart(nu).getTime() - nu.getTime() < 2 * 60_000) return "ett synkfönster börjar inom två minuter";
  return null;
}

export async function korFlytt(plan: FlyttPlan, wix: WixAnrop, val: FlyttVal): Promise<FlyttUtfall> {
  const nu = val.nu ?? (() => new Date());
  const start = nu().getTime();
  const budget = val.budgetMs ?? 230_000;
  if (val.lage === "skriv") {
    const nara = forNaraFonstret(nu());
    if (nara) return stopp(`${nara} (synkfönster: VEVOR minut 45–57, Aosom :12–:29 var tredje timme) — ingenting skrivet`);
  }
  /** Sant när nästa anrop inte ska göras: tiden är slut eller ett fönster nära. */
  const slutPaTid = () => nu().getTime() - start > budget || forNaraFonstret(nu()) !== null;

  const trad = await lasKategoritradet(wix);
  if (val.steg === "skapa") return stegSkapa(plan, wix, val, trad);
  const kat = sokvagar(trad);
  const okanda = (l: readonly string[]) => [...new Set(l)].filter((s) => !kat.get(s));
  if (val.steg === "visa" || val.steg === "dolj") {
    const lista = plan[val.steg];
    const saknas = okanda(lista);
    if (saknas.length) return stopp(`okänd eller tvetydig kategori: ${saknas.join("; ")} — ingenting skrivet`);
    return stegSynlighet(lista, wix, val, trad, (s) => kat.get(s)!.id);
  }

  const behovda = [...Object.keys(plan.till), ...(val.steg === "bort" ? Object.keys(plan.bort) : [])];
  const saknas = okanda(behovda);
  if (saknas.length) return stopp(`okänd eller tvetydig kategori: ${saknas.join("; ")} — ingenting skrivet`);

  const id = (s: string) => kat.get(s)!.id;
  const nyckel = val.steg;
  const ids = [...new Set([...Object.values(plan.till), ...Object.values(plan.bort)].flat())];
  let varor: Awaited<ReturnType<typeof lasVaror>>;
  try {
    varor = await lasVaror(wix, ids);
  } catch (e) {
    return stopp(`${felText(e)} — ingenting skrivet`);
  }
  const borta = ids.filter((i) => !varor.has(i));
  const maxHoppade = val.maxHoppade ?? Math.max(10, Math.ceil(ids.length * HOPPADE_ANDEL));
  if (borta.length > maxHoppade) return stopp(`${borta.length} av ${ids.length} varor är borta ur butiken, högst ${maxHoppade} får vara det — gör om planen`);

  /** Länkarna som inte är som planen säger. */
  const ogjorda = (riktning: "till" | "bort"): { s: string; ids: string[] }[] =>
    Object.entries(plan[riktning])
      .map(([s, l]) => ({ s, ids: l.filter((i) => varor.has(i) && varor.get(i)!.kat.has(id(s)) === (riktning === "bort")) }))
      .filter((r) => r.ids.length > 0);
  const antal = (l: { ids: string[] }[]) => l.reduce((n, r) => n + r.ids.length, 0);
  const att = ogjorda(nyckel);
  const attSkriva = antal(att);
  const planerade = Object.values(plan[nyckel]).reduce((n, l) => n + l.filter((i) => varor.has(i)).length, 0);
  const matt = { attSkriva, redan: planerade - attSkriva, hoppade: borta.length };

  if (val.lage === "verifiera") {
    const rader = att.flatMap((r) => r.ids.map((i) => ({ kort: i.slice(0, 8), kat: r.s, ok: false as const, fel: nyckel === "till" ? "länken saknas" : "länken finns kvar" })));
    return tomt({ ...matt, ok: attSkriva === 0, rader: rader.slice(0, MAX_RADER), sammanfattning: `${matt.redan} av ${planerade} länkar som planen säger, ${borta.length} varor borta` });
  }

  if (nyckel === "bort") {
    const ofardigt = antal(ogjorda("till"));
    if (ofardigt) return stopp(`${ofardigt} nya länkar saknas — kör steget till först. Ingenting skrivet`, matt);
    const noder = new Map(trad.map((k) => [k.id, k]));
    const ut = new Map<string, Set<string>>();
    for (const r of att) for (const i of r.ids) ut.set(i, (ut.get(i) ?? new Set()).add(id(r.s)));
    // Vägen tillbaka återställer också de varor som bara låg i sin avdelning.
    const duger = (k: string) => {
      const n = noder.get(k);
      return n?.synlig === true && (n.foralder !== null || (val.tillbaka === true && n.namn !== "All Products"));
    };
    const ensamma = [...ut].filter(([i, tas]) => ![...varor.get(i)!.kat].some((k) => !tas.has(k) && duger(k)));
    if (ensamma.length) {
      return stopp(`${ensamma.length} varor skulle stå utan synlig ${val.tillbaka ? "kategori" : "underkategori"} — ingenting skrivet`, {
        ...matt,
        rader: ensamma.slice(0, MAX_RADER).map(([i]) => ({ kort: i.slice(0, 8), ok: false, fel: "ingen synlig underkategori kvar" })),
      });
    }
  }

  if (val.lage === "torr") {
    return tomt({ ...matt, sammanfattning: `${attSkriva} länkar att ${nyckel === "till" ? "lägga till" : "ta bort"} i ${att.length} kategorier, ${matt.redan} redan klara, ${borta.length} varor borta (torrt)` });
  }
  if (val.bekrafta !== attSkriva) return stopp(`bekrafta ska vara ${attSkriva}, inte ${val.bekrafta ?? "utelämnad"} — ingenting skrivet`, matt);

  let klara = 0;
  let kvar = 0;
  const rader: FlyttUtfall["rader"] = [];
  for (const r of att) {
    for (let i = 0; i < r.ids.length; i += PER_FRAGA) {
      const tugga = r.ids.slice(i, i + PER_FRAGA);
      if (kvar || slutPaTid()) {
        kvar += tugga.length;
        continue;
      }
      const svar = nyckel === "till" ? await kopplaTillKategori(wix, id(r.s), tugga) : await taBortFranKategori(wix, id(r.s), tugga);
      for (const v of tugga) {
        const u = svar.get(v);
        if (u === "ok" || u === "redan") klara++;
        else rader.push({ kort: v.slice(0, 8), kat: r.s, ok: false, fel: (u && u.fel) || "inget utfall" });
      }
    }
  }
  return tomt({
    ...matt,
    ok: rader.length === 0 && kvar === 0,
    kvar,
    rader: rader.slice(0, MAX_RADER),
    sammanfattning: `${klara} länkar ${nyckel === "till" ? "tillagda" : "borttagna"}, ${rader.length} fel, ${kvar} kvar`,
    ...(kvar ? { avbrutet: `tiden tog slut, ${kvar} länkar kvar — kör samma steg igen` } : {}),
  });
}

async function stegSkapa(plan: FlyttPlan, wix: WixAnrop, val: FlyttVal, trad: readonly KategoriNod[]): Promise<FlyttUtfall> {
  const kat = sokvagar(trad);
  const finns = (s: string) => kat.get(s);
  // Butiken räknar adressen ur namnet, så två kategorier med samma adress krockar
  // fast de ligger i olika avdelningar.
  const adresser = new Map(trad.map((k) => [asciiSlug(k.namn), k]));
  const nya = plan.skapa.filter((k) => !finns(k.sokvag));
  const redan = plan.skapa.length - nya.length;
  if (val.lage === "verifiera") {
    const fel = plan.skapa.filter((k) => !finns(k.sokvag)?.synlig);
    return tomt({ ok: fel.length === 0, redan, attSkriva: nya.length, rader: fel.slice(0, MAX_RADER).map((k) => ({ kat: k.sokvag, ok: false, fel: finns(k.sokvag) ? "kategorin är dold" : "kategorin finns inte" })), sammanfattning: `${plan.skapa.length - fel.length} av ${plan.skapa.length} kategorier finns och syns` });
  }
  for (const k of nya) {
    const [avdelning, namn] = k.sokvag.split(SEPARATOR);
    if (!finns(avdelning)?.synlig) return stopp(`avdelningen ${avdelning} finns inte eller är dold — ingenting skrivet`);
    const adress = asciiSlug(namn);
    if (adresser.has(adress)) return stopp(`adressen ${adress} finns redan (${adresser.get(adress)!.namn}) — ingenting skrivet`);
  }
  if (val.lage === "torr") return tomt({ attSkriva: nya.length, redan, sammanfattning: `${nya.length} kategorier att skapa, ${redan} finns redan (torrt)` });
  if (val.bekrafta !== nya.length) return stopp(`bekrafta ska vara ${nya.length}, inte ${val.bekrafta ?? "utelämnad"} — ingenting skrivet`, { attSkriva: nya.length, redan });
  let klara = 0;
  for (const k of nya) {
    const [avdelning, namn] = k.sokvag.split(SEPARATOR);
    try {
      const d = data(
        await wix("POST", "/categories/v1/categories", {
          category: { name: namn, slug: asciiSlug(namn), description: k.beskrivning, visible: true, parentCategory: { id: finns(avdelning)!.id } },
          treeReference: KATEGORITRAD,
        }),
      );
      if (typeof (d.category as Obj | undefined)?.id !== "string") throw new Error("inget id i svaret");
      klara++;
    } catch (e) {
      // Stanna vid första felet: en halv skrivning syns i återläsningen, och nästa
      // körning skapar bara det som saknas.
      return stopp(`${k.sokvag}: ${felText(e)}`, { attSkriva: nya.length, redan, kvar: nya.length - klara, sammanfattning: `${klara} kategorier skapade` });
    }
  }
  return tomt({ attSkriva: nya.length, redan, sammanfattning: `${klara} kategorier skapade` });
}

async function stegSynlighet(lista: readonly string[], wix: WixAnrop, val: FlyttVal, trad: readonly KategoriNod[], id: (s: string) => string): Promise<FlyttUtfall> {
  const synlig = val.steg === "visa";
  const noder = new Map(trad.map((k) => [k.id, k]));
  const att = lista.filter((s) => noder.get(id(s))!.synlig !== synlig);
  const matt = { attSkriva: att.length, redan: lista.length - att.length };
  const ord = synlig ? "visas" : "döljs";
  if (val.lage === "verifiera") {
    return tomt({ ...matt, ok: att.length === 0, rader: att.map((s) => ({ kat: s, ok: false, fel: synlig ? "kategorin är dold" : "kategorin syns" })), sammanfattning: `${matt.redan} av ${lista.length} kategorier ${ord}` });
  }
  if (!synlig) {
    for (const s of att) {
      const varor = await lasVaror(wix, await lasKategorinsVaror(wix, id(s)));
      const synliga = [...varor.values()].filter((v) => v.synlig).length;
      if (synliga) return stopp(`${s.split(SEPARATOR).pop()} har ${synliga} synliga varor — ingenting skrivet`, matt);
    }
  }
  if (val.lage === "torr") return tomt({ ...matt, sammanfattning: `${att.length} kategorier ${ord} (torrt)` });
  if (val.bekrafta !== att.length) return stopp(`bekrafta ska vara ${att.length}, inte ${val.bekrafta ?? "utelämnad"} — ingenting skrivet`, matt);
  for (const s of att) {
    const n = noder.get(id(s))!;
    try {
      await wix("PATCH", "/categories/v1/categories/visibility", { categoryId: n.id, visible: synlig, revision: n.revision, treeReference: KATEGORITRAD });
    } catch (e) {
      return stopp(`${s}: ${felText(e)}`, matt);
    }
  }
  return tomt({ ...matt, sammanfattning: `${att.length} kategorier ${ord}` });
}
