// En text och den svenska produkten blir en färdig rad i landets varulista.

import { snapshot, type Bild, type Svenskvara, type Val, type Variant } from "./bilder";
import { facetter } from "./facetter";
import { fyll } from "./fyll";
import { lasMarkup, type Rad } from "./markup";
import { oversatt, stor, type Ordbok } from "./oversatt";
import { sakerhet, tabell } from "./tabell";

export interface Landvara {
  _id: string;
  namn: string;
  adress: string;
  svenskAdress: string;
  aktiv: boolean;
  kategori: string;
  ordning: number;
  titel: string;
  beskrivning: string;
  text: {
    intro: string;
    stycken: Rad[];
    punkter: string[];
    mal: Rad[];
    skotsel?: string;
    fragor: Rad[];
    sakerhet: string[];
  };
  val: Val[];
  varianter: Variant[];
  bilder: Bild[];
  kortbilder: Bild[];
  farver: string[];
  mat: string[];
  paket?: {
    kg?: number;
    cm?: number;
  };
}
const SIST = ["Farve", "Materiale", "Pakkens vægt", "Pakkens mål", "Samling", "Medfølger"];
/** Så långa titlar ryms med butikens namn efter i Google. */
const MAX_TITEL = 54;
const avkortad = (s: string) => s.slice(0, MAX_TITEL + 1).replace(/[\s,–×]+\S*$/, "");
const ADR: Record<string, string> = { "æ": "ae", "ø": "oe", "å": "aa", "×": " x ", "&": " og ", "²": "2" };

export function adressAv(namn: string, max = 90): string {
  const hel = namn.toLowerCase().replace(/[æøå×&²]/g, (c) => ADR[c]).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (hel.length <= max)
    return hel;
  const k = hel.slice(0, max + 1);
  return k.slice(0, k.lastIndexOf("-"));
}

/** Sista putsen av en rad i tabellen: sådant ordboken inte kan veta, som genus, ental och vad raden handlar om. */
const FIN: [
  RegExp,
  string | ((...x: string[]) => string)
][] = [[/varmholdningsrist/g, "varmerist"], [/Varmholdningsrist/g, "Varmerist"], [/Hundbur\b/g, "Hundebur"], [/^Burdel$/, "Bur"], [/\b(to|tre|fire|[2-9]) (grillrist|sidebord|sengebord)\b/g, "$1 $2e"], [/\b(to|tre|fire|[2-9]) skridsikring\b/g, "$1 skridsikringer"], [/\b(\d+) prop\b/g, "$1 propper"], [/([Kk])ontorsstol/g, "$1ontorstol"], [/([Ss])krivbord/g, "$1krivebord"], [/ på billederne/g, ""], [/\bmdf\b/gi, "MDF"], [/\beva\b/gi, "EVA"], [/\b([Mm])assiv (?=(?:fyrre|gummi|nåle|gran|bøge)?træ\b)/g, "$1assivt "], [/et par elastik$/, "et par elastikker"], [/([Hh])ovedgavl/g, "$1ovedgærde"], [/([Ff])odgavl/g, "$1odende"], [/^Grebsfri front/, "Glat front"], [/^Grebsfri\b/, "Uden greb"], [/ingen lamelbund er nødvendigt/, "ingen lamelbund nødvendig"], [/træskruer er nødvendigt/, "træskruer er nødvendige"], [/^Er nødvendigt ikke$/, "Leveres samlet"], [/Rustfrit bakke/, "Rustfri bakke"], [/^Bardisk$/, "Bordplade"], [/plade og bardisk/, "top og bordplade"], [/på disken/g, "på bordpladen"],
  [/^Udtrækkeligt spisebord/, "Spisebord med udtræk"], [/^Udtrækkeligt under/, "Trækkes ud under"], [/udtrækkeligt/g, "kan trækkes ud"], [/^Indklappeligt under/, "Klappes ind under"], [/indklappeligt/g, "kan klappes ind"], [/^Opklappeligt/, "Kan klappes op"], [/opklappeligt/g, "kan klappes op"], [/aftageligt og drejeligt/, "aftagelig og drejelig"], [/1 justerbart/, "1 justerbar"], [/^Et, justerbart/, "Én, justerbar"], [/justerbart hylder/, "justerbar hylde"],
  [/^(Øverste|Nederste|Midterste) hylder$/, "$1 hylde"], [/^Antal beholder$/, "Antal beholdere"], [/^Ribber$/, "Lameller"], [/^Passer(?! til)/, "Passer til"], [/^Skal samles, medfølger ikke$/, "Skal samles"], [/([a-zæøå]{5,})\. ([a-zæøå])/g, (_, a, b) => `${a}. ${b.toUpperCase()}`],
  [/\b(hvid|grå|mørkegrå|lysegrå|brun|rød|gul|grøn|blå)t(?=$|,|\/| og | eller | med )/gi, "$1"]];

