// Det texten inte säger själv: skötsel efter material, två frågor ur tabellen och punkter ur rubrikerna.

import type { Val } from "./bilder";
import type { Markup, Rad } from "./markup";

/** "den", "det" eller "de", så som ingressen själv säger. */
function genus(intro: string): string {
  const m = intro.match(/(?:^|[.!?] )(Den|Det|De) (?=[a-zæøå0-9])/);
  if (m)
    return m[1].toLowerCase();
  const f = intro.match(/\b(den|det|de)\b/i);
  return f ? f[1].toLowerCase() : "den";
}
const PLEJE: [RegExp | null, RegExp | null, string][] = [
  [/kattebakker|hundetoiletter/, null, "Skyl delene med lunkent vand og mild sæbe, og lad dem tørre."],
  [/kradsetraeer|klatrevaegge/, null, "Støvsug plysset, og klip løse tråde af. Efterspænd skruerne en gang imellem."],
  [/juletraeer|kunstige-planter|julepynt/, null, "Støv af med en tør klud eller en blød børste."],
  [/kunstig-haek/, null, "Skyl med vand, og bred bladene ud med hænderne."],
  [/^telte$|garagetelte|pavilloner|solsejl/, null, "Tør dugen af med en fugtig klud, og lad den tørre helt, før du pakker den væk."],
  [/drivhuse/, null, "Skyl dug eller plader med vand, og fjern sne med det samme."],
  [/kulgrill|baalfade/, null, "Tøm asken, når den er kold, og tør delene af."],
  [/braendestativer/, null, "Tør metallet af med en tør klud, når det er koldt."],
  [/parasoller/, null, "Slå den ned, når det blæser op, og gem den tørt."],
  [/hynder$/, null, "Tør hynderne af med en fugtig klud, og gem dem tørt."],
  [/hoensehuse|kaninbure|hundehuse|fuglebure|hamsterbure|kattehuse-ude/, /træ/, "Rengør bunden jævnligt, og giv træet træbeskyttelse, når det trænger."],
  [/hoensehuse|kaninbure|fuglebure|hamsterbure|hundebure|terrarier/, null, "Rengør bunden jævnligt med lunkent vand, og tør efter."],
  [/hundesenge|kattesenge|kattehuse/, null, "Støvsug stoffet, og vask betrækket, når det trænger."],
  [/traening|boksesaekke|haandvaegte|basket|fodbold|gymnastik|massage/, null, "Tør af med en let fugtig klud efter brug, og efterspænd skruerne jævnligt."],
  [null, /spejl/, "Puds spejlet med en blød klud."],
  [null, /kunstlæder|pu-læder|pvc-læder/, "Tør kunstlæderet af med en fugtig klud og mild sæbe."],
  [null, /fløjl|velour/, "Støvsug stoffet med et blødt mundstykke, og dup pletter med en fugtig klud."],
  [null, /rattan/, "Tør flettet af med en fugtig klud, og støvsug hynderne."],
  [/sofa|stole|puffer|baenke|sovestole|laenestole/, /polyester|hør|stof|chenille|bouclé|teddy|plys|fleece/, "Støvsug stoffet, og fjern pletter med en fugtig klud."],
  [null, /bambus/, "Tør bambussen af med en let fugtig klud, og tør efter."],
  [null, /hærdet glas|^glas/, "Puds glasset med en blød klud, og tør resten af med en let fugtig klud."],
  [null, /mdf|spånplade|melamin|krydsfiner|finer|træ/, "Tør af med en let fugtig klud, og tør efter."],
  [null, /stål|metal|jern|aluminium/, "Tør metallet af med en fugtig klud, og tør efter."],
  [null, /plast|pp|pe|hdpe|abs|pvc/, "Tør af med en fugtig klud og mild sæbe."],
  [null, null, "Tør af med en let fugtig klud, og tør efter."],
];
const pleje = (kat: string, mat: string) => PLEJE.find(([k, m]) => (!k || k.test(kat)) && (!m || m.test(mat)))![2];
const punktum = (s: string) => (/[.!?]$/.test(s) ? s : s + ".");

/** Upp till två frågor ur tabellens rader. */
function fragor(t: Markup, mal: Rad[], val: Val[]): Rad[] {
  const g = genus(t.intro ?? "");
  const ut: Rad[] = [];
  const rad = (r: RegExp) => mal.find(([k]) => r.test(k));
  const S = g[0].toUpperCase() + g.slice(1);
  const last = rad(/^Maks\. belastning/);
  if (last && /\d/.test(last[1]) && last[1].length < 90)
    ut.push([`Hvor meget kan ${g} bære?`, punktum(last[1])]);
  const sid = rad(/^Siddehøjde/);
  if (sid && /\d/.test(sid[1]) && sid[1].length < 60)
    ut.push(["Hvad er siddehøjden?", punktum(sid[1])]);
  const kor = rad(/^(Kurvens højde|Kurvhøjde)/);
  if (kor && sid === undefined)
    ut.push(["Hvor højt sidder kurven?", punktum(kor[1])]);
  const fv = val.find((o) => o.namn === "Farve");
  if (ut.length < 2 && fv && fv.varden.length > 1 && fv.varden.length < 9) {
    const n = fv.varden.map((w, i) => (i ? w.namn.toLowerCase() : w.namn));
    ut.push([`Hvilke farver fås ${g} i?`, punktum(n.length > 1 ? `${n.slice(0, -1).join(", ")} og ${n.at(-1)}` : n[0])]);
  }
  const vg = rad(/^Vægt$/);
  if (ut.length < 2 && vg && /\d/.test(vg[1]) && vg[1].length < 40)
    ut.push([`Hvad vejer ${g}?`, punktum(vg[1])]);
  const sam = rad(/^Samling$/);
  if (ut.length < 2 && sam)
    ut.push([`Skal ${g} samles?`, /leveres samlet|ikke/i.test(sam[1]) ? `Nej, ${g} leveres samlet.` : "Ja."]);
  return ut.slice(0, 2);
}

/** Lägger till det som saknas i t (från lasMarkup). */
export function fyll(t: Markup, mal: Rad[], val: Val[], kat: string): void {
  if (!t.punkter.length)
    t.punkter = t.stycken.map(([h]) => h.replace(/\?$/, "")).filter((h) => h.length <= 46).slice(0, 3);
  if (!t.skotsel)
    t.skotsel = pleje(kat, (mal.find(([k]) => k === "Materiale")?.[1] ?? "").toLowerCase() + " " + (mal.find(([k]) => k === "Betræk")?.[1] ?? "").toLowerCase());
  if (!t.fragor.length)
    t.fragor = fragor(t, mal, val);
}
