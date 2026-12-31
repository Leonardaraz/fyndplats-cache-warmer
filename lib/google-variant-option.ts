// Googles variant_option och item_group_title i flödet (2026-10-30).
//
// Flödet skickar en rad per variant med item_group_id, och färg, storlek,
// material och mönster som egna attribut. En annan axel (Förpackning, Effekt,
// Modell) skickades bara som storlek, eftersom Google kräver ett särskiljande
// attribut per grupp. variant_option bär varje axel med sitt eget namn, och
// item_group_title ger gruppen en gemensam titel. Båda är frivilliga och gäller
// bara produkter med fler än en variant.
//
// Googles krav (Merchant Center Help, variant_option och item_group_title):
// - varje variant i gruppen har samma uppsättning namn,
// - högst 30 par, namn och värde högst 250 tecken,
// - gruppens titel 1–150 tecken, samma för alla varianter.

/**
 * Google-attributet för ett val, efter valets namn. Svenska (katalogens val är
 * översatta vid import) och engelska råformer som säkerhetsnät för äldre
 * produkter. "Mått" är samma sak som "Storlek": Wix delar en vallista per namn,
 * och rena mått ("120 × 60 cm") ligger i listan Mått sedan 2026-12-28.
 */
export function googleAttr(optionName: string): "color" | "size" | "material" | "pattern" | null {
  const n = optionName.trim().toLowerCase();
  if (n === "färg" || n === "color" || n === "colour") return "color";
  if (n === "storlek" || n === "mått" || n === "längd" || n === "size" || n === "length") return "size";
  if (n === "material") return "material";
  if (n === "mönster" || n === "pattern") return "pattern";
  return null;
}

type Val = { option: string; choice: string };
export type Flodesattribut = Partial<Record<"color" | "size" | "material" | "pattern", string>>;

/**
 * Variantens särskiljande egenskaper i flödet. Google kräver att varianterna i
 * en grupp skiljer sig åt i färg, storlek, material eller mönster. En axel utan
 * eget attribut (Förpackning, Effekt) blir storleken när storlek saknas. Finns
 * storleken följer den axeln med i den bara när `krock` är sant, alltså när två
 * varianter i gruppen annars hade varit lika: "4 st / 4x4" och "8 st / 4x4".
 */
export function flodesattribut(val: readonly Val[], krock = false): Flodesattribut {
  const ut: Flodesattribut = {};
  const utanAttribut: string[] = [];
  /** Storleken och allt som annars hade fallit bort, i sidans ordning. */
  const iStorleken: string[] = [];
  for (const v of val) {
    const a = googleAttr(v.option);
    const ny = a !== null && !ut[a];
    if (ny) ut[a] = v.choice;
    if (a === null) utanAttribut.push(v.choice);
    if (!ny || a === "size") iStorleken.push(v.choice);
  }
  if (krock && iStorleken.length) ut.size = iStorleken.join(" / ");
  else if (!ut.size && utanAttribut.length) ut.size = utanAttribut.join(" / ");
  return ut;
}

/** Grupperna (produkterna) där två varianter hade fått exakt samma egenskaper. */
export function krockandeGrupper(rader: Iterable<{ grupp: string; val: readonly Val[] }>): Set<string> {
  const sedda = new Set<string>();
  const ut = new Set<string>();
  for (const { grupp, val } of rader) {
    if (!grupp) continue;
    const a = flodesattribut(val);
    const nyckel = JSON.stringify([grupp, a.color, a.size, a.material, a.pattern]);
    if (sedda.has(nyckel)) ut.add(grupp);
    sedda.add(nyckel);
  }
  return ut;
}

export type Optionspar = { name: string; value: string };

const MAX_PAR = 30;
const MAX_TECKEN = 250;

/** Variantens par i optionernas ordning: ett per namn, utan tomma. */
export function variantOptioner(
  val: readonly { option: string; choice: string }[],
  visaNamn: (s: string) => string = (s) => s,
  visaVarde: (s: string) => string = (s) => s,
): Optionspar[] {
  const ut: Optionspar[] = [];
  const sedda = new Set<string>();
  for (const v of val) {
    const name = visaNamn((v.option || "").trim()).slice(0, MAX_TECKEN);
    const value = visaVarde((v.choice || "").trim()).slice(0, MAX_TECKEN);
    if (!name || !value || sedda.has(name.toLowerCase())) continue;
    sedda.add(name.toLowerCase());
    ut.push({ name, value });
    if (ut.length >= MAX_PAR) break;
  }
  return ut;
}

/** XML-raderna för en variant, eller "" när produkten inte har varianter. */
export function variantOptionXml(
  produktnamn: string,
  par: readonly Optionspar[],
  flerVarianter: boolean,
  esc: (s: string) => string,
): string {
  if (!flerVarianter || par.length === 0) return "";
  const titel = produktnamn.trim().slice(0, 150);
  const rader = par.map(
    (p) => `\n      <g:variant_option>\n        <g:name>${esc(p.name)}</g:name>\n        <g:value>${esc(p.value)}</g:value>\n      </g:variant_option>`,
  );
  return (titel ? `\n      <g:item_group_title>${esc(titel)}</g:item_group_title>` : "") + rader.join("");
}
