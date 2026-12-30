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

export type MenyGrupp = { rubrik: string; slugs: string[] };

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

// Runda S20 (2026-12-30): 88 typsidor (lib/typsidor.ts). En typ står direkt efter
// sin samling, så att kunden ser vad som hör ihop. Soffor & fåtöljer, Utemöbler,
// Utelek, Cykel, Hobby och Badrum & kök är nya rubriker: utan dem hade kolumnerna
// fått upp till sjutton rader.
export const MENY_GRUPPER: Record<string, MenyGrupp[]> = {
  mobler: [
    { rubrik: "Soffor & fåtöljer", slugs: ["soffor-baddsoffor", "baddsoffor", "hornsoffor", "fatoljer", "snurrfatoljer", "oronlappsfatoljer", "baddfatoljer", "uppresningsfatoljer", "gungstolar", "massagestolar", "sittpuffar-fotpallar"] },
    { rubrik: "Vardagsrum", slugs: ["soffbord-smabord", "sidobord", "tv-bankar", "bokhyllor", "sideboards-vitrinskap", "rumsavdelare"] },
    { rubrik: "Matplats", slugs: ["matbord-stolar", "matgrupper", "klaffbord", "matstolar-koksstolar", "barstolar", "barbord", "pallar", "bordsben"] },
    { rubrik: "Sovrum", slugs: ["sangar-sovrum", "nattduksbord", "sminkbord", "byraer", "garderober-kladstall", "kladstallningar", "sittbankar-forvaringsbankar"] },
    { rubrik: "Hall", slugs: ["skoskap-skobankar", "skohyllor-skostall", "avlastningsbord-konsolbord", "kladhangare-hallmobler"] },
    { rubrik: "Kontor & gaming", slugs: ["kontorsstolar", "gamingstolar", "knastolar", "arbetsstolar-sadelstolar", "skrivbord", "hoj-sankbara-skrivbord", "hornskrivbord", "hurtsar-arkivskap", "whiteboards-anslagstavlor", "kontorstillbehor"] },
  ],
  "hem-inredning": [
    { rubrik: "Inredning", slugs: ["dekoration-prydnad", "konstvaxter", "speglar", "mattor", "gardinstanger-gardinskenor"] },
    { rubrik: "Belysning", slugs: ["belysning", "taklampor", "bordslampor", "golvlampor", "takflaktar"] },
    { rubrik: "Förvaring", slugs: ["forvaring-organisering", "forvaringslador", "smyckeskrin-smyckesskap", "kassaskap", "shoppingvagnar"] },
    { rubrik: "Badrum & tvätt", slugs: ["badrumsskap", "medicinskap", "badrumsspeglar", "badrum-hemtextil", "tvattkorgar", "torkstallningar", "tvatt-stad"] },
    { rubrik: "Värme", slugs: ["elkaminer", "varmeflaktar", "gnistskydd", "elementskydd"] },
    { rubrik: "Teknik i hemmet", slugs: ["smart-hem-sakerhet", "hemelektronik-tillbehor", "projektordukar", "hushallsapparater"] },
  ],
  "kok-husgerad": [
    { rubrik: "Apparater", slugs: ["koksmaskiner-apparater", "vattenkokare-brodrostar", "miniugnar-airfryers", "pizzaugnar", "kyl-frys", "ismaskiner", "glass-is-dessertmaskiner", "slushmaskiner", "kottkvarnar-charkuteri"] },
    { rubrik: "Kök & servering", slugs: ["koksredskap-tillbehor", "koksoar-koksvagnar", "koksskap-skafferiskap", "matforvaring-koksorganisering", "serveringsvagnar-rullvagnar", "vinstall-vinkylar", "vattenfilter", "soptunnor"] },
  ],
  "tradgard-utemobler": [
    { rubrik: "Utemöbler", slugs: ["utemobler", "utesoffor-loungegrupper", "balkongmobler", "tradgardsbankar", "solsangar-solstolar", "hammockar", "hangmattor-hangstolar", "dynboxar-forvaringsboxar"] },
    { rubrik: "Grill, värme & bad", slugs: ["grill-utekok", "kolgrillar", "eldkorgar-eldstader", "terrassvarmare-infravarmare", "pool-spa", "poolpumpar-poolfilter", "bastu-bastuaggregat"] },
    { rubrik: "Sol & skugga", slugs: ["parasoller", "markiser", "pergolor", "paviljonger", "partytalt", "insynsskydd", "solskydd-paviljonger", "skarmtak-entretak"] },
    { rubrik: "Odling", slugs: ["vaxthus", "tunnelvaxthus", "vaxthus-odling", "vaxtlampor-inomhusodling", "odlingslador", "blomlador-balkonglador", "blomstall-vaxthyllor", "komposter", "tradgardsskotsel-bevattning", "slangvindor"] },
    { rubrik: "Trädgårdsarbete", slugs: ["tradgardsmaskiner", "tradgardsanlaggning-konstgras", "rabattkanter", "markduk-ograsduk", "staket-grindar", "honsnat-stangsel"] },
    { rubrik: "Förråd", slugs: ["redskapsbodar-forrad", "garagetalt", "vedstall-vedbodar"] },
    { rubrik: "Dekor", slugs: ["tradgardsdekor-belysning", "solcellslampor", "fagelmatare-fladdermusholkar"] },
  ],
  husdjur: [
    { rubrik: "Hund", slugs: ["hundbaddar-hundsoffor", "hundburar", "hundkojor", "hundgrindar", "hundtrappor-hundramper", "valphagar-hundhagar", "hundvagnar", "selar-koppel-transport"] },
    { rubrik: "Katt", slugs: ["klostrad", "kattlador", "katthus"] },
    { rubrik: "Smådjur, fåglar & reptiler", slugs: ["kaninburar-marsvinsburar", "hamsterburar-gnagarburar", "honshus-honsgardar", "fagelburar", "terrarier"] },
    { rubrik: "För alla djur", slugs: ["mat-vattenskalar", "lek-tillbehor-for-husdjur", "kattluckor-hundluckor", "palsvard-skotsel"] },
  ],
  "barn-familj": [
    { rubrik: "Leksaker", slugs: ["leksaker-spel", "leksakskok", "gunghastar-gungdjur", "baby-smabarn"] },
    { rubrik: "Åkfordon", slugs: ["elbilar-for-barn", "motorcyklar-for-barn", "sparkcyklar-for-barn", "balanscyklar-trehjulingar"] },
    { rubrik: "Barnrum", slugs: ["barnmobler", "barnbord-barnskrivbord", "barnfatoljer-barnsoffor", "leksaksforvaring-barnbokhyllor", "barngrindar"] },
    { rubrik: "Utelek", slugs: ["utelek-spel", "studsmattor", "klatterstallningar", "gungstallningar", "rutschkanor", "lekstugor-lektalt", "hoppborgar", "sandlador"] },
  ],
  "sport-fritid": [
    { rubrik: "Träning", slugs: ["traning-gym", "hemmagym-kraftstationer", "hantlar-hantelset", "traningsbankar", "motionscyklar", "roddmaskiner", "boxningssackar", "pilates-yoga", "viktvastar", "traningsmattor-gymgolv", "traningsklader"] },
    { rubrik: "Spel & bollsport", slugs: ["spel-bordsspel", "biljardbord-spelbord", "darttavlor", "bollsport", "basketkorgar", "fotbollsmal"] },
    { rubrik: "Fritid", slugs: ["talt", "taktalt", "camping-kylboxar", "kylboxar-bilkylskap", "campingstolar-campingbord", "friluftsliv-resa", "bat-vattensport", "kajak-sup", "jakt-fiske"] },
    { rubrik: "Cykel", slugs: ["cyklar-cykeltillbehor", "cykelvagnar-cykelkarror", "cykelstall"] },
    { rubrik: "Hobby", slugs: ["hobby-musik", "musikinstrument", "hantverk-somnad"] },
  ],
  // VEVOR-trädet 2026-10-31. Avdelningen hette Verktyg & Fordon, och bilen,
  // släpet och elbilsladdningen har flyttat till Bil & Garage. Verktyg &
  // Hemmafix blandade sågbockar med dörrar och är upplöst (runda S20).
  "verktyg-maskiner": [
    { rubrik: "Elverktyg & maskiner", slugs: ["elverktyg", "verkstadsmaskiner", "svetsning", "kompressorer-tryckluft", "hogtryckstvattar-rengoring", "inspektionskameror-endoskop", "verktygstillbehor"] },
    { rubrik: "Handverktyg", slugs: ["handverktyg", "hylsnyckelsatser-verktygssatser", "momentnycklar", "vattenpass-lasrar", "skruvstad-stad"] },
    { rubrik: "Förvaring & lyft", slugs: ["verktygsvagnar-verktygslador", "lyft-transport", "sackkarror-transportvagnar", "telfrar-lyftblock", "lyftbord-pallyftare", "stegar-stallningar"] },
    { rubrik: "Arbetskläder", slugs: ["arbetsklader-skydd"] },
  ],
  "bil-garage": [
    { rubrik: "Verkstad", slugs: ["domkrafter-billyftar", "verkstadsutrustning", "bilverktyg", "garageinredning", "arbetsbankar", "lagerhyllor-garagehyllor"] },
    { rubrik: "Bil & mc", slugs: ["bildelar", "biltillbehor", "bilstereo-subwoofers", "takracken-lastbarare", "vinschar", "flakboxar-pickuptillbehor", "bensindunkar-bransletankar", "mc-lyftar-mc-tillbehor"] },
    { rubrik: "Släp & husbil", slugs: ["bil-slap", "spannband-lastsakring", "husbil-husvagn", "dieselvarmare"] },
    { rubrik: "Laddning & solenergi", slugs: ["elbilsladdning-solenergi", "elbilsladdare-laddkablar"] },
  ],
  "bygg-renovering": [
    { rubrik: "VVS & el", slugs: ["vvs-vatten", "pumpar", "el-installation", "varme-ventilation-ac"] },
    { rubrik: "Badrum & kök", slugs: ["badrumsrenovering", "handfat-tvattstall", "blandare-kranar", "duschset-takduschar", "duschvaggar-duschdorrar", "diskhoar-diskbankar"] },
    { rubrik: "Golv, färg & dörrar", slugs: ["golv-golvverktyg", "farg-tapet", "fargsprutor", "dorrar-dorrbeslag", "skjutdorrar-skjutdorrsbeslag", "kodlas-dorrlas", "brevlador-paketlador", "beslag-jarnvaror"] },
    { rubrik: "Bygg", slugs: ["byggmaterial-byggverktyg", "akustikpaneler-vaggpaneler", "trall-racken", "ledstanger-trappracken"] },
  ],
  // Företag & Proffs har fem underkategorier och inga rubriker: de visas i
  // Wix ordning, som Skönhet & Hälsa.
};

/**
 * Underkategorierna i menyns ordning, under sina rubriker. Varje underkategori
 * kommer med exakt en gång. De som inte står i MENY_GRUPPER hamnar sist under
 * "Mer" (eller utan rubrik, om avdelningen inte har några grupper alls).
 */
export function grupperaUnderkategorier<T extends { slug: string }>(
  avdelning: string,
  subs: readonly T[],
): { rubrik: string | null; subs: T[] }[] {
  const grupper = MENY_GRUPPER[avdelning];
  if (!grupper) return subs.length ? [{ rubrik: null, subs: [...subs] }] : [];
  const bySlug = new Map(subs.map((s) => [s.slug, s]));
  const anvanda = new Set<string>();
  const ut: { rubrik: string | null; subs: T[] }[] = [];
  for (const g of grupper) {
    const i = g.slugs.map((s) => bySlug.get(s)).filter((s): s is T => !!s && !anvanda.has(s.slug));
    for (const s of i) anvanda.add(s.slug);
    if (i.length) ut.push({ rubrik: g.rubrik, subs: i });
  }
  const rest = subs.filter((s) => !anvanda.has(s.slug));
  if (rest.length) ut.push({ rubrik: "Mer", subs: rest });
  return ut;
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
