// Säkerhetskopian av produktsidorna: en fil per natt med varje synlig produkt,
// och vägen att lägga tillbaka en sidas text, SEO-fält eller bildlista.
//
// Wix egna kopior gäller samlingarna, inte produkterna. En skrivning som blir
// fel på många sidor gick därför inte att ångra (granskningen 2026-12-25,
// punkt 11): namnen, texterna, metabeskrivningarna och bildtexterna finns bara
// på produkten själv.
//
// Fem egenskaper som inte ska tas bort:
//
// 1. ☠️ HELLRE INGEN KOPIA ÄN EN HALV. En sida av katalogen som inte gick att
//    läsa, en markör som saknas fast det finns mer, eller färre produkter än
//    golvet fäller körningen innan något sparas.
// 2. ☠️ Filen läses tillbaka och räknas. Ett svar utan fel är inget kvitto.
// 3. Priser och lager läggs aldrig tillbaka. De ägs av synkarna och hade varit
//    gamla. Synligheten, valen och varianterna rörs inte heller.
// 4. En återställning skriver bara de fält som skiljer sig, med fältmask och
//    färsk revision, och bilderna i ett eget anrop (som poleringens bildsteg).
// 5. En rad delas bara på "\n". Nodes readline delar också på U+2028, som kan
//    stå i en produkttext.
//
// Kopian bär det produktfrågan lämnar: inga inköpspriser (MERCHANT_DATA hämtas
// aldrig) och inga artikelnummer.

import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";
import { felText, type Obj, produktAv, type WixAnrop } from "@/lib/polish/skrivplan";

export interface Kopiafil {
  /** Sökvägen i lagret, se `filnamn`. */
  namn: string;
  taget: string;
  antal: number;
  bytes: number;
}

export interface Kopialager {
  /** Nyaste först. */
  lista(): Promise<Kopiafil[]>;
  spara(namn: string, gz: Uint8Array): Promise<void>;
  las(namn: string): Promise<Uint8Array>;
  radera(namn: string): Promise<void>;
}

const TIMME = 3_600_000;
const PER_SIDA = 100;
/** Katalogen ska ta slut långt före det här. Ett tak kastar, aldrig kapar. */
const MAX_SIDOR = 500;
/** En kopia yngre än så räknas som nattens. */
const FARSK_MS = 12 * TIMME;
/** Under så stor del av förra kopians antal är något fel i butiken. */
const MINSKNING = 0.9;

const FALT = ["PLAIN_DESCRIPTION", "MEDIA_ITEMS_INFO", "VARIANT_OPTION_CHOICE_NAMES", "DIRECT_CATEGORIES_INFO", "INFO_SECTION"];

// ── filen ───────────────────────────────────────────────────────────────────

const MAPP = "varor/";

/** Tiden och antalet står i namnet, så listan räcker för att jämföra två nätter. */
export function filnamn(taget: Date, antal: number): string {
  return `${MAPP}${taget.toISOString().slice(0, 19).replaceAll(":", "-")}Z_${antal}.ndjson.gz`;
}

export function tolkaFilnamn(namn: string): { taget: string; antal: number } | null {
  const m = /^varor\/(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})Z_(\d+)\.ndjson\.gz$/.exec(namn);
  return m ? { taget: `${m[1]}T${m[2]}:${m[3]}:${m[4]}.000Z`, antal: Number(m[5]) } : null;
}

/** Raderna i en kopia, en produkt i taget. Kastar när filen är avkortad. */
export async function* rader(gz: Uint8Array): AsyncGenerator<string> {
  const avkodare = new TextDecoder("utf-8", { fatal: true });
  let rest = "";
  for await (const bit of Readable.from([gz]).pipe(createGunzip())) {
    rest += avkodare.decode(bit as Uint8Array, { stream: true });
    const delar = rest.split("\n");
    rest = delar.pop() ?? "";
    yield* delar;
  }
  rest += avkodare.decode();
  if (rest) throw new Error("kopian slutar mitt i en rad");
}

// ── kopian tas ──────────────────────────────────────────────────────────────

