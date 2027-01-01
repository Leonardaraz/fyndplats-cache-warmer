// lib/spec-config.ts
//
// Vilka mått- och egenskapsfilter varje kategori erbjuder, och vad de heter
// där. Kategorin FÖRESLÅR, datan AVGÖR: ett reglage visas bara när minst 60 %
// av produkterna i listan har värdet, material också 60 %, övriga knappgrupper
// 40 % (lib/spec-facets.ts, specOversikt). En kategori kan alltså stå med ett filter här som inte syns
// förrän beskrivningarna bär värdet.
//
// VARFÖR PER KATEGORI. Datan finns ofta där den inte hjälper kunden: en
// fåtöljs vikt eller en massagestols effekt står i beskrivningen, men ingen
// väljer fåtölj efter vikt. Listan här är de frågor kunden faktiskt ställer i
// kategorin: sitthöjd på stolar, bredd på hyllor, volym på vattenkokare,
// ålder på leksaker.
//
// NYCKLARNA ÄR BUTIKENS SLUGAR, inte Wix. Sajten bygger kategoriadressen ur
// namnet med asciiSlug (lib/category-slug.ts): "Köksmaskiner & apparater" blir
// koksmaskiner-apparater, "Förvaring & organisering" forvaring-organisering.
// Wix egen slug ("köksmaskiner-apparater", "förvaring-städ") matchar aldrig,
// och så gick 16 kategorier utan filter första kvällen (2026-09-27).
// spec-config.test.ts fäller en nyckel med å, ä, ö eller andra tecken.
//
// ÄRVS NEDÅT. En underkategori utan egen rad får sin huvudkategoris filter.
// Ordningen i listan är ordningen i panelen.
//
// Listor som spänner över hela sortimentet (/alla-produkter, /rea, /populara,
// sökresultaten) får inga måttfilter: en bredd som gäller soffor och
// vattenkokare samtidigt säger ingenting.
//
// Ren modul utan importer utöver typerna, så node --test kör den direkt.

import type { FacettDef, KodNyckel, Nyckel } from "./spec-facets";

/**
 * En nyckel, en nyckel med kategorins eget namn på filtret, eller en
 * knappgrupp begränsad till vissa val: "eg:hj" = egenskaperna hjul och höj-
 * och sänkbar. Egenskaper som inte hör hemma i kategorin visas då inte, även
 * om en produkt där har dem (en timer på en massagefåtölj bland möblerna).
 */
type Rad = (Nyckel | `${KodNyckel}:${string}` | [Nyckel, string])[];

// Egenskaperna (lib/spec-facets.ts, VAL.eg): h hjul, j höj- och sänkbar,
// v vattenavvisande, u UV-skydd, l LED, b batteri, s solcell, f fjärrkontroll,
// t timer.
const STOLAR: Rad = ["sh", "b", "ml", "ky", "m"];
const BORD: Rad = ["b", "d", "h", "fo", "m"];
const SKAP: Rad = ["b", "h", "d", "m"];
const TAKTALT: Rad = [["b", "Längd"], ["d", "Bredd"], "h", "eg:vu", "m"];
const BURAR: Rad = [["b", "Längd"], ["d", "Bredd"], "h", "m"];
const SMADJURSBURAR: Rad = [["b", "Längd"], ["d", "Bredd"], "h", "vn", "m"];
const APPARATER: Rad = ["w", "l", "b", "h", "eg:ft"];
const PYNT: Rad = ["h", "b", "eg:lbst", "m"];
const BARNFORDON: Rad = ["a", "ml", "eg:f", "m"];
const VAGNAR: Rad = ["b", "d", "h", "eg:h", "m"];
const SPEGLAR: Rad = [["h", "Höjd"], "b", "fo", "pl", "eg:l", "m"];
const DJURTILLBEHOR: Rad = ["dj", "b", "h", "m"];

