// Produktsidans brödsmula: Hem / avdelning / underkategori / produkt.
//
// Brödsmulan visade bara avdelningen, alltså Hem / Möbler / produkt. De
// smala sökordskategorierna (Snurrfåtöljer, Hörnskrivbord, Massagebänkar …)
// fick därför ingen länk från sina egna produkter. Bläddringsraden länkar
// visserligen till ett avsnitt, men det är det första i menyordningen. Mätt
// 2026-09-24 på 40 produkter som ligger i flera underkategorier: 5 länkade till
// sin smalaste. De åtta hörnskrivborden länkade till Dator & Gaming, och
// massagebänkarna till Massage & Återhämtning.
//
// Regeln: den SMALASTE underkategorin produkten ligger i, räknat i produkter
// på kategorisidan, och bara om den sidan får indexeras. Avdelningen blir
// underkategorins förälder, så att kedjan alltid är sammanhängande. En
// underkategori med 1–4 produkter hoppas över, eftersom den sidan är noindex.
// Ligger produkten inte i någon indexerbar underkategori gäller den gamla
// regeln: första avdelningen, annars första kategorin.
//
// Tröskeln skickas in (categoryIndexable) i stället för att importeras, så att
// modulen saknar beroenden och går att testa med node --test. Regeln har
// fortfarande bara en definition, i lib/category-threshold.ts.

// ── TRE NIVÅER (Leonard 2026-12-30, runda S20) ──────────────────────────────
//
// Den smalaste var oftast rätt men inte alltid. Mätt på alla 15 354 varor den
// 30 december: 37 massagefåtöljer visades under Skönhet & Hälsa / Massage &
// Återhämtning, 11 skoskåp under Klädhängare & hallmöbler och sex sidobord
// under Avlastningsbord. Nu avgörs det i tur och ordning (lib/typsidor.ts):
//   1. typsidan (Barstolar), sedan en egen sort (Sidobord), sist en samling
//      som blandar sorter (Förvaring & Organisering),
//   2. mellan två sorter den som varans namn säger,
//   3. annars den smalaste, som förut.
// Hör typen till en samling som varan också ligger i visas den emellan:
// "Möbler / Skrivbord / Höj- & sänkbara skrivbord". Så behåller de gamla
// sidorna sina länkar när typerna får egna.
//
// Reglerna skickas in av samma skäl som tröskeln: modulen är fri från importer.

export type BrodsmuleKategori = { id: string; name: string; slug: string; parentId: string | null };

export type BrodsmuleRegler<C> = {
  /** Varans namn. Utan det gäller bara sorten och storleken. */
  namn?: string;
  /** 0 = typsida, 1 = egen sort, 2 = samling (lib/typsidor.ts). */
  sortklass?: (slug: string) => number;
  /** Samlingen en typsida hör till (lib/typsidor.ts). */
  moderFor?: (kategori: C, alla: readonly C[]) => C | undefined;
};

const SMA = (s: string) => s.toLocaleLowerCase("sv-SE");

/** Det som avslutar namnets huvudfras: preposition, tankstreck, komma, parentes eller kolon. */
const SLUT = /\s(?:med|för|i|på|till|och|av|utan|från|under|över|mot|vid|som|samt|inklusive|per|eller|ur|åt|om)\s|\s?[–—]\s?|\s-\s|[|,(:;+]/i;

/** "Smalt sidobord med eluttag och USB" → "smalt sidobord". */
export function huvudfras(namn: string): string {
  const s = namn.trim();
  const m = SLUT.exec(s);
  return SMA(m && m.index > 1 ? s.slice(0, m.index) : s).trim();
}

// Bläddringsraden frågar efter brödsmulan för varje vara i katalogen (15 354 den
// 30 december 2026). Kategorinamnets ord och listan med avdelningar räknas därför
// en gång per namn och en gång per lista, inte en gång per vara.
const STAMMAR = new Map<string, readonly string[]>();
const AVDELNINGAR = new WeakMap<object, Map<string, BrodsmuleKategori>>();

/** Orden i kategorinamnet, utan pluraländelse: "Skoskåp & skobänkar" → skoskåp, skobänk. */
function stammar(kategorinamn: string): readonly string[] {
  const fanns = STAMMAR.get(kategorinamn);
  if (fanns) return fanns;
  const ut = SMA(kategorinamn)
    .split(/[^a-zåäöéü]+/)
    .filter((o) => o.length >= 4 && !["till", "barn", "tillbehör"].includes(o))
    .map((o) => o.replace(/möbler$/, "möb").replace(/speglar$/, "spegel").replace(/(or|ar|er)$/, ""))
    .filter((o) => o.length >= 3);
  STAMMAR.set(kategorinamn, ut);
  return ut;
}

export function valjBrodsmula<C extends BrodsmuleKategori>(
  egna: C[],
  alla: C[],
  antal: Map<string, number>,
  indexerbar: (antal: number) => boolean,
  regler: BrodsmuleRegler<C> = {},
): { avdelning?: C; moder?: C; underkategori?: C } {
  let avdelningar = AVDELNINGAR.get(alla) as Map<string, C> | undefined;
  if (!avdelningar) AVDELNINGAR.set(alla, (avdelningar = new Map(alla.filter((c) => c.parentId === null).map((c) => [c.id, c]))));
  const fras = regler.namn ? huvudfras(regler.namn) : "";
  /** Lägst först: sort, om namnet säger något annat, antal varor. */
  const rang = (c: C): [number, number, number] => {
    const klass = regler.sortklass ? regler.sortklass(c.slug) : 1;
    // Samlingarnas namn är vida ("Lyft & transport"), så där får namnet inte avgöra.
    const annat = klass < 2 && fras && !stammar(c.name).some((s) => fras.includes(s)) ? 1 : 0;
    return [klass, annat, antal.get(c.id) || 0];
  };
  let bast: { c: C; r: [number, number, number] } | undefined;
  for (const c of egna) {
    if (!c.parentId || !avdelningar.has(c.parentId) || !indexerbar(antal.get(c.id) || 0)) continue;
    const r = rang(c);
    if (bast) {
      const d = r[0] - bast.r[0] || r[1] - bast.r[1] || r[2] - bast.r[2];
      if (d > 0 || (d === 0 && c.slug >= bast.c.slug)) continue;
    }
    bast = { c, r };
  }
  const underkategori = bast?.c;
  if (!underkategori) return { avdelning: egna.find((c) => c.parentId === null) || egna[0] };
  const avdelning = avdelningar.get(underkategori.parentId as string);
  const samling = regler.moderFor?.(underkategori, alla);
  const moder =
    samling && egna.some((c) => c.id === samling.id) && indexerbar(antal.get(samling.id) || 0) ? samling : undefined;
  return moder ? { avdelning, moder, underkategori } : { avdelning, underkategori };
}
