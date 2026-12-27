// Måndagslarmet om Wix delade vallistor: ett mejl bara när det finns något nytt
// att säga (Leonard 2026-12-11, docs/claude/49-valtaket.md).
//
// Veckorapporten (/api/cron/customization-headroom) mejlade varje gång en lista
// låg på larmnivån (900 av 1 000). "Storlek" har 913 val som används, och
// städningen tar bara bort oanvända val, så samma mejl hade kommit varje vecka
// på obestämd tid. Ett larm som upprepas utan något nytt slutar man läsa
// (docs/claude/03-tom-cron-tugga-tyst.md), och då försvinner det äkta larmet.
//
// En lista larmas när den
//   - når larmnivån (första gången, eller igen efter att ha legat under den),
//   - har fått minst HEADROOM_LARM_STEG val till sedan förra larmet, eller
//   - är full (varje gång, för då hoppas produkter över).
// Annars står den bara i rapportens logg, som förut.
//
// Fyra egenskaper som inte ska tas bort:
//
// 1. ☠️ Läget flyttas bara av ett mejl som gick iväg. Ett mejl som inte gick
//    (fel, eller OPS_ALERT_EMAIL saknas) försöks igen nästa gång.
// 2. ☠️ Går läget inte att läsa larmas varje lista på larmnivån, som första
//    gången. Hellre ett mejl för mycket än ett larm som uteblir.
// 3. En lista som sjunker under larmnivån glöms, så att den larmar när den når
//    dit igen.
// 4. Läget är en rad i FyndplatsSyncMarkor (`_id` "vallistor"), bredvid synkernas
//    markörer (lib/aosom/sync-markor.ts). En egen kollektion hade krävt ett steg i
//    Wix för en enda rad. Raden rör ingen produkt och skrivs utan hänsyn till
//    synkfönstren, som synkernas egna markörer.
//
// Mejlet bär bara listnamn och antal, aldrig valens namn: ett val kan vara ett
// mått som pekar ut en vara.

import { storeBackend } from "@/lib/store/backend";
import { hamta, spara } from "@/lib/db/wix-data-klient";
import { NYA } from "@/lib/db/wix-kollektioner";
import { customizationIdentityKey, type WixCustomizationRenderType } from "./customization-identity";
import type { CustomizationHeadroomBucket, CustomizationHeadroomReport } from "./prune-customizations";

/** Så många nya val i en lista ger ett nytt larm. */
export const HEADROOM_LARM_STEG = 10;

/** Radens `_id` i FyndplatsSyncMarkor (egenskap 4). */
export const HEADROOM_LARM_RAD = "vallistor";

export type HeadroomSkal = "forsta" | "vaxt" | "full";

export interface HeadroomLarmrad {
  bucket: CustomizationHeadroomBucket;
  skal: HeadroomSkal;
  /** Antalet i förra larmet. Null när listan inte larmats sedan den nådde larmnivån. */
  forra: number | null;
}

/** Antalet val i en lista när den senast larmades. */
export interface HeadroomLarmpost {
  name: string;
  renderType: WixCustomizationRenderType;
  antal: number;
}

export type Larmutfall = "skickat" | "ingen_adress" | "fel";

/**
 * PUR: vilka listor på larmnivån har något nytt, och vad läget blir efteråt.
 * `omSkickat` sparas när mejlet gick iväg, `omInteSkickat` annars (egenskap 1).
 * Listor under larmnivån finns inte i någon av dem (egenskap 3).
 */
export function planeraHeadroomLarm(
  report: Pick<CustomizationHeadroomReport, "nearLimit">,
  forra: readonly HeadroomLarmpost[],
  steg = HEADROOM_LARM_STEG,
): { rader: HeadroomLarmrad[]; omSkickat: HeadroomLarmpost[]; omInteSkickat: HeadroomLarmpost[] } {
  const senast = new Map(forra.map((p) => [customizationIdentityKey(p), p.antal]));
  const rader: HeadroomLarmrad[] = [];
  const omSkickat: HeadroomLarmpost[] = [];
  const omInteSkickat: HeadroomLarmpost[] = [];
  for (const b of report.nearLimit) {
    const f = senast.get(b.key) ?? null;
    const skal: HeadroomSkal | null = b.atLimit
      ? "full"
      : f === null
        ? "forsta"
        : b.choiceCount >= f + steg
          ? "vaxt"
          : null;
    const post = (antal: number): HeadroomLarmpost => ({ name: b.name, renderType: b.renderType, antal });
    if (skal) rader.push({ bucket: b, skal, forra: f });
    if (f !== null) omInteSkickat.push(post(f));
    if (skal) omSkickat.push(post(b.choiceCount));
    else if (f !== null) omSkickat.push(post(f));
  }
  return { rader, omSkickat, omInteSkickat };
}

