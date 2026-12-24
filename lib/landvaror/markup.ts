// Texten som skrivs för hand: en rad per del. Formatet står i docs/claude/51-varor-per-land.md.

export type Rad = [string, string];
type Fritext = "namn" | "intro" | "skotsel" | "titel" | "beskrivning" | "sokord";

export interface Markup extends Partial<Record<Fritext, string>> {
  slug: string;
  forsta: string;
  stycken: Rad[];
  fragor: Rad[];
  punkter: string[];
  mal: Rad[];
  bort: string[];
  sakerhet: string[];
  val: Record<string, string>;
}
const FALT: Record<string, Fritext | undefined> = { N: "namn", I: "intro", v: "skotsel", T: "titel", B: "beskrivning", S: "sokord" };
const stor = (s: string) => s.replace(/^([a-zæøå])/, (c) => c.toUpperCase());

/** Ord som låter stela på danska byts på alla ställen på en gång. Namnraden rörs inte av "kan bære", så att adresserna står kvar. */
function puds(m: string): string {
  return m.split("\n").map((l) => {
    let t = l.replace(/\b([Ff])æstnes\b/g, "$1astgøres").replace(/\b([Ff])æstnet\b/g, "$1astgjort").replace(/\b([Ff])æstner?\b/g, (w: string, f: string) => (w.endsWith("er") ? f + "astgør" : f + "astgøre")).replace(/\b([Ff])æstn\b/g, "$1astgør");
    t = t.replace(/([Ff]astg(?:øres|øre|ør|jort)(?:(?![.?!;:]).){0,45}?) i (væggen|selen|halsbåndet)/g, "$1 til $2").replace("til selen, aldrig i halsbåndet", "til selen, aldrig til halsbåndet").replace(/skabe i væggen/g, "skabe til væggen");
    t = t.replace(/([Ff])lødehvid/g, (_, f) => (f === "F" ? "C" : "c") + "remehvid").replace(/ingen værktøj/g, "intet værktøj").replace(/barduneerne/g, "bardunerne").replace(/Hvor høj er (sidde|grill)højden/g, "Hvad er $1højden");
    if (/^[N#@T] /.test(l))
      return t;
    return t.replace(/\b([Bb])ærer (?=(?:op til |højst |mindst |kun |i alt |cirka |mellem )?\d)/g, (_, b) => (b === "B" ? "Kan" : "kan") + " bære ");
  }).join("\n");
}

export function lasMarkup(raa: string): Markup {
  const m = puds(raa);
  const [forsta, ...resten] = m.split("\n");
  const r: Markup = { slug: forsta.slice(2).split(/[\s|]/)[0], forsta, stycken: [], fragor: [], punkter: [], mal: [], bort: [], sakerhet: [], val: {} };
  for (const l0 of resten) {
    const l = l0.trim();
    if (!l)
      continue;
    const t = l.slice(2).trim();
    if (l.startsWith("- ")) {
      const i = t.search(/[?:] /);
      if (i < 0)
        throw new Error(`${r.slug}: rubrik saknas: ${t.slice(0, 60)}`);
      r.stycken.push([t.slice(0, i + (t[i] === "?" ? 1 : 0)), t.slice(i + 2)]);
    }
    else if (l.startsWith("? ")) {
      const i = t.indexOf("? ");
      r.fragor.push([t.slice(0, i + 1), t.slice(i + 2)]);
    }
    else if (l.startsWith("* "))
      r.punkter.push(...t.split(";").map((x) => x.trim()).filter(Boolean));
    else if (l.startsWith("m ")) {
      const i = t.indexOf(": ");
      r.mal.push([t.slice(0, i), stor(t.slice(i + 2))]);
    }
    else if (l.startsWith("x "))
      r.bort.push(...t.split(";").map((x) => x.trim().toLowerCase()));
    else if (l.startsWith("k "))
      r.sakerhet.push(t);
    else if (l.startsWith("o "))
      for (const x of t.split(";")) {
        const [a, b] = x.split("=");
        r.val[a.trim()] = b.trim();
      }
    else {
      const k = FALT[l[0]];
      if (!k || l[1] !== " ")
        throw new Error(`${r.slug}: okänd rad: ${l.slice(0, 60)}`);
      r[k] = r[k] ? `${r[k]} ${t}` : t;
    }
  }
  return r;
}
