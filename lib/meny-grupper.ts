// lib/meny-grupper.ts
//
// Rubrikerna i mega-menyn: avdelning › grupp › kategori.
//
// VARFÖR. Wix-trädet har två nivåer, och Möbler fick 25 underkategorier i en
// lång rad. Nästan alla stora butiker visar tre nivåer i menyn (jämförelsen
// 2026-09-30: IKEA, JYSK, Chilli, Trademax, Furniturebox, vidaXL, Aosom, Zooplus,
// Arken Zoo). Möbler delas efter rum, Husdjur efter djur, och så vidare.
//
// Grupperna är bara rubriker i menyn. Varje underkategori har kvar sin sida
// och sin adress (/kategori/<slug>). Därför ligger grupperna i koden och inte i
// Wix: en tredje nivå i Wix hade krävt nya sidor och flyttat adresser.
//
// ☠️ INGEN UNDERKATEGORI FÅR FÖRSVINNA UR MENYN. En kategori som saknas här
// hamnar under "Mer" sist, så en ny kategori i Wix syns direkt. Länkarna måste
// ligga i HTML:en för Googles skull (se lib/meganav-ssr.test.ts).
//
// En slug här som inte finns i menyn gör ingenting. Dolda kategorier kommer
// inte med i Wix-frågan, och kategorier utan köpbara produkter sållas bort i
// getCollections och buildCategoryTree. En grupp utan en enda synlig kategori
// visas inte alls. Därför står alla VEVOR-trädets nya underkategorier
// (2026-10-31) redan här, också de i de gamla avdelningarna, fast de flesta är
// dolda: de dyker upp under sin rubrik när de visas i Wix, utan en ny deploy.
// Företag & Proffs, Skönhet & Hälsa och Jul & Högtider har inga rubriker.
//
// Ren modul utan importer, så node --test kör den direkt.

/** `under`: sort → samlingen den ritas under, som en smal rad. */
export type MenyGrupp = { rubrik: string; slugs: string[]; under: Record<string, string> };

// ── Avdelningarnas ordning ──────────────────────────────────────────────────
//
// Menyn, mobilmenyn, kategorilistan på kategorisidorna och Om oss visar
// avdelningarna i den här ordningen (Leonards ja på VEVOR-trädet 2026-10-31).
// Förut sorterades de efter antal produkter, och då hade VEVOR:s verktyg och
// maskiner hamnat först i menyn så fort de publicerades.
// MAIN_GROUPS i lib/category-groups.ts (korten på /butik och startsidan) följer
// samma ordning, och lib/meny-grupper.test.ts håller ihop dem.
//
// Namnen är Wix-namnen. En avdelning som saknas här hamnar sist, störst först.
export const AVDELNINGSORDNING: readonly string[] = [
  "Hem & Inredning",
  "Möbler",
  "Kök & Husgeråd",
  "Trädgård & Utemöbler",
  "Bygg & Renovering",
  "Barn & Familj",
  "Skönhet & Hälsa",
  "Husdjur",
  "Sport & Fritid",
  "Jul & Högtider",
  "Verktyg & Maskiner",
  "Bil & Garage",
  "Företag & Proffs",
];

/** Avdelningarna i menyns ordning. Okända sist, störst först. Ändrar inte listan. */
export function ordnaAvdelningar<T extends { name: string; count: number }>(avdelningar: readonly T[]): T[] {
  const plats = (namn: string) => {
    const i = AVDELNINGSORDNING.indexOf(namn);
    return i === -1 ? AVDELNINGSORDNING.length : i;
  };
  return [...avdelningar].sort((a, b) => plats(a.name) - plats(b.name) || b.count - a.count);
}

// EN LISTA I LISTAN ÄR EN SAMLING OCH DESS SORTER: den första ritas som vanligt,
// och de andra som smala rader med mindre bild under den. Runda S20 (2026-12-30)
// lade till 88 typsidor (lib/typsidor.ts), och med lika höga rader blev Möblers
// panel högre än en vanlig skärm. Rubrikernas ordning är vald så att kolumnerna
// blir jämnhöga: datorns meny fyller fyra kolumner i den här ordningen.
type Rad = string | readonly [string, ...string[]];
const G = (rubrik: string, ...rader: Rad[]): MenyGrupp => ({
  rubrik,
  slugs: rader.flat(),
  under: Object.fromEntries(rader.flatMap((r) => (typeof r === "string" ? [] : r.slice(1).map((s) => [s, r[0]])))),
});

