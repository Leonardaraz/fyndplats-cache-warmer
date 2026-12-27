// lib/sok-fil.ts
//
// Sökfilen i kolumner (2026-12-27): det webbläsaren hämtar när någon rör
// sökrutan, packat så litet det går.
//
// ☠️ KATALOGEN FÖRDUBBLADES OCH FILEN MED DEN. Den gamla formen
// (/api/search-index, en rad per vara) var 561 kB över nätet i november och
// 1 096 kB i december, 4,2 MB text att läsa in. Varje rad bar sina fältnamn och
// en hel bildadress på 120 tecken, fast 99 % av adresserna är likadana så när
// som på 32 tecken. Här står varje fält i en egen lista, bildens form en gång,
// och bara det som skiljer varorna åt per vara.
//
// ORDFÖRRÅDET FÖLJER MED. Sökförslagen ("sof" → soffa, soffbord) räknades ur
// namnen i varje webbläsare: den tyngsta delen av förberedelsen, och samma svar
// för alla. Servern räknar det redan för den tomma rutans exempel, så här
// skickas det färdigt (`f`).
//
// BILDERNA KOMMER SIST. De är en fjärdedel av det som går över nätet (32
// slumpade tecken per vara går inte att packa), och ingen av dem behövs för att
// söka. Svaret är därför två rader: allt som sökningen läser, och sedan
// bilderna. Webbläsaren söker så snart den första raden är framme, och bilderna
// fylls på i samma rader (taEmotSokfil). Ett svar och inte två: då är de alltid
// ur samma version av katalogen. De första varorna, de mest populära, bär sin
// bild redan i första raden, för den tomma sökrutan.
//
// Raderna som kommer ut är EXAKT de som den gamla filen hade
// (lib/sok-fil.test.ts), så allt som läser dem är oförändrat. Den gamla rutten
// finns kvar för flikar som öppnades före bytet.
//
// LÖVMODUL: inga importer utom typer, så att `node --test` kan ladda den och så
// att den kan ligga i sidhuvudet utan att dra med sig sökmotorn.

/** En rad i sökfilen, samma form som SokTraff i lib/sok-index.ts. */
export type SokRad = { n: string; s: string; i: string; p: string; o?: 1; k?: number[]; x?: string[] };
/** Raden så som servern bygger den: listorna läses bara. */
export type Serverrad = Omit<SokRad, "k" | "x"> & { k?: readonly number[]; x?: readonly string[] };
type SokKat = { n: string; f: number };
/** Ordförrådet i filen: orden, hur många namn de står i, och i hur många de är varan. */
export type ForradIFil = { t: string[]; a: number[]; v: number[]; ex: string[] };

export type Sokfil = {
  v: 1;
  /** Namn, adress och pris, en plats per vara. */
  n: string[];
  s: string[];
  p: string[];
  /** Bilden: 32 tecken för den vanligaste formen, plus formens nummer för de andra, annars hela adressen. */
  i: string[];
  /** Bildernas former: det som står före och efter de 32 tecknen. */
  bild: [string, string][];
  /** Platserna för de slutsålda. */
  o: number[];
  /** Varans kategorier: ett tal, flera i en lista, eller null. */
  k: (number | number[] | null)[];
  /** Namnnycklarna, för de varor som har några: [plats, …nycklar]. */
  x: [number, ...string[]][];
  kat: [string, number][];
  ex: string[];
  f: { t: string[]; a: number[]; v: number[] };
};

