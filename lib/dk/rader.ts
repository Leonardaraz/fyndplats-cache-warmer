// Raderna i Wix → butikens typer. Ren modul.
//
// ☠️ Raderna skrivs av motorn, av skript och ibland för hand i Wix. En rad med ett fel
// i får aldrig fälla en sida: den blir ingen vara, och resten av butiken är hel.

import { tilFilm } from "./film.ts";
import type { Bild, Kategorirad, Prisrad, Val, Vararad, Variant, Varutext } from "./katalog.ts";
import { rensMaal, rensNavn, rensTekst } from "./tekst.ts";
import type { Prispunkt } from "./tilbud.ts";

type Rad = Record<string, unknown>;

const ADRESS = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const rad = (v: unknown): Rad => (v && typeof v === "object" ? (v as Rad) : {});
const texter = (v: unknown): string[] => lista(v).map(text).filter(Boolean);
const par = (v: unknown): [string, string][] =>
  lista(v).flatMap((x) => (Array.isArray(x) && text(x[0]) && text(x[1]) ? [[text(x[0]), text(x[1])] as [string, string]] : []));
const heltal = (v: unknown): number | undefined => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : undefined);

/** Producentens egen karakter. Et umuligt tal giver ingen stjerner. */
function tillKarakter(v: unknown): { karakter?: { antal: number; snit: number } } {
  const { antal, snit } = rad(v);
  if (typeof antal !== "number" || !Number.isInteger(antal) || antal < 1 || typeof snit !== "number" || !(snit >= 1 && snit <= 5)) return {};
  return { karakter: { antal, snit: Math.round(snit * 10) / 10 } };
}

function tillText(v: unknown): Varutext {
  const t = rad(v);
  const stycken = par(t.stycken);
  return {
    intro: text(t.intro),
    ...(stycken.length ? { stycken } : {}),
    punkter: texter(t.punkter),
    mal: par(t.mal),
    ...(text(t.skotsel) ? { skotsel: text(t.skotsel) } : {}),
    fragor: par(t.fragor),
    sakerhet: texter(t.sakerhet),
  };
}

export const tillBild = (v: unknown): Bild[] => {
  const b = rad(v);
  return text(b.id) && typeof b.b === "number" && typeof b.h === "number" ? [{ id: text(b.id), b: b.b, h: b.h, ...(text(b.alt) ? { alt: text(b.alt) } : {}) }] : [];
};
const tillVariant = (v: unknown): Variant[] => {
  const x = rad(v);
  const bild = heltal(x.bild);
  // Et tomt valg beholder sin plads: ellers bliver størrelsen til farven.
  const val = lista(x.val).map(text);
  return text(x.id) ? [{ id: text(x.id), val: val.some(Boolean) ? val.map(rensNavn) : [], ...(bild !== undefined ? { bild } : {}) }] : [];
};
const tillVal = (v: unknown): Val[] => {
  const x = rad(v);
  const varden = lista(x.varden).flatMap((w) => {
    const y = rad(w);
    const bilder = lista(y.bilder).flatMap((n) => heltal(n) ?? []);
    return text(y.namn) ? [{ namn: rensNavn(text(y.namn)), ...(bilder.length ? { bilder } : {}) }] : [];
  });
  return text(x.namn) && varden.length ? [{ namn: text(x.namn), varden }] : [];
};

export function tillVara(r: Rad | null | undefined): Vararad | null {
  const x = rad(r);
  const id = text(x._id);
  const adress = text(x.adress);
  const varianter = lista(x.varianter).flatMap(tillVariant);
  // Listans rader (data.ts) bär bara kortets två bilder, i `kortbilder`.
  const bilder = lista(x.bilder ?? x.kortbilder).flatMap(tillBild);
  if (!id || !text(x.namn) || !ADRESS.test(adress) || varianter.length === 0 || bilder.length === 0) return null;
  const paket = rad(x.paket);
  const farver = texter(x.farver);
  const mat = texter(x.mat);
  const film = tilFilm(x.video);
  return {
    _id: id,
    namn: rensNavn(text(x.namn)),
    adress,
    svenskAdress: text(x.svenskAdress),
    aktiv: x.aktiv === true,
    kategori: text(x.kategori),
    ordning: typeof x.ordning === "number" ? x.ordning : 0,
    titel: rensNavn(text(x.titel) || text(x.namn)),
    beskrivning: rensMaal(text(x.beskrivning)),
    text: rensTekst(tillText(x.text)),
    val: lista(x.val).flatMap(tillVal),
    varianter,
    bilder,
    ...(typeof paket.kg === "number" || typeof paket.cm === "number"
      ? { paket: { ...(typeof paket.kg === "number" ? { kg: paket.kg } : {}), ...(typeof paket.cm === "number" ? { cm: paket.cm } : {}) } }
      : {}),
    ...(x.el === true ? { el: true } : {}),
    ...(farver.length ? { farver } : {}),
    ...(mat.length ? { mat } : {}),
    ...tillKarakter(x.karakter),
    ...(film ? { film } : {}),
  };
}

/** Prisminderne: [dag, pris], de ældste først. */
const punkter = (v: unknown): { hist?: Prispunkt[] } => {
  const h = lista(v).filter((x): x is Prispunkt => Array.isArray(x) && /^\d{4}-\d{2}-\d{2}$/.test(String(x[0])) && typeof x[1] === "number" && x[1] > 0);
  return h.length ? { hist: h } : {};
};

export function tillPris(r: Rad | null | undefined): Prisrad {
  const x = rad(r);
  const pris = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? { pris: v } : {});
  return {
    ...pris(x.pris),
    saljbar: x.saljbar === true,
    skal: texter(x.skal),
    varianter: lista(x.varianter).map((v) => {
      const y = rad(v);
      return { ...(text(y.variant) ? { variant: text(y.variant) } : {}), ...pris(y.pris), lager: Math.max(0, Math.trunc(Number(y.lager) || 0)), ...(typeof y.golv === "number" && y.golv > 0 ? { golv: y.golv } : {}), ...punkter(y.hist) };
    }),
  };
}

export function tillKategori(r: Rad | null | undefined): Kategorirad | null {
  const x = rad(r);
  if (!ADRESS.test(text(x._id)) || !text(x.namn)) return null;
  const t = rad(x.text);
  const stycken = par(t.stycken);
  const fragor = par(t.fragor);
  const sokord = texter(x.sokord);
  const samler = texter(x.samler);
  const [bild] = tillBild(x.bild);
  return {
    _id: text(x._id),
    namn: text(x.namn),
    avdelning: text(x.avdelning) || null,
    ordning: typeof x.ordning === "number" ? x.ordning : 0,
    titel: text(x.titel) || text(x.namn),
    beskrivning: text(x.beskrivning),
    varor: texter(x.varor),
    ...(sokord.length ? { sokord } : {}),
    ...(samler.length ? { samler } : {}),
    ...(bild ? { bild } : {}),
    ...(stycken.length || fragor.length ? { text: { ...(stycken.length ? { stycken } : {}), ...(fragor.length ? { fragor } : {}) } } : {}),
  };
}