/** Larmmejlet för listorna i `rader`. Null när ingen lista har något nytt. */
export function headroomLarm(
  report: Pick<CustomizationHeadroomReport, "limit">,
  rader: readonly HeadroomLarmrad[],
  steg = HEADROOM_LARM_STEG,
): { amne: string; text: string } | null {
  if (rader.length === 0) return null;
  // Raderna kommer i rapportens ordning, störst först: en full lista står först.
  const forsta = rader[0];
  const rad = (r: HeadroomLarmrad) => {
    const b = r.bucket;
    const typ = b.renderType === "SWATCH_CHOICES" ? "färgrutor" : "text";
    const grund = `${b.name} (${typ}): ${b.choiceCount} av ${report.limit} val, ${b.headroom} kvar`;
    if (r.skal === "full") return `${grund} – full, nya produkter som behöver ett nytt värde här hoppas över`;
    if (r.skal === "vaxt" && r.forra !== null) return `${grund} (${b.choiceCount - r.forra} fler än vid förra larmet)`;
    return grund;
  };
  return {
    amne: `${forsta.skal === "full" ? "Wix vallista full" : "Wix vallista nära taket"}: ${forsta.bucket.name} ${forsta.bucket.choiceCount} av ${report.limit}`,
    text: [
      "En eller flera av butikens delade vallistor i Wix närmar sig taket. När en lista är full nekar Wix varje ny produkt som behöver ett nytt värde i den, och importen hoppar över den produkten utan att ladda upp några bilder.",
      rader.map(rad).join("\n"),
      `Nästa larm om en lista kommer när den har fått minst ${steg} val till, eller när den är full. Läget varje vecka står i rapportens logg.`,
      "Vad som går att göra står i docs/claude/49-valtaket.md i motorns repo.",
    ].join("\n\n"),
  };
}

export interface HeadroomLarmLager {
  las(): Promise<HeadroomLarmpost[]>;
  spara(poster: readonly HeadroomLarmpost[]): Promise<void>;
}

export class MinnesHeadroomLarmLager implements HeadroomLarmLager {
  poster: HeadroomLarmpost[] = [];
  async las(): Promise<HeadroomLarmpost[]> {
    return this.poster.map((p) => ({ ...p }));
  }
  async spara(poster: readonly HeadroomLarmpost[]): Promise<void> {
    this.poster = poster.map((p) => ({ ...p }));
  }
}

/** Radens poster, försiktigt: en post utan namn, render-typ eller antal hoppas över. */
export function lasPoster(v: unknown): HeadroomLarmpost[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((p: unknown) => {
    if (!p || typeof p !== "object") return [];
    const { name, renderType, antal } = p as Record<string, unknown>;
    if (typeof name !== "string" || typeof renderType !== "string" || typeof antal !== "number" || !Number.isFinite(antal)) {
      return [];
    }
    return [{ name, renderType: renderType as WixCustomizationRenderType, antal }];
  });
}

/** En rad i FyndplatsSyncMarkor, läsbar bara för admin (egenskap 4). */
export class WixHeadroomLarmLager implements HeadroomLarmLager {
  async las(): Promise<HeadroomLarmpost[]> {
    const rad = await hamta<{ larmade?: unknown }>(NYA.syncMarkor, HEADROOM_LARM_RAD);
    return lasPoster(rad?.larmade);
  }

  async spara(poster: readonly HeadroomLarmpost[]): Promise<void> {
    await spara(NYA.syncMarkor, HEADROOM_LARM_RAD, { larmade: poster.map((p) => ({ ...p })), at: new Date().toISOString() });
  }
}

let minne: MinnesHeadroomLarmLager | null = null;

export function getHeadroomLarmLager(): HeadroomLarmLager {
  switch (storeBackend()) {
    case "memory":
      return (minne ??= new MinnesHeadroomLarmLager());
    case "wix-data":
      return new WixHeadroomLarmLager();
  }
}

const felText = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Samma listor med samma antal, i vilken ordning som helst. */
function likaPoster(a: readonly HeadroomLarmpost[], b: readonly HeadroomLarmpost[]): boolean {
  const nyckel = (p: readonly HeadroomLarmpost[]) =>
    JSON.stringify(p.map((x) => `${customizationIdentityKey(x)}=${x.antal}`).sort());
  return nyckel(a) === nyckel(b);
}

/**
 * Bestämmer, skickar och minns måndagslarmet. Ett fel här fäller aldrig
 * rapporten: det står i loggen, och värsta fallet är ett mejl för mycket.
 */
export async function larmaOmHeadroom(
  report: Pick<CustomizationHeadroomReport, "nearLimit" | "limit">,
  deps: { lager: HeadroomLarmLager; skicka: (amne: string, text: string) => Promise<Larmutfall> },
): Promise<{ larm: Larmutfall | "inget"; rader: HeadroomLarmrad[] }> {
  let forra: HeadroomLarmpost[] | null = null;
  try {
    forra = await deps.lager.las();
  } catch (err) {
    // Egenskap 2.
    console.error(`[wix-headroom] läget för larmet gick inte att läsa, varje lista på larmnivån larmas: ${felText(err)}`);
  }
  const plan = planeraHeadroomLarm(report, forra ?? []);
  const larm = headroomLarm(report, plan.rader);
  const utfall: Larmutfall | "inget" = larm
    ? await deps.skicka(larm.amne, larm.text).catch((): Larmutfall => "fel")
    : "inget";
  // Egenskap 1. Gick läget inte att läsa skrivs det bara efter ett skickat mejl:
  // annars hade en tom gissning skrivits över raden.
  const nytt = utfall === "skickat" ? plan.omSkickat : forra === null ? null : plan.omInteSkickat;
  if (nytt && !likaPoster(nytt, forra ?? [])) {
    try {
      await deps.lager.spara(nytt);
    } catch (err) {
      console.error(`[wix-headroom] läget för larmet gick inte att spara, samma larm kan komma igen: ${felText(err)}`);
    }
  }
  return { larm: utfall, rader: plan.rader };
}
