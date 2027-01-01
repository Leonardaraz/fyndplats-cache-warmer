// lib/polish/namnregler.ts
//
// Vilken ÄLDRE kategori en vara hör till, ur varans namn (2026-12-31).
//
// ☠️ VARFÖR. Spärren i poleringen (typkategori.ts) kände igen två slag: kategorier
// med ett enda ord i namnet (Vinschar) och de 88 sorterna från runda S20
// (typregler.ts). Hundra kategorier med flera ord hade ingen regel alls. Leonards
// granskning 2026-12-31 hittade 125 varor på fel hylla: två domkrafter under Cyklar,
// en kaffeurna under glassmaskiner, träningsskor under arbetskläder. Alla hade
// publicerats utan att något sa ifrån.
//
// REGELN. Ordet ska stå i slutet av ett ord i namnets huvudfras: "domkraft" träffar
// "garagedomkraft" men inte "domkraftsfäste". `inte` prövas mot hela namnet.
//
// Orden är valda så att varje träff i butiken ligger i sin kategori, mätt på alla
// 15 354 synliga varor. Ett ord som bara ofta stämmer ("bord", "vagn") hör inte
// hemma här: det hade stoppat rätt varor, och då slutar man läsa stoppen. Passar
// en regel inte en enskild vara skrivs den i kategori-undantag.tsv med ett skäl.
//
// Kategorikollen (/api/admin/kategorikoll) räknar samma regler på det som redan
// ligger ute.

import { typfras } from "./typregler";

export interface Namnregel {
  kategori: string;
  /** Ordslut, utan ordgräns: den läggs på av `namntraffar`. */
  ord: string;
  /** Hela namnet i gemener. Träffar det gäller regeln inte. */
  inte?: RegExp;
}