export const MENY_GRUPPER: Record<string, MenyGrupp[]> = {
  mobler: [
    G("Soffor & fåtöljer", ["soffor-baddsoffor", "baddsoffor", "hornsoffor"], ["fatoljer", "snurrfatoljer", "oronlappsfatoljer", "baddfatoljer", "uppresningsfatoljer", "gungstolar", "massagestolar"], "sittpuffar-fotpallar"),
    G("Vardagsrum", ["soffbord-smabord", "sidobord"], "tv-bankar", "bokhyllor", "sideboards-vitrinskap", "rumsavdelare"),
    G("Matplats", ["matbord-stolar", "matgrupper", "klaffbord", "matstolar-koksstolar", "barstolar", "barbord", "pallar", "bordsben"]),
    G("Sovrum", ["sangar-sovrum", "nattduksbord"], "sminkbord", "byraer", ["garderober-kladstall", "kladstallningar"], "sittbankar-forvaringsbankar"),
    G("Hall", ["skoskap-skobankar", "skohyllor-skostall"], "avlastningsbord-konsolbord", "kladhangare-hallmobler"),
    G("Kontor & gaming", ["kontorsstolar", "gamingstolar", "knastolar", "arbetsstolar-sadelstolar"], ["skrivbord", "hoj-sankbara-skrivbord", "hornskrivbord"], ["kontorstillbehor", "hurtsar-arkivskap", "whiteboards-anslagstavlor"]),
  ],
  "hem-inredning": [
    G("Inredning", "dekoration-prydnad", "konstvaxter", "speglar", "mattor", "gardinstanger-gardinskenor"),
    G("Belysning", ["belysning", "taklampor", "bordslampor", "golvlampor"], "takflaktar"),
    G("Förvaring", ["forvaring-organisering", "forvaringslador", "smyckeskrin-smyckesskap"], "kassaskap", "shoppingvagnar"),
    G("Badrum & tvätt", ["badrumsskap", "medicinskap", "badrumsspeglar"], "badrum-hemtextil", "tvattkorgar", ["tvatt-stad", "torkstallningar"]),
    G("Värme", "elkaminer", "varmeflaktar", "gnistskydd", "elementskydd"),
    G("Teknik i hemmet", "smart-hem-sakerhet", ["hemelektronik-tillbehor", "projektordukar"], "hushallsapparater"),
  ],
  "kok-husgerad": [
    G("Apparater", ["koksmaskiner-apparater", "pizzaugnar", "vattenfilter"], "vattenkokare-brodrostar", "miniugnar-airfryers", "kottkvarnar-charkuteri"),
    G("Kyla & glass", "kyl-frys", "ismaskiner", ["glass-is-dessertmaskiner", "slushmaskiner"]),
    G("Kök & servering", "koksredskap-tillbehor", "koksoar-koksvagnar", ["matforvaring-koksorganisering", "koksskap-skafferiskap"], "serveringsvagnar-rullvagnar", "vinstall-vinkylar", "soptunnor"),
  ],
  "tradgard-utemobler": [
    G("Utemöbler", ["utemobler", "utesoffor-loungegrupper", "balkongmobler", "tradgardsbankar", "dynboxar-forvaringsboxar", "solsangar-solstolar", "hammockar"], "hangmattor-hangstolar"),
    G("Dekor", ["tradgardsdekor-belysning", "solcellslampor"], "fagelmatare-fladdermusholkar"),
    G("Sol & skugga", ["solskydd-paviljonger", "parasoller", "markiser", "pergolor", "paviljonger", "partytalt", "insynsskydd", "skarmtak-entretak"]),
    G("Trädgårdsarbete", "tradgardsmaskiner", ["tradgardsanlaggning-konstgras", "rabattkanter", "markduk-ograsduk"], ["staket-grindar", "honsnat-stangsel"]),
    G("Grill, värme & bad", ["grill-utekok", "kolgrillar"], "eldkorgar-eldstader", "terrassvarmare-infravarmare", ["pool-spa", "poolpumpar-poolfilter", "bastu-bastuaggregat"]),
    G("Förråd", ["redskapsbodar-forrad", "garagetalt", "vedstall-vedbodar"]),
    G("Odling", ["vaxthus-odling", "vaxthus", "tunnelvaxthus", "vaxtlampor-inomhusodling"], ["odlingslador", "blomlador-balkonglador"], "blomstall-vaxthyllor", ["tradgardsskotsel-bevattning", "komposter", "slangvindor"]),
  ],
  husdjur: [
    G("Hund", "hundbaddar-hundsoffor", "hundburar", "hundkojor", "hundgrindar", "hundtrappor-hundramper", "valphagar-hundhagar", "hundvagnar", "selar-koppel-transport"),
    G("Katt", "klostrad", "kattlador", "katthus"),
    G("Smådjur, fåglar & reptiler", "kaninburar-marsvinsburar", "hamsterburar-gnagarburar", "honshus-honsgardar", "fagelburar", "terrarier"),
    G("För alla djur", "mat-vattenskalar", ["lek-tillbehor-for-husdjur", "kattluckor-hundluckor"], "palsvard-skotsel"),
  ],
  "barn-familj": [
    G("Leksaker", ["leksaker-spel", "leksakskok"], "gunghastar-gungdjur", "baby-smabarn"),
    G("Åkfordon", "elbilar-for-barn", "motorcyklar-for-barn", "sparkcyklar-for-barn", "balanscyklar-trehjulingar"),
    G("Barnrum", ["barnmobler", "barnbord-barnskrivbord", "barnfatoljer-barnsoffor", "leksaksforvaring-barnbokhyllor"], "barngrindar"),
    G("Utelek", ["utelek-spel", "gungstallningar", "hoppborgar", "studsmattor"], "klatterstallningar", "rutschkanor", "lekstugor-lektalt", "sandlador"),
  ],
  "sport-fritid": [
    G("Träning", ["traning-gym", "hemmagym-kraftstationer", "hantlar-hantelset", "traningsbankar", "motionscyklar", "roddmaskiner", "boxningssackar", "pilates-yoga", "viktvastar", "traningsmattor-gymgolv"], "traningsklader"),
    G("Spel & bollsport", ["spel-bordsspel", "biljardbord-spelbord", "darttavlor"], ["bollsport", "basketkorgar", "fotbollsmal"]),
    G("Fritid", "talt", "taktalt", ["camping-kylboxar", "kylboxar-bilkylskap", "campingstolar-campingbord"], "friluftsliv-resa", ["bat-vattensport", "kajak-sup"], "jakt-fiske"),
    G("Cykel", ["cyklar-cykeltillbehor", "cykelvagnar-cykelkarror", "cykelstall"]),
    G("Hobby", ["hobby-musik", "musikinstrument"], "hantverk-somnad"),
  ],
  // VEVOR-trädet 2026-10-31. Avdelningen hette Verktyg & Fordon, och bilen,
  // släpet och elbilsladdningen har flyttat till Bil & Garage. Verktyg &
  // Hemmafix blandade sågbockar med dörrar och är upplöst (runda S20).
  "verktyg-maskiner": [
    G("Elverktyg & maskiner", "elverktyg", "verkstadsmaskiner", "svetsning", "kompressorer-tryckluft", "hogtryckstvattar-rengoring", "inspektionskameror-endoskop", "verktygstillbehor"),
    G("Handverktyg", ["handverktyg", "hylsnyckelsatser-verktygssatser", "momentnycklar", "vattenpass-lasrar", "skruvstad-stad"]),
    G("Förvaring & lyft", "verktygsvagnar-verktygslador", ["lyft-transport", "sackkarror-transportvagnar", "telfrar-lyftblock", "lyftbord-pallyftare"], "stegar-stallningar"),
    G("Arbetskläder", "arbetsklader-skydd"),
  ],
  "bil-garage": [
    G("Verkstad", "domkrafter-billyftar", "verkstadsutrustning", "bilverktyg", ["garageinredning", "arbetsbankar", "lagerhyllor-garagehyllor"]),
    G("Bil & mc", "bildelar", ["biltillbehor", "bilstereo-subwoofers"], "takracken-lastbarare", "vinschar", "flakboxar-pickuptillbehor", "bensindunkar-bransletankar", "mc-lyftar-mc-tillbehor"),
    G("Släp & husbil", ["bil-slap", "spannband-lastsakring"], "husbil-husvagn", "dieselvarmare"),
    G("Laddning & solenergi", ["elbilsladdning-solenergi", "elbilsladdare-laddkablar"]),
  ],
  "bygg-renovering": [
    G("VVS & el", "vvs-vatten", "pumpar", "el-installation", "varme-ventilation-ac"),
    G("Badrum & kök", ["badrumsrenovering", "duschset-takduschar", "duschvaggar-duschdorrar", "handfat-tvattstall", "blandare-kranar"], "diskhoar-diskbankar"),
    G("Golv, färg & dörrar", "golv-golvverktyg", ["farg-tapet", "fargsprutor"], ["dorrar-dorrbeslag", "skjutdorrar-skjutdorrsbeslag", "kodlas-dorrlas"], "brevlador-paketlador", "beslag-jarnvaror"),
    G("Bygg", ["byggmaterial-byggverktyg", "akustikpaneler-vaggpaneler"], ["trall-racken", "ledstanger-trappracken"]),
  ],
  // Företag & Proffs har fem underkategorier och inga rubriker: de visas i
  // Wix ordning, som Skönhet & Hälsa.
};