/** Varje synlig produkt, en sida av katalogen i taget. Kastar hellre än slutar för tidigt. */
async function* katalogsidor(wix: WixAnrop): AsyncGenerator<Obj[]> {
  let markor: string | undefined;
  for (let sida = 0; sida < MAX_SIDOR; sida++) {
    // Filtret bara på första sidan: markören bär det redan, och Wix svarar 400 när båda skickas.
    const query = markor
      ? { cursorPaging: { limit: PER_SIDA, cursor: markor } }
      : { filter: { visible: true }, cursorPaging: { limit: PER_SIDA } };
    const svar = (await wix("POST", "/stores/v3/products/query", { fields: FALT, query })) as Obj;
    const produkter = Array.isArray(svar.products) ? (svar.products as Obj[]) : [];
    if (produkter.length > 0) yield produkter;
    const meta = (svar.pagingMetadata ?? {}) as Obj;
    const nasta = ((meta.cursors ?? {}) as Obj).next;
    markor = typeof nasta === "string" && nasta ? nasta : undefined;
    if (!markor) {
      if (meta.hasNext === true) throw new Error("katalogen har fler sidor men svaret saknar markör");
      return;
    }
  }
  throw new Error(`katalogen tog inte slut efter ${MAX_SIDOR} sidor`);
}

export interface Kopiautfall {
  /** Falskt när nattens kopia redan fanns. */
  tagen: boolean;
  fil: Kopiafil;
  forra: Kopiafil | null;
  /** Mer än var tionde sida är borta sedan förra kopian. */
  minskat: boolean;
}

export async function tagKopia(
  deps: { wix: WixAnrop; lager: Kopialager; klocka: () => Date },
  opts: { golv: number; tvinga?: boolean },
): Promise<Kopiautfall> {
  const start = deps.klocka();
  const forra = (await deps.lager.lista())[0] ?? null;
  if (forra && !opts.tvinga && start.getTime() - Date.parse(forra.taget) < FARSK_MS) {
    return { tagen: false, fil: forra, forra, minskat: false };
  }

  let antal = 0;
  const bitar: Uint8Array[] = [];
  await pipeline(
    async function* () {
      for await (const sida of katalogsidor(deps.wix)) {
        antal += sida.length;
        yield sida.map((p) => `${JSON.stringify(p)}\n`).join("");
      }
    },
    createGzip(),
    async (packat: AsyncIterable<Uint8Array>) => {
      for await (const bit of packat) bitar.push(bit);
    },
  );
  if (antal < opts.golv) throw new Error(`bara ${antal} produkter lästes, golvet är ${opts.golv}`);

  const gz = Buffer.concat(bitar);
  const namn = filnamn(start, antal);
  await deps.lager.spara(namn, gz);

  // En trasig fil får inte ligga kvar: den hade sett ut som en färsk kopia, och larmet uteblivit.
  try {
    let tillbaka = 0;
    for await (const rad of rader(await deps.lager.las(namn))) if (rad.startsWith("{") && rad.endsWith("}")) tillbaka++;
    if (tillbaka !== antal) throw new Error(`${tillbaka} av ${antal} produkter`);
  } catch (e) {
    await deps.lager.radera(namn);
    throw new Error(`kopian gick inte att läsa tillbaka: ${felText(e)}`);
  }

  return {
    tagen: true,
    fil: { namn, taget: start.toISOString(), antal, bytes: gz.length },
    forra,
    minskat: forra !== null && antal < forra.antal * MINSKNING,
  };
}

// ── larmen ──────────────────────────────────────────────────────────────────

export interface Larm {
  amne: string;
  text: string;
}

const LARM_EFTER_MS = 36 * TIMME;

const tal = (n: number) => n.toLocaleString("sv-SE").replace(/\s/g, " ");

export function larmOmMinskning(u: Kopiautfall): Larm | null {
  if (!u.minskat || !u.forra) return null;
  return {
    amne: "Butiken har många färre varor än förra natten",
    text: [
      `I natt fanns ${tal(u.fil.antal)} synliga varor i butiken. Vid förra säkerhetskopian var de ${tal(u.forra.antal)}.`,
      "Har varorna gömts eller tagits bort med flit behöver du inte göra något. Säg annars till i chatten. Kopian från förra natten finns kvar, så sidorna går att lägga tillbaka.",
    ].join("\n\n"),
  };
}