const BILD = /^(https:\/\/static\.wixstatic\.com\/media\/[^/]*?)([0-9a-f]{32})([^/]*\/[^?#]*)$/;

export function packaSokfil(
  rader: readonly Serverrad[], kat: readonly SokKat[],
  forrad: { ord: readonly { text: string; antal: number; varu: number }[]; exempel: readonly string[] },
): Sokfil {
  // Formerna, vanligast först: den första behöver inget nummer.
  const antal = new Map<string, number>();
  const delar = rader.map((r) => {
    const m = BILD.exec(r.i);
    if (!m) return null;
    const form = `${m[1]}\n${m[3]}`;
    antal.set(form, (antal.get(form) ?? 0) + 1);
    return { id: m[2], form };
  });
  const former = [...antal.entries()].sort((a, b) => b[1] - a[1]).map(([f]) => f);
  const nummer = new Map(former.map((f, n) => [f, n]));
  return {
    v: 1,
    n: rader.map((r) => r.n),
    s: rader.map((r) => r.s),
    p: rader.map((r) => r.p),
    i: rader.map((r, n) => {
      const d = delar[n];
      return d ? d.id + (nummer.get(d.form) || "") : r.i;
    }),
    bild: former.map((f) => f.split("\n") as [string, string]),
    o: rader.flatMap((r, n) => (r.o === 1 ? [n] : [])),
    k: rader.map((r) => (!r.k ? null : r.k.length === 1 ? r.k[0] : [...r.k])),
    x: rader.flatMap((r, n) => (r.x ? [[n, ...r.x] as [number, ...string[]]] : [])),
    kat: kat.map((c) => [c.n, c.f]),
    ex: [...forrad.exempel],
    f: { t: forrad.ord.map((o) => o.text), a: forrad.ord.map((o) => o.antal), v: forrad.ord.map((o) => o.varu) },
  };
}

/** Bildens hela adress. En nyckel har inget snedstreck; allt annat är en hel adress, eller ingen bild. */
function bildadress(b: string, bild: readonly (readonly [string, string])[]): string {
  if (b.length < 32 || b.includes("/")) return b;
  const form = bild[b.length > 32 ? Number(b.slice(32)) : 0];
  return form ? form[0] + b.slice(0, 32) + form[1] : "";
}

const textlista = (x: unknown, antal?: number): x is string[] =>
  Array.isArray(x) && (antal === undefined || x.length === antal) && (x.length === 0 || (typeof x[0] === "string" && typeof x[x.length - 1] === "string"));

/** Filen som rader, eller null när den inte har rätt form (då läses den gamla). */
export function lasSokfil(d: unknown): { rader: SokRad[]; kat: SokKat[]; exempel: string[]; forrad: ForradIFil | null; bild: [string, string][] } | null {
  const f = d as Partial<Sokfil> | null;
  if (!f || typeof f !== "object" || f.v !== 1 || !textlista(f.n)) return null;
  const { n, s, p, i, k, bild, o, x, kat } = f;
  const antal = n.length;
  if (!textlista(s, antal) || !textlista(p, antal) || !textlista(i, antal) || !Array.isArray(k) || k.length !== antal) return null;
  if (!Array.isArray(bild) || !Array.isArray(o) || !Array.isArray(x) || !Array.isArray(kat)) return null;
  if (!kat.every((c) => Array.isArray(c) && typeof c[0] === "string" && typeof c[1] === "number")) return null;
  const slut = new Set(o);
  const nycklar = new Map(x.map((r) => [r[0], r.slice(1) as string[]]));
  const rader = n.map((namn, r): SokRad => {
    const rad: SokRad = { n: namn, s: s[r], i: bildadress(i[r], bild), p: p[r] };
    if (slut.has(r)) rad.o = 1;
    const kr = k[r];
    if (kr !== null && kr !== undefined) rad.k = Array.isArray(kr) ? kr : [kr];
    const nr = nycklar.get(r);
    if (nr) rad.x = nr;
    return rad;
  });
  const ex = textlista(f.ex) ? f.ex : [];
  const ord = f.f;
  const forrad = ord && textlista(ord.t) && ord.t.length > 0 && Array.isArray(ord.a) && Array.isArray(ord.v) && ord.a.length === ord.t.length && ord.v.length === ord.t.length
    ? { t: ord.t, a: ord.a, v: ord.v, ex }
    : null;
  return { rader, kat: kat.map(([namn, far]) => ({ n: namn, f: far })), exempel: ex, forrad, bild };
}

/** Så många av de första varorna bär sin bild i den första raden: den tomma rutans, med marginal. */
const BILD_DIREKT = 60;

/** Svarets text: filen utan bilder, ny rad, och bilderna. JSON har aldrig en rå radbrytning i sig. */
export function sokfilText(fil: Sokfil, direkt = BILD_DIREKT): string {
  return `${JSON.stringify({ ...fil, i: fil.i.map((b, r) => (r < direkt ? b : "")) })}\n${JSON.stringify(fil.i)}`;
}

/**
 * Tar emot svaret. Löftet löses med raderna så snart den första raden är framme,
 * och `bilder` får ett löfte om resten: sant när varje rad har fått sin bild
 * (samma objekt, så den som håller en rad ser den), falskt när nätet föll.
 * null när svaret inte är en sökfil.
 */
export async function taEmotSokfil(
  svar: { body: ReadableStream<Uint8Array> | null; text: () => Promise<string> }, bilder: (klart: Promise<boolean>) => void,
): Promise<ReturnType<typeof lasSokfil>> {
  const las = (text: string): ReturnType<typeof lasSokfil> => {
    try { return lasSokfil(JSON.parse(text)); } catch { return null; }
  };
  const fyllI = (rader: SokRad[], former: readonly (readonly [string, string])[], text: string): boolean => {
    let i: unknown;
    try { i = JSON.parse(text); } catch { return false; }
    if (!textlista(i, rader.length)) return false;
    for (let r = 0; r < rader.length; r++) rader[r].i = bildadress(i[r], former);
    return true;
  };
  const RAD = 10;
  if (!svar.body) {
    const [forsta, andra = ""] = (await svar.text()).split("\n");
    const fil = las(forsta);
    if (fil) bilder(Promise.resolve(fyllI(fil.rader, fil.bild, andra)));
    return fil;
  }
  const lasare = svar.body.getReader();
  const avkoda = (bitar: Uint8Array[]): string => {
    const d = new TextDecoder();
    return bitar.map((b) => d.decode(b, { stream: true })).join("") + d.decode();
  };
  const forsta: Uint8Array[] = [];
  const andra: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await lasare.read();
    if (done || !value) break;
    const slut = value.indexOf(RAD);
    if (slut < 0) { forsta.push(value); continue; }
    forsta.push(value.subarray(0, slut));
    andra.push(value.subarray(slut + 1));
    break;
  }
  const fil = las(avkoda(forsta));
  if (!fil) { void lasare.cancel().catch(() => {}); return null; }
  bilder((async () => {
    try {
      for (let b = await lasare.read(); !b.done; b = await lasare.read()) andra.push(b.value);
    } catch { return false; }
    return fyllI(fil.rader, fil.bild, avkoda(andra));
  })());
  return fil;
}