/**
 * Underkategorierna i menyns ordning, under sina rubriker. Varje underkategori
 * kommer med exakt en gång. De som inte står i MENY_GRUPPER hamnar sist under
 * "Mer" (eller utan rubrik, om avdelningen inte har några grupper alls).
 *
 * `smala`: sorterna som ritas som en smal rad under sin samling, med en lite
 * mindre bild. Saknas samlingen i menyn (inga varor just nu) får sorten en
 * vanlig rad, så att den inte ser ut att höra till raden ovanför.
 *
 * ☠️ Varje rad har en bild. Till 2026-12-31 ritades sorterna utan, för att
 * visa vad som hör till vad, och Leonard läste luckorna som bilder som saknas.
 */
export function grupperaUnderkategorier<T extends { slug: string }>(
  avdelning: string,
  subs: readonly T[],
): { rubrik: string | null; subs: T[]; smala: ReadonlySet<string> }[] {
  const grupper = MENY_GRUPPER[avdelning];
  const inga: ReadonlySet<string> = new Set();
  if (!grupper) return subs.length ? [{ rubrik: null, subs: [...subs], smala: inga }] : [];
  const bySlug = new Map(subs.map((s) => [s.slug, s]));
  const anvanda = new Set<string>();
  const ut: { rubrik: string | null; subs: T[]; smala: ReadonlySet<string> }[] = [];
  for (const g of grupper) {
    const i = g.slugs.map((s) => bySlug.get(s)).filter((s): s is T => !!s && !anvanda.has(s.slug));
    for (const s of i) anvanda.add(s.slug);
    if (i.length) ut.push({ rubrik: g.rubrik, subs: i, smala: new Set(i.map((s) => s.slug).filter((s) => bySlug.has(g.under[s]))) });
  }
  const rest = subs.filter((s) => !anvanda.has(s.slug));
  if (rest.length) ut.push({ rubrik: "Mer", subs: rest, smala: inga });
  return ut;
}