/** En natt utan kopia är tyst. Först när nästa natt också faller finns det något att göra. */
export function larmNarDetFoll(fel: string, senaste: Kopiafil | null, nu: Date): Larm | null {
  if (senaste && nu.getTime() - Date.parse(senaste.taget) < LARM_EFTER_MS) return null;
  return {
    amne: "Säkerhetskopian av butikens varor går inte",
    text: [
      "Butiken fungerar som vanligt. Det är bara kopian av produktsidorna som inte gick att ta.",
      senaste ? `Den senaste kopian är från ${senaste.taget.slice(0, 10)}.` : "Det finns ingen kopia än.",
      `Klistra in det här mejlet i chatten. Felet: ${fel}`,
    ].join("\n\n"),
  };
}

// ── en sida läggs tillbaka ──────────────────────────────────────────────────

export const ATERSTALLBARA = ["name", "plainDescription", "seoData", "media"] as const;
export type Aterstallbart = (typeof ATERSTALLBARA)[number];

const lista = (v: unknown): Obj[] => (Array.isArray(v) ? (v as Obj[]) : []);

const bilder = (p: Obj): Array<{ id: unknown; altText: unknown }> =>
  lista(((p.media as Obj | undefined)?.itemsInfo as Obj | undefined)?.items).map((b) => ({ id: b.id, altText: b.altText ?? "" }));

const seo = (p: Obj): Obj => {
  const s = (p.seoData ?? {}) as Obj;
  return {
    tags: lista(s.tags).map((t) => ({
      type: t.type,
      ...(t.children ? { children: t.children } : {}),
      ...(t.props ? { props: t.props } : {}),
    })),
    settings: { keywords: lista((s.settings as Obj | undefined)?.keywords) },
  };
};

/** Fältet som det skrivs till Wix. Samma form jämförs, så bildens adress och storlek räknas inte. */
function varde(p: Obj, falt: Aterstallbart): unknown {
  if (falt === "media") return { itemsInfo: { items: bilder(p) } };
  if (falt === "seoData") return seo(p);
  return p[falt] ?? "";
}

/** Fälten som inte är likadana i butiken som i kopian. */
export function jamforSida(kopia: Obj, nu: Obj, falt: readonly Aterstallbart[] = ATERSTALLBARA): Aterstallbart[] {
  return falt.filter((f) => JSON.stringify(varde(kopia, f)) !== JSON.stringify(varde(nu, f)));
}

/** Kopian har ingen text, inga taggar eller inga bilder i fältet. Ett tomt värde läggs aldrig tillbaka. */
function tomtIKopian(kopia: Obj, falt: Aterstallbart): boolean {
  if (falt === "media") return bilder(kopia).length === 0;
  if (falt === "seoData") return lista((kopia.seoData as Obj | undefined)?.tags).length === 0;
  return !kopia[falt];
}

/** Bilderna som sidans färgval pekar på nu. En bildlista utan dem tar valets bild med sig. */
function tapparValbild(kopia: Obj, nu: Obj): boolean {
  const iKopian = new Set(bilder(kopia).map((b) => b.id));
  return lista(nu.options).some((o) =>
    lista((o.choicesSettings as Obj | undefined)?.choices).some((c) => lista(c.linkedMedia).some((m) => !iKopian.has(m.id))),
  );
}

export interface Aterstallningsrad {
  kort: string;
  ok: boolean;
  skiljer?: Aterstallbart[];
  fel?: string;
}

export interface Aterstallningsutfall {
  ok: boolean;
  /** Sidorna där minst ett av de valda fälten skiljer sig från kopian. */
  attSkriva: number;
  rader: Aterstallningsrad[];
  avbrutet?: string;
}

/** Så många sidor hinns med i ett anrop. Var och en läses och skrivs för sig. */
export const MAX_ATERSTALLNING = 40;

const PRODUKTFALT = "?fields=PLAIN_DESCRIPTION&fields=MEDIA_ITEMS_INFO";

/**
 * Jämför sidorna med kopian och skriver, i skarpt läge, tillbaka de valda fälten.
 * Alla villkor prövas för alla sidor före första skrivningen. Svaret går till en
 * publik logg: kort-id och fältnamn, aldrig texterna.
 */