const KATEGORIER: Record<string, Rad> = {
  // ── Hem & Inredning ──
  "hem-inredning": ["b", "h", "d", "m"],
  "forvaring-organisering": ["b", "h", "d", "ml", "eg:h", "m"],
  "dekoration-prydnad": PYNT,
  "badrum-hemtextil": ["b", "h", "m"],
  "kalas-fest": PYNT,
  "badrumsskap": ["b", "h", "d", "pl", "eg:l", "m"],
  "julgranar": [["h", "Höjd"], ["b", "Diameter"], "eg:lb", "m"],
  "juldekoration": PYNT,
  "halloweendekoration": PYNT,
  "belysning": ["h", "w", "eg:bsft", "m"],
  "golvlampor": ["h", "w", "eg:bft", "m"],
  "konstvaxter": ["h", "b", "eg:lu", "m"],
  "hushallsapparater": APPARATER,
  "speglar": SPEGLAR,
  "badrumsspeglar": SPEGLAR,
  "verktygsvagnar-verktygslador": ["b", "h", "d", "ml", "ld", "eg:h", "m"],
  "elkaminer": ["w", "b", "h", "pl", "eg:ft"],
  "varmeflaktar": ["w", "h", "pl", "eg:ft"],
  "tvattkorgar": ["l", "h", "eg:h", "m"],
  "gnistskydd": ["b", "h", "m"],
  "elementskydd": ["b", "h", "m"],

  // ── Möbler ──
  "mobler": ["b", "d", "h", "sh", "ml", "eg:hj", "m"],
  "fatoljer": STOLAR,
  "kontorsstolar": STOLAR,
  "massagestolar": [...STOLAR, "eg:ft"],
  "baddfatoljer": STOLAR,
  "snurrfatoljer": STOLAR,
  "oronlappsfatoljer": STOLAR,
  "uppresningsfatoljer": STOLAR,
  "pallar": ["sh", "ml", "ky", "eg:hj", "m"],
  "sittpuffar-fotpallar": ["h", "b", "fo", "ky", "m"],
  "matbord-stolar": ["b", "d", "h", "sh", "sp", "fo", "ky", "m"],
  "matgrupper": ["b", "sp", "fo", "m"],
  "klaffbord": ["b", "d", "h", "sp", "fo", "eg:h", "m"],
  "soffor-baddsoffor": ["b", "d", "sh", "sp", "ky", "m"],
  "soffbord-smabord": [...BORD, "ld", "eg:hjlf"],
  "sidobord": [...BORD, "eg:hj"],
  "nattduksbord": [...BORD, "ld", "eg:l"],
  "barbord": [...BORD, "eg:j"],
  "skrivbord": ["b", "d", "h", "ml", "ld", "eg:hjl", "m"],
  "hornskrivbord": ["b", "d", "h", "eg:jl", "m"],
  "tv-bankar": ["b", "d", "h", "ld", "eg:hlf", "m"],
  "sangar-sovrum": ["sb", "b", "d", "h", "ky", "m"],
  "skoskap-skobankar": SKAP,
  "byraer": ["b", "h", "d", "ld", "m"],
  "bokhyllor": ["b", "h", "d", ["vn", "Hyllplan"], "ml", "pl", "m"],
  "sideboards-vitrinskap": ["b", "h", "d", "ld", "eg:l", "m"],
  "kladhangare-hallmobler": ["b", "h", "d", "pl", "m"],
  "rumsavdelare": ["b", "h", "m"],
  // Runda S19 2026-12-27.
  "sminkbord": ["b", "h", "d", "ld", "eg:l", "m"],
  "avlastningsbord-konsolbord": [...BORD, "ld"],
  "kladstallningar": ["b", "h", "d", "ml", "eg:h", "m"],
  "gungstolar": STOLAR,

  // ── Trädgård & Utemöbler ──
  "tradgard-utemobler": ["b", "d", "h", "eg:vus", "m"],
  "vaxthus": TAKTALT,
  "tunnelvaxthus": TAKTALT,
  "vaxthus-odling": TAKTALT,
  "solskydd-paviljonger": TAKTALT,
  // Runda S19 2026-12-27.
  "pergolor": TAKTALT,
  "paviljonger": TAKTALT,
  "partytalt": TAKTALT,
  "parasoller": [["b", "Bredd"], "h", "eg:us", "m"],
  "markiser": ["b", ["d", "Utfall"], "eg:vu", "m"],
  "insynsskydd": ["b", "h", "eg:u", "m"],
  "hammockar": ["b", "sp", "ml", "eg:vu", "m"],
  "hangmattor-hangstolar": ["b", "h", "ml", "m"],
  "solsangar-solstolar": [["b", "Längd"], "ml", "eg:h", "m"],
  "redskapsbodar-forrad": TAKTALT,
  "garagetalt": TAKTALT,
  "skarmtak-entretak": ["b", "d", "m"],
  "utemobler": ["b", "sh", "ml", "sp", "eg:vu", "m"],
  "grill-utekok": ["br", "b", "h", "eg:h", "m"],
  "tradgardsdekor-belysning": ["h", "b", "eg:lbs", "m"],
  "odlingslador": ["b", "d", "h", "m"],
  "blomstall-vaxthyllor": ["b", "h", "d", ["vn", "Hyllplan"], "m"],
  "vedstall-vedbodar": SKAP,
  "eldkorgar-eldstader": [["b", "Diameter"], "h", "fo", "m"],
  "terrassvarmare-infravarmare": ["w", "h", "br"],
  "utelek-spel": ["a", "b", "m"],

  // ── Bygg & Renovering ── (avdelningen har ingen egen rad)
  "brevlador-paketlador": ["b", "h", "d", "m"],
  "fargsprutor": ["w", "l", "kg"],
  "diskhoar-diskbankar": ["b", "d", "h", "m"],

  // ── Husdjur ──
  "husdjur": ["dj", ["b", "Längd"], ["d", "Bredd"], "h", "m"],
  "klostrad": [["h", "Höjd"], ["b", "Bredd"], "vn", "ml", "m"],
  "katthus": SMADJURSBURAR,
  "burar-klader-tillbehor": ["dj", ["b", "Längd"], ["d", "Bredd"], "h", "m"],
  "kaninburar-marsvinsburar": SMADJURSBURAR,
  "hamsterburar-gnagarburar": SMADJURSBURAR,
  "hundburar": [...BURAR, "eg:h"],
  "hundkojor": BURAR,
  "honshus-honsgardar": SMADJURSBURAR,
  "valphagar-hundhagar": BURAR,
  "terrarier": BURAR,
  "hundvagnar": ["ml", "kg", "m"],
  "hundbaddar-hundsoffor": [["b", "Längd"], ["d", "Bredd"], "m"],
  "kattlador": ["b", "h", "m"],
  "mat-vattenskalar": ["dj", "l", "m"],
  "selar-koppel-transport": ["dj", "ml", "m"],
  "lek-tillbehor-for-husdjur": DJURTILLBEHOR,
  "hundtrappor-hundramper": ["h", "ml", ["b", "Längd"], "m"],

  // ── Barn & Familj ──
  "barn-familj": ["a", "ml", "eg:bf", "m"],
  "leksaker-spel": ["a", "eg:bf", "m"],
  "baby-smabarn": ["a", "ml", "eg:b", "m"],
  "rutschkanor": ["a", "ml", "m"],
  "studsmattor": ["a", "ml", ["b", "Diameter"], "m"],
  "gungstallningar": ["a", "ml", "h", "m"],
  "elbilar-for-barn": BARNFORDON,
  "motorcyklar-for-barn": BARNFORDON,
  "sparkcyklar-for-barn": ["a", "ml", "m"],
  "gunghastar-gungdjur": ["a", "ml", "eg:b", "m"],
  "barnmobler": ["a", "h", "ml", "eg:j", "m"],
  "leksakskok": ["a", "h", "eg:b", "m"],
  "sandlador": ["b", "m"],

  // ── Sport & Fritid ──
  "sport-fritid": ["ml", "kg", "m"],
  "traning-gym": ["ml", "kg", "m"],
  "traningsbankar": ["ml", "kg", "m"],
  "motionscyklar": ["ml", "kg", "m"],
  "hantlar-hantelset": ["kg", "m"],
  "boxningssackar": ["kg", "h", "m"],
  "friluftsliv-resa": ["kg", "eg:vus", "m"],
  "talt": [["b", "Längd"], ["d", "Bredd"], "h", "kg"],
  "taktalt": [["b", "Längd"], ["d", "Bredd"], "h", "kg"],
  "cyklar-cykeltillbehor": ["ml", "kg", "eg:bl", "m"],

  // ── Kök & Husgeråd ──
  "kok-husgerad": ["w", "l", "b", "h", "eg:t", "m"],
  "koksmaskiner-apparater": APPARATER,
  "miniugnar-airfryers": APPARATER,
  "ismaskiner": ["w", "b", "h", "l", "kg"],
  "vattenkokare-brodrostar": ["l", "w"],
  "soptunnor": ["l", "b", "h", "eg:h", "m"],
  "koksoar-koksvagnar": VAGNAR,
  "serveringsvagnar-rullvagnar": VAGNAR,
  "vinstall-vinkylar": ["b", "h", "eg:l", "m"],
  "koksredskap-tillbehor": ["m"],
  "servering-glas": ["m"],

  // ── Elektronik (dold i Wix sedan 2026-09-30; raderna står kvar för gamla länkar) ──
  "elektronik-tillbehor": ["w", "eg:bf", "m"],
  "dator-gaming": ["ml", "b", "eg:l", "m"],
  "projektordukar": ["b", "eg:f"],

  // ── Kategoriflytten 2026-09-30 ──
  // Nya underkategorier med egen fråga, och de två nya avdelningarna. De nya
  // under Möbler, Hem och Husdjur som saknas här ärver sin förälder.
  "gamingstolar": STOLAR,
  // Runda S15 2026-10-03.
  "knastolar": STOLAR,
  "garderober-kladstall": SKAP,
  "smart-hem-sakerhet": ["w", "eg:bsf", "m"],
  "tvatt-stad": ["w", "l", "b", "h", "eg:h", "m"],
  "kyl-frys": ["l", "b", "h", "m"],
  "spel-bordsspel": ["b", "h", "m"],
  "bollsport": ["b", "h", "m"],
  "fotbollsmal": ["b", "h", "m"],
  "hobby-musik": ["b", "h", "m"],
  "jul-hogtider": PYNT,
  // VEVOR-trädet 2026-10-31: Verktyg & Fordon heter Verktyg & Maskiner, och
  // Bil & släp och Elbilsladdning & solenergi ligger under Bil & Garage. Nya
  // underkategorier utan egen rad ärver sin avdelning.
  "verktyg-maskiner": ["kg", "b", "h", "ml", "m"],
  "bil-garage": ["kg", "w", "b", "m"],
  "bil-slap": ["kg", "w", "b", "m"],
  "dieselvarmare": ["w", "kg", "b", "eg:f"],
  "elbilsladdning-solenergi": ["w", "m"],

  // ── Skönhet & Hälsa ──
  "skonhet-halsa": ["ml", "w", "eg:bt", "m"],
  "massage-aterhamtning": ["ml", "w", "eg:bft", "m"],
  "massagebankar": ["ml", "b", "kg"],

  // ── Runda S20 (2026-12-30): typsidorna i lib/typsidor.ts ──
  // En typsida utan rad här får samlingens filter (specDefsFor i
  // lib/list-pages.ts), och utan samling avdelningens. Raderna nedan står här
  // för att typen frågar efter något annat, eller för att avdelningen saknar rad.
  "barstolar": ["sh", "b", "ml", "ky", "eg:j", "m"],
  "matstolar-koksstolar": STOLAR,
  "sittbankar-forvaringsbankar": ["b", "d", "sh", "ml", "ky", "m"],
  "hoj-sankbara-skrivbord": ["b", "d", "ml", "ld", "eg:hl", "m"],
  "skohyllor-skostall": ["b", "h", "d", ["vn", "Hyllplan"], "m"],
  "bordsben": ["h", "ml", "m"],
  "hurtsar-arkivskap": ["b", "h", "d", "ld", "eg:h", "m"],
  "arbetsstolar-sadelstolar": STOLAR,
  "whiteboards-anslagstavlor": ["b", "h", "eg:h", "m"],
  "takflaktar": [["b", "Diameter"], "w", "eg:lft", "m"],
  "forvaringslador": ["l", "b", "h", "d", "eg:h", "m"],
  "smyckeskrin-smyckesskap": ["b", "h", "pl", "ld", "eg:l", "m"],
  "shoppingvagnar": ["l", "ml", "h", "m"],
  "torkstallningar": ["b", "h", "ml", "pl", "eg:h", "m"],
  "pizzaugnar": ["br", "w", "b", "m"],
  "koksskap-skafferiskap": SKAP,
  "vattenfilter": ["l", "b", "h", "m"],
  "slushmaskiner": ["l", "w", "b", "h"],
  "tradgardsbankar": ["b", "sh", "ml", "sp", "m"],
  "dynboxar-forvaringsboxar": ["l", "b", "h", "d", "eg:hvu", "m"],
  "markduk-ograsduk": ["b", "eg:u", "m"],
  "rabattkanter": ["b", "h", "m"],
  "blomlador-balkonglador": ["b", "d", "h", "m"],
  "komposter": ["l", "h", "m"],
  "poolpumpar-poolfilter": ["w", "kg"],
  "bastu-bastuaggregat": ["w", "b", "h", "m"],
  "honsnat-stangsel": ["h", "m"],
  "vaxtlampor-inomhusodling": ["w", "b", "d", "h", "m"],
  "ledstanger-trappracken": ["b", "h", "m"],
  "handfat-tvattstall": ["b", "d", "h", "fo", "m"],
  "blandare-kranar": ["h", "m"],
  "duschset-takduschar": ["b", "h", "m"],
  "duschvaggar-duschdorrar": ["b", "h", "m"],
  "skjutdorrar-skjutdorrsbeslag": ["b", "h", "ml", "m"],
  "kodlas-dorrlas": ["b", "h", "m"],
  "akustikpaneler-vaggpaneler": ["b", "h", "m"],
  "barngrindar": ["b", "h", "m"],
  "leksaksforvaring-barnbokhyllor": ["b", "h", "d", "eg:h", "m"],
  "klatterstallningar": ["a", "ml", "h", "m"],
  "lekstugor-lektalt": ["a", "b", "h", "m"],
  "hoppborgar": ["a", "ml", "b", "m"],
  "fagelburar": BURAR,
  "viktvastar": ["kg", "m"],
  "traningsmattor-gymgolv": ["b", "d", "m"],
  "cykelvagnar-cykelkarror": ["ml", "kg", "b", "m"],
  "cykelstall": ["ml", "b", "h", "m"],
  "kylboxar-bilkylskap": ["l", "w", "kg", "m"],
  "campingstolar-campingbord": ["ml", "kg", "b", "m"],
  "skruvstad-stad": ["b", "kg", "m"],
  "sackkarror-transportvagnar": ["ml", "kg", "h", "m"],
  "telfrar-lyftblock": ["ml", "w", "kg", "h"],
  "lyftbord-pallyftare": ["ml", "h", "kg"],
  "spannband-lastsakring": ["ml", "b", "m"],
  "bensindunkar-bransletankar": ["l", "h", "m"],
  "mc-lyftar-mc-tillbehor": ["ml", "l", "kg", "m"],
  "lagerhyllor-garagehyllor": ["b", "h", "d", ["vn", "Hyllplan"], "ml", "m"],
  "arbetsbankar": ["b", "d", "h", "ml", "ld", "eg:hj", "m"],
  "kabelskydd": ["ml", "b", "m"],
};

/** Listor över hela sortimentet: inga måttfilter. */
const UTAN = new Set(["all-products", "alla-produkter", "rea", "populara", "ovrigt"]);

/**
 * Filtren kategorin erbjuder. `foraldrar` är kategorins förfäder, närmast
 * först — en underkategori utan egen rad ärver den närmaste som har en.
 */
export function facetterFor(slug: string, foraldrar: readonly string[] = []): FacettDef[] {
  if (UTAN.has(slug)) return [];
  const rad = KATEGORIER[slug] ?? foraldrar.map((f) => KATEGORIER[f]).find(Boolean);
  if (!rad) return [];
  return rad.map((r): FacettDef => {
    if (Array.isArray(r)) return { nyckel: r[0], namn: r[1] };
    const [nyckel, koder] = r.split(":") as [Nyckel, string | undefined];
    return koder ? { nyckel, namn: "", koder } : { nyckel, namn: "" };
  });
}

/** Alla slugs med egen rad — testet håller dem ärliga mot katalogen. */
export const KONFIGURERADE = Object.keys(KATEGORIER);