function fin(e: string, v: string): Rad {
  for (const [a, b] of FIN) {
    e = e.replace(a, b as string);
    v = v.replace(a, b as string);
  }
  if (/^Hjørne$/.test(e) && /^afrundede/i.test(v))
    e = "Hjørner";
  if (/^Benstøtte$/.test(e))
    v = v.replace(/^Justerbart/, "Justerbar");
  if (/^Hylder$/.test(e))
    v = v.replace(/^Justerbart/, "Justerbare");
  return [e, v];
}

/** Hela meningar ur texten, högst så långa som Google visar. */
function meningar(t: string, max: number): string { let ut = ""; for (const m of t.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$|[^.!?]+[.!?]+\S*/g) ?? []) {
  const n = (ut + m.trim()).trim();
  if (n.length > max)
    break;
  ut = n + " ";
} return ut.trim(); }
/** Vad valet heter på sidan. Övriga namn översätts med ordlistan. */
const OPT: Record<string, string> = {
  "Färg": "Farve", "Storlek": "Størrelse", "Mått": "Størrelse", "Produktmått": "Størrelse", "Produktstorlek": "Størrelse",
  "Produktens totala mått": "Størrelse", "Objektets mått": "Størrelse", "Försäljningsmått": "Størrelse", "Produktdimension": "Størrelse",
  "Specifikation": "Størrelse", "Förpackning": "Antal", "Paket": "Antal", "Kvantitet": "Antal", "Totalt antal artiklar": "Antal",
  "Antal uppsättningar": "Antal", "Objektets färg": "Farve", "Produktfärg": "Farve", "Presenning färg": "Farve",
  "Bitar - Storlek": "Antal og størrelse", "Ställ in kvantitet-storlek": "Antal og størrelse", "Boll nätstorlek": "Netstørrelse",
};