export async function aterstall(
  deps: {
    wix: WixAnrop;
    lager: Pick<Kopialager, "las">;
    /** Bygger om butikens sida, så att kunden ser texten direkt. */
    uppfriska?: (slug: string) => Promise<unknown>;
  },
  o: { namn: string; pids: readonly string[]; falt: readonly Aterstallbart[]; skriv: boolean; bekrafta: number | null },
): Promise<Aterstallningsutfall> {
  const kort = (pid: string) => pid.slice(0, 8);
  const sokta = new Set(o.pids);
  const iKopian = new Map<string, Obj>();
  for await (const rad of rader(await deps.lager.las(o.namn))) {
    // Raderna börjar med produktens id, så bara de sökta tolkas.
    const id = rad.slice(7, 43);
    const p = sokta.has(id) || !rad.startsWith('{"id":"') ? (JSON.parse(rad) as Obj) : null;
    if (p && sokta.has(String(p.id))) iKopian.set(String(p.id), p);
  }
  const saknas = o.pids.filter((pid) => !iKopian.has(pid));
  if (saknas.length > 0) {
    return { ok: false, attSkriva: 0, rader: [], avbrutet: `finns inte i kopian: ${saknas.map(kort).join(", ")}. Ingenting skrivet` };
  }

  const lasNu = async (pid: string) => produktAv(await deps.wix("GET", `/stores/v3/products/${pid}${PRODUKTFALT}`));
  const svar: Aterstallningsrad[] = [];
  for (const pid of o.pids) {
    try {
      const nu = await lasNu(pid);
      const kopia = iKopian.get(pid) as Obj;
      const skiljer = jamforSida(kopia, nu, o.falt);
      const tomma = skiljer.filter((f) => tomtIKopian(kopia, f));
      const fel =
        tomma.length > 0
          ? `kopian är tom på ${tomma.join(", ")}`
          : skiljer.includes("media") && tapparValbild(kopia, nu)
            ? "kopians bildlista saknar en bild som ett färgval pekar på"
            : null;
      svar.push(fel ? { kort: kort(pid), ok: false, skiljer, fel } : { kort: kort(pid), ok: true, skiljer });
    } catch (e) {
      svar.push({ kort: kort(pid), ok: false, fel: felText(e) });
    }
  }
  const attSkriva = svar.filter((r) => r.ok && r.skiljer && r.skiljer.length > 0).length;
  const provad = svar.every((r) => r.ok);
  if (!o.skriv) return { ok: provad, attSkriva, rader: svar };
  if (!provad) return { ok: false, attSkriva, rader: svar, avbrutet: "en sida klarade inte villkoren. Ingenting skrivet" };
  if (o.bekrafta !== attSkriva) {
    return { ok: false, attSkriva, rader: svar, avbrutet: `bekrafta ska vara ${attSkriva}, antalet från torrkörningen. Ingenting skrivet` };
  }

  for (const [i, pid] of o.pids.entries()) {
    const skiljer = svar[i].skiljer ?? [];
    if (skiljer.length === 0) continue;
    const kopia = iKopian.get(pid) as Obj;
    try {
      for (const grupp of [skiljer.filter((f) => f !== "media"), skiljer.filter((f) => f === "media")]) {
        if (grupp.length === 0) continue;
        const { revision } = await lasNu(pid);
        await deps.wix("PATCH", `/stores/v3/products/${pid}`, {
          product: { revision, ...Object.fromEntries(grupp.map((f) => [f, varde(kopia, f)])) },
          fieldMask: { paths: grupp },
        });
      }
      const efter = await lasNu(pid);
      const kvar = jamforSida(kopia, efter, skiljer);
      if (kvar.length > 0) svar[i] = { ...svar[i], ok: false, fel: `skiljer sig fortfarande efter skrivningen: ${kvar.join(", ")}` };
      else await deps.uppfriska?.(String(efter.slug));
    } catch (e) {
      svar[i] = { ...svar[i], ok: false, fel: felText(e) };
    }
  }
  return { ok: svar.every((r) => r.ok), attSkriva, rader: svar };
}