/** Så många vanliga rader (49 px) ryms i en spalt i datorns meny innan gruppen får delas. */
const SPALTENS_RADER = 9;

/**
 * Är gruppen högre än en spalt i datorns meny? Bara då får den löpa vidare i
 * nästa ("bred" i components/meganav.tsx): annars hamnar en sort ensam överst i
 * en egen spalt, skild från sin samling. En smal rad är 33 px, alltså två
 * tredjedelar av en vanlig.
 */
export function hogreAnEnSpalt(g: { subs: readonly unknown[]; smala: ReadonlySet<string> }): boolean {
  return g.subs.length - g.smala.size / 3 > SPALTENS_RADER;
}

// ── Säsongsavdelningar ──────────────────────────────────────────────────────
//
// Jul & Högtider står i huvudmenyn från september till januari, som Rustas
// Jul- och Halloween-avdelningar. Resten av året är sidan kvar och nås via
// sök, /butik och sina underkategorier, men den tar ingen plats i menyn.
// Månaderna räknas i svensk tid.

/** Avdelningsnamn → månader (1–12) då den står i huvudmenyn. */
export const SASONGSAVDELNINGAR: Record<string, readonly number[]> = {
  "Jul & Högtider": [9, 10, 11, 12, 1],
};

export function manadISverige(d: Date): number {
  const m = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", month: "numeric" }).format(d);
  return Number(m);
}

/** Ska avdelningen stå i huvudmenyn just nu? Alla utom säsongsavdelningarna gör alltid det. */
export function avdelningIHuvudmenyn(namn: string, nu: Date = new Date()): boolean {
  const manader = SASONGSAVDELNINGAR[namn];
  return !manader || manader.includes(manadISverige(nu));
}