export function bygg(m: string, p: Svenskvara, bok: Ordbok, plats: [string, number], kort: ReadonlySet<string>): {
  varn: string[];
  rad: Landvara;
} {
  const t = lasMarkup(m);
  if (!t.namn || !t.intro)
    throw new Error("texten saknar namn eller ingress");
  const varn: string[] = [];
  const mal: Rad[] = [];
  for (const [a, b] of tabell(p.plainDescription ?? "")) {
    if (/^(uppgift|egenskap)$/i.test(a))
      continue;
    const x = oversatt(a, bok), y = oversatt(b, bok);
    if (x.saknas.length || y.saknas.length) {
      varn.push(`tabellrad utan ord: ${a}: ${b}`.slice(0, 120));
      continue;
    }
    let e = stor(x.da), v = stor(y.da);
    if (/^(samling )?kræves( .*)?$/i.test(v) && (!e || /^samling$/i.test(e))) {
      e = "Samling";
      v = "Skal samles";
    }
    if (/^samling$/i.test(e) && /^ikke nødvendig/i.test(v))
      v = "Leveres samlet";
    if (!e) {
      const i = v.search(/\d/);
      e = i > 2 ? v.slice(0, i).replace(/[,\s]+$/, "") : "Andet";
      if (i > 2)
        v = v.slice(i);
    }
    if (/^andet$/i.test(e) && /samling kræves/i.test(v)) {
      e = "Samling";
      v = /ingen samling/i.test(v) ? "Leveres samlet" : v.replace(/^(enkel )?samling kræves/i, "Skal samles");
    }
    v = v.replace(/(\d) centimeter\b/g, "$1 cm").replace(/(\d) kilo\b/g, "$1 kg").replace(/\b([a-zæøå]+(?: [a-zæøå]+)?) \1\b/g, "$1").replace(/[,;]\s*$/, "");
    if (t.mal.length && (e.length > 60 || /\. [a-zæøå]/.test(v)))
      continue;
    if (/^vægt pakke$|^bruttovægt$/i.test(e))
      e = "Pakkens vægt";
    if (/^(max|maksimal|maks\.) (vægt|belastning)$/i.test(e) || /^(bæreevne|belastning)$/i.test(e))
      e = "Maks. belastning";
    if (/^(leveres med|indhold|medfølger ved levering)$/i.test(e))
      e = "Medfølger";
    if (t.bort.includes(e.toLowerCase()) || t.mal.some(([k]) => k.toLowerCase() === e.toLowerCase()) || mal.some(([k, w]) => k === e && w === v))
      continue;
    mal.push(fin(e, v));
  }
  mal.push(...t.mal.map(([e, v]) => fin(e, v)));
  const vikt = (e: string) => { const i = SIST.indexOf(e); return i < 0 ? 0 : i + 1; };
  mal.sort((a, b) => vikt(a[0]) - vikt(b[0]));
  const sak = [...t.sakerhet];
  for (const l of sakerhet(p.plainDescription ?? "")) {
    if (!/^(max(imal|\.)?\s?(last|belastning)|belastning|maxbelastning|levereras med tippskydd)/i.test(l))
      continue;
    if (t.sakerhet.some((y) => /\d\s?kg/.test(y)) && !/tippskydd/i.test(l))
      continue;
    const x = oversatt(l, bok);
    if (!x.saknas.length && !sak.some((s) => /belastning|vippesikring/i.test(s) && /belastning|vippesikring/i.exec(s)![0].toLowerCase() === (/belastning|vippesikring/i.exec(x.da) ?? [""])[0].toLowerCase()))
      sak.push(fin("", stor(x.da))[1]);
  }
  if (plats[0] === "skobaenke-og-entremoebler") {
    const knage = (x: string) => x.replace(/\b([Kk])rog(en|ene|e)?\b/g, (_, k, e) => k + (({ e: "nager", en: "nagen", ene: "nagerne" } as Record<string, string>)[e] ?? "nage"));
    for (const r of mal) {
      r[0] = knage(r[0]);
      r[1] = knage(r[1]);
    }
    sak.forEach((x, i) => { sak[i] = knage(x); });
  }
  const s = snapshot(p, kort);
  const namnPa = (v: string) => { if (t.val[v])
    return t.val[v]; const x = oversatt(v, bok); if (x.saknas.length)
    varn.push(`val utan ord: ${v}`); return stor(x.da); };
  const val = s.val.map((o) => ({ namn: t.val[o.namn] ?? OPT[o.namn] ?? namnPa(o.namn), varden: o.varden.map((w) => ({ ...w, namn: namnPa(w.namn) })) }));
  const varianter = s.varianter.map((v) => ({ ...v, val: v.val.map(namnPa) }));
  fyll(t, mal, val, plats[0]);
  const tal = (x: string) => parseFloat(String(x).replace(",", "."));
  const vagt = mal.find(([k]) => k === "Pakkens vægt") ?? mal.find(([k]) => k === "Vægt");
  const pm = mal.find(([k]) => k === "Pakkens mål");
  const kg = vagt ? Math.max(...(vagt[1].match(/\d+(?:,\d+)?(?= ?kg)/g) ?? []).map(tal)) : NaN;
  const cm = pm ? Math.max(...(pm[1].match(/\d+(?:,\d+)?/g) ?? []).map(tal)) : NaN;
  const forled = t.namn.split(/ – |, | med /)[0];
  const titel = t.titel ?? (t.namn.length <= MAX_TITEL ? t.namn : forled.length >= 14 && forled.length <= MAX_TITEL ? forled : avkortad(t.namn));
  const beskrivning = t.beskrivning ?? meningar(t.intro, 155);
  if (beskrivning.length < 50)
    varn.push(`beskrivning för kort: ${beskrivning}`);
  return { varn, rad: { _id: p.id, namn: t.namn, adress: adressAv(t.namn), svenskAdress: p.slug, aktiv: true, kategori: plats[0], ordning: plats[1], titel, beskrivning,
      text: { intro: t.intro, stycken: t.stycken, punkter: t.punkter, mal, ...(t.skotsel ? { skotsel: t.skotsel } : {}), fragor: t.fragor, sakerhet: sak }, val, varianter, bilder: s.bilder, kortbilder: s.bilder.slice(0, 2), ...facetter(val, mal),
      ...(Number.isFinite(kg) || Number.isFinite(cm) ? { paket: { ...(Number.isFinite(kg) ? { kg } : {}), ...(Number.isFinite(cm) ? { cm } : {}) } } : {}) } };
}