export const NAMNREGLER: readonly Namnregel[] = [
  // Bil & Garage
  { kategori: "Domkrafter & billyftar", ord: "domkraft|domkrafter|bilramp|bilramper", inte: /åkgräs|trästolpe|husdomkraft|husbil|motorcykel/ },
  { kategori: "Takräcken & lastbärare", ord: "takräcke|takräcken|takkorg|takkorgar|takbox|takboxar|lastnät" },
  { kategori: "Husbil & husvagn", ord: "husbilstrappa|husbilstrappor|husvagnstrappa" },
  { kategori: "Bildelar", ord: "drivkoppling" },
  { kategori: "Elbilsladdning & solenergi", ord: "vindturbin|vindkraftverk|solpanel|solpaneler", inte: /kamera|stängsel/ },
  // Hem & Inredning, Möbler
  { kategori: "Klädhängare & hallmöbler", ord: "paraplyställ|hallträd|hallmöbel|hallmöbler" },
  { kategori: "Skoskåp & skobänkar", ord: "skoskåp|skobänk|skobänkar" },
  { kategori: "Garderober & klädställ", ord: "garderob|garderober|klädskåp", inte: /barn|montessori|utkläd/ },
  { kategori: "Sideboards & vitrinskåp", ord: "sideboard|sideboards|skänk|vitrinskåp", inte: /samlar|graderade|leksak/ },
  { kategori: "Avlastningsbord & konsolbord", ord: "konsolbord|avlastningsbord", inte: /laddstation|matbord/ },
  { kategori: "Sängar & sovrum", ord: "sängram|sängramar", inte: /barn|junior|hund|katt/ },
  { kategori: "Serveringsvagnar & rullvagnar", ord: "serveringsvagn|serveringsvagnar|barvagn" },
  { kategori: "Tvätt & städ ", ord: "städvagn|städvagnar" },
  // Kök & Husgeråd
  { kategori: "Vattenkokare & brödrostar", ord: "vattenkokare|brödrost|brödrostar|frukostset", inte: /leksak/ },
  { kategori: "Köksmaskiner & Apparater", ord: "våffeljärn|pannkaksjärn|kaffeurna|stavmixer|mixer" },
  { kategori: "Glass-, is- & dessertmaskiner", ord: "sockervaddsmaskin|sockervaddsmaskiner|glassmaskin|glassmaskiner" },
  { kategori: "Miniugnar & airfryers", ord: "miniugn|miniugnar|airfryer|airfryers" },
  { kategori: "Köttkvarnar & charkuteri", ord: "köttkvarn|köttkvarnar|korvfyllare|korvstoppare|köttskärare" },
  { kategori: "Köksöar & köksvagnar", ord: "köksö|köksöar|köksvagn|köksvagnar|grönsaksvagn" },
  { kategori: "Vinställ & vinkylar", ord: "vinställ|vinkyl|vinkylar" },
  { kategori: "Diskhoar & diskbänkar", ord: "diskho|diskhoar|diskbänk|diskbänkar", inte: /leksak/ },
  // Trädgård & Utemöbler
  { kategori: "Skärmtak & entrétak", ord: "skärmtak|entrétak|dörrmarkis" },
  { kategori: "Blomställ & växthyllor", ord: "blomtrappa|blomtrappor|blomställ", inte: /akryl|bröllop|kubform|guld/ },
  { kategori: "Trädgårdsanläggning & konstgräs", ord: "konstgräs|konstgräsmatta|konstgräsplattor|fiskdamm", inte: /i kruka|buketter/ },
  { kategori: "Trädgårdsskötsel & Bevattning", ord: "snöskyffel|gräsmatteluftare|trädgårdsvagn|trädgårdsvagnar|trädgårdskärra" },
  { kategori: "Terrassvärmare & Infravärmare", ord: "infravärmare|terrassvärmare" },
  { kategori: "Pool & spa", ord: "poolräcke|poolräcken|poolstege|poolliner" },
  { kategori: "Solsängar & solstolar", ord: "solsäng|solsängar" },
  { kategori: "Eldkorgar & eldstäder", ord: "eldkorg|eldkorgar" },
  { kategori: "Hängmattor & hängstolar", ord: "hängmatta|hängmattor|hängstol|hängstolar", inte: /yoga|klätterkupol|katt/ },
  { kategori: "Vedställ & vedbodar", ord: "vedställ|vedbod|vedbodar" },
  { kategori: "Redskapsbodar & förråd", ord: "redskapsbod|redskapsbodar|redskapsskjul|trädgårdsskjul|cykelskjul" },
  // Bygg & Renovering
  { kategori: "Pumpar", ord: "(?:membran|diesel|dränk|smutsvatten|vakuum|vatten|spillvatten|avlopps|brunns|läns|fat)pump(?:ar)?|pumpautomat", inte: /husbil(?! och båt)|sprit|akvari/ },
  { kategori: "Trall & räcken", ord: "trallplattor|terrassplattor|däckplattor" },
  { kategori: "VVS & vatten", ord: "rörbockare" },
  { kategori: "El & installation", ord: "ställdon" },
  { kategori: "Värme, ventilation & AC", ord: "golvfläkt|avfuktare" },
  { kategori: "Brevlådor & paketlådor", ord: "brevlåda|brevlådor|paketlåda|paketlådor" },
  // Barn & Familj
  { kategori: "Gunghästar & gungdjur", ord: "gunghäst|gunghästar|gungdjur", inte: /halloween/ },
  { kategori: "Sparkcyklar för barn", ord: "sparkcykel|sparkcyklar", inte: /ungdomar och vuxna/ },
  // Husdjur
  { kategori: "Valphagar & hundhagar", ord: "hundhage|valphage|valpningslåda|hundgård|hundgårdar" },
  { kategori: "Hundtrappor & hundramper", ord: "hundtrappa|hundtrappor|hundramp|hundramper" },
  { kategori: "Hundbäddar & hundsoffor", ord: "hundbädd|hundbäddar|hundsoffa|hundsoffor" },
  { kategori: "Hönshus & hönsgårdar", ord: "hönshus|hönsgård|hönsgårdar|hönshage" },
  { kategori: "Hamsterburar & gnagarburar", ord: "hamsterbur|hamsterburar|gnagarbur|gnagarburar" },
  { kategori: "Kaninburar & marsvinsburar", ord: "kaninbur|kaninburar|kaninstall|marsvinsbur" },
  { kategori: "Pälsvård & Skötsel", ord: "trimbord|trimningsbord|hundbadkar" },
  // Sport & Fritid
  { kategori: "Hantlar & hantelset", ord: "hantel|hantlar|hantelset|kettlebell|kettlebells|viktskivor|curlstång|viktskivställ|viktskivestativ" },
  { kategori: "Boxningssäckar", ord: "boxningssäck|boxningssäckar|boxningsställ|boxningsstation|boxboll|speedball" },
  { kategori: "Träningsbänkar", ord: "viktbänk|viktbänkar|situpbänk|scottbänk" },
  { kategori: "Träningskläder", ord: "träningsskor|crosstrainingskor" },
  { kategori: "Bollsport", ord: "volleybollnät|badmintonnät" },
  { kategori: "Friluftsliv & Resa", ord: "metalldetektor|metalldetektorer|resväska|resväskor" },
  { kategori: "Jakt & fiske", ord: "viltlyft|jakttält|isfisketält" },
  { kategori: "Tält", ord: "campingtält|kupoltält|familjetält|tunneltält", inte: /barn|sidor|växt|genomskinligt|transparent/ },
  { kategori: "Camping & kylboxar", ord: "kylbox|kylboxar|taktält|campingkök" },
  { kategori: "Hantverk & sömnad", ord: "vinylskärare|värmepress|symaskin", inte: /säcksymaskin/ },
  // Verktyg & Maskiner
  { kategori: "Högtryckstvättar & rengöring", ord: "högtryckstvätt|högtryckstvättar|ytrengörare" },
  { kategori: "Verktygsvagnar & verktygslådor", ord: "verktygsvagn|verktygsvagnar|verktygsväska|verktygsryggsäck", inte: /barn|leksak/ },
  { kategori: "Lyft & transport", ord: "flyttfilt|flyttfiltar" },
  { kategori: "Stegar & ställningar", ord: "trappstege|teleskopstege|multistege|aluminiumstege|byggställning" },
];

const MONSTER = NAMNREGLER.map((r) => ({ regel: r, re: new RegExp(`(?:${r.ord})(?![a-zåäöéü0-9])`) }));

/** Kategorierna namnet pekar ut, och ordet som gjorde det. */
export function namntraffar(namn: string): { kategori: string; ord: string }[] {
  // "Badminton- och volleybollnät": huvudfrasen slutar annars vid "och", mitt i ordet.
  const fras = typfras(namn.replace(/(\p{L})- och /gu, "$1-/"));
  const hela = namn.toLowerCase();
  const ut: { kategori: string; ord: string }[] = [];
  for (const { regel, re } of MONSTER) {
    const m = re.exec(fras);
    if (m && !regel.inte?.test(hela)) ut.push({ kategori: regel.kategori, ord: m[0] });
  }
  return ut;
}
