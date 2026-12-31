// lib/sok-2026-12-27b.test.ts
//
// Run with: `npm test` (node --test --experimental-strip-types).
//
// En vända till med sökningen samma kväll (Leonard 2026-12-27: "ta en till vända
// så kolla om du kan hitta fler sökfel"). Sökningarna är kundernas och Googles
// frågor mot butiken, namnen är katalogens, kortade.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { baraFrageord, rankaMedForslag, rankaMedInfo } from "./search.ts";

const svar = (namn: string[], q: string) => rankaMedInfo(namn, (n) => n, q);
const sok = (namn: string[], q: string) => svar(namn, q).traffar;

// Katalogens vanliga ord, så att ett led känns igen som det gör i butiken.
const STOMME = [
  "Barnvagn i stål", "Skottkärra i stål", "Stålhylla fem plan", "Stålbord 120 cm", "Stålskåp med lås", "Stålram till säng", "Stål i rulle",
  "Metallhylla fyra plan", "Metallskåp med två dörrar", "Metallbord med hylla", "Metalldetektor för barn", "Metall och trä",
  "Bilvagn för barn", "Bilramp 2-pack", "Bilstol", "Bilhylla för garage", "Bil i trä",
  "Korgstol i rotting", "Korghylla på hjul", "Korgvas", "Korg med lock",
  "Vagn på hjul med korg", "Trädgårdsvagn 300 kg", "Verktygsvagn med sju lådor", "Serveringsvagn i trä",
  "Verktygslåda i plast", "Verktygsskåp med lås", "Verktygsväska", "Verktyg 100 delar",
  "Hylla i ek", "Skåp i vitt", "Bord i ek", "Stol i trä", "Låda med lock", "Väska i tyg", "Vas i glas", "Ramp i trä",
  "Pall i stål med dyna", "Barpall i sammet", "Fotpall i konstläder", "Stegpall med två steg",
];

test("varan går före egenskapen när inget namn har båda orden", () => {
  // ☠️ "portabel massagebänk" visade campingtoaletter, "mobil köksö" ett handfat
  // och "rustikt klaffbord" en trädgårdsbänk: det ovanligaste ordet stod kvar, och varan ströks.
  const varor = [
    "Portabel campingtoalett 5 L", "Portabel elbilsladdare typ 2", "Portabelt trumset för barn", "Massagebänk i tre zoner med aluminiumram", "Hopfällbar massagebänk i två zoner",
    "Mobilt handfat med vattentank", "Mobilt TV-stativ för 32–70 tum", "Köksö på hjul med massiv träskiva", "Köksö med fällbar skiva",
    "Rustik trädgårdsbänk med vagnshjul", "Klaffbord i bambu 149,5 cm", "Klaffbord ek med svart stativ",
    "Aktiv subwoofer 8 tum", "Konstgjord växtvägg med blommor", "Växtvägg av konstgrönt, 12-pack",
    "Eldriven trehjuling för barn", "Eldriven massagefåtölj", "Elfyrhjuling för barn 12 V", "Sparkfyrhjuling för barn",
    ...STOMME,
  ];
  assert.deepEqual(sok(varor, "portabel massagebänk").sort(), ["Hopfällbar massagebänk i två zoner", "Massagebänk i tre zoner med aluminiumram"]);
  assert.deepEqual(svar(varor, "portabel massagebänk").strukna, ["portabel"]);
  assert.deepEqual(sok(varor, "mobil köksö").sort(), ["Köksö med fällbar skiva", "Köksö på hjul med massiv träskiva"]);
  assert.deepEqual(sok(varor, "rustikt klaffbord").sort(), ["Klaffbord ek med svart stativ", "Klaffbord i bambu 149,5 cm"]);
  assert.deepEqual(sok(varor, "aktiv växtvägg").sort(), ["Konstgjord växtvägg med blommor", "Växtvägg av konstgrönt, 12-pack"]);
  assert.deepEqual(sok(varor, "eldriven fyrhjuling barn").sort(), ["Elfyrhjuling för barn 12 V", "Sparkfyrhjuling för barn"]);
  // Finns en vara med båda orden är svaret som förut.
  assert.deepEqual(sok(varor, "portabel campingtoalett"), ["Portabel campingtoalett 5 L"]);
});

test("det ovanliga ordet vinner inte över varan", () => {
  // ☠️ "kontorsstol nätsits" gav en soffgrupp, "hörn badrumsskåp" en läshörna
  // och "säker och rymlig hamsterbur" ett halksäkert mattunderlägg.
  const varor = [
    ...Array.from({ length: 12 }, (_, i) => `Kontorsstol med ${70 + i} cm hög rygg`), "Soffgrupp i vit metall med nätsitsar", "Fyra stapelbara trädgårdsstolar med nätsits",
    ...Array.from({ length: 8 }, (_, i) => `Smalt badrumsskåp ${20 + i} cm`), "Läshörna för barn", "Duschsits för hörn att kakla på", ...Array.from({ length: 20 }, (_, i) => `Hörnhylla i ${i + 3} plan`),
    ...Array.from({ length: 9 }, (_, i) => `Hamsterbur med ${i + 2} våningar`), "Halksäkert mattunderlägg", "Säker förvaring av vapen",
    "Hundbadkar i rostfritt stål", "Badrumstillbehör i rostfritt stål", ...STOMME,
  ];
  assert.ok(sok(varor, "kontorsstol nätsits").every((n) => n.startsWith("Kontorsstol")));
  assert.ok(sok(varor, "hörn badrumsskåp").every((n) => n.includes("badrumsskåp")));
  assert.ok(sok(varor, "säker och rymlig hamsterbur").every((n) => n.startsWith("Hamsterbur")));
  assert.deepEqual(sok(varor, "tillbehör hundbadkar"), ["Hundbadkar i rostfritt stål"]);
});

test("utomhus och barn är inga varor", () => {
  // ☠️ "julbelysning utomhus granris" gav grillvagnar: "Loungeset utomhus" gjorde "utomhus" till varan.
  const varor = [...Array.from({ length: 6 }, (_, i) => `Loungeset utomhus ${i + 3} delar`), "Grillvagn utomhus 86 cm", ...Array.from({ length: 6 }, (_, i) => `Elbil barn ${i + 6} V`), "Julbelysning 10 m", "Ljusslinga som julbelysning, 20 m", ...STOMME];
  assert.ok(sok(varor, "julbelysning utomhus granris").every((n) => /julbelysning/i.test(n)));
  assert.deepEqual(sok(varor, "cykelhjälm barn"), []);
  assert.deepEqual(sok(varor, "cykelhjälm utomhus"), []);
  // ☠️ "elmoped barn" gav 697 varor för barn: ordet träffade "med pedal" med två stavfel, och räknades som känt.
  assert.deepEqual(sok([...varor, "Digitalpiano med pedal", "Trumma med pedaler för barn"], "elmoped barn"), []);
});

test("varan som ordet slutar på går före sammanhanget", () => {
  // ☠️ "operatörsstol traktor" gav trampbilar: stolen ströks och traktorn stod kvar.
  const varor = ["Trampbil traktor med släp", "Eltraktor för barn", "Traktor i trä", "Förarstol till traktor", "Kontorsstol i nätväv", "Barnstol i trä", "Gungstol i ek", "Barstol 2-pack", "Matstol i sammet", ...STOMME];
  assert.deepEqual(sok(varor, "operatörsstol traktor"), ["Förarstol till traktor"]);
  assert.equal(svar(varor, "operatörsstol traktor").rattat, "stol traktor");
  // Konstgjord är en egenskap.
  const trad = [...Array.from({ length: 9 }, (_, i) => `Konstgjord buxbom ${i + 40} cm`), "Konstgjort olivträd 179 cm", "Konstgjort olivträd med kruka", "Konstgjord häck på rulle", ...STOMME];
  assert.deepEqual(sok(trad, "konstgjord olivträd").sort(), ["Konstgjort olivträd 179 cm", "Konstgjort olivträd med kruka"]);
});

test("frågeord och årtal hör inte till varan", () => {
  // ☠️ "hur mycket väger en julgran" gav en matstation "för mycket stora hundar".
  const varor = ["Matstation för mycket stora hundar", "Hopfällbar säckvagn som väger 7 kg", "Julgran 210 cm", "Konstgjord julgran med plastfot", "Hönshus i trä", "Bäddfåtölj i sammet", ...STOMME];
  for (const q of ["hur mycket väger en julgran", "julgran 2026", "julgran bäst i test", "vad kostar en julgran 2026"]) {
    assert.deepEqual(sok(varor, q).sort(), ["Julgran 210 cm", "Konstgjord julgran med plastfot"], q);
    assert.deepEqual(svar(varor, q).strukna, [], q);
  }
  assert.deepEqual(sok(varor, "hönshus till salu"), ["Hönshus i trä"]);
  assert.deepEqual(sok(varor, "bäddfåtölj online"), ["Bäddfåtölj i sammet"]);
  // Bara frågeord är ingen sökning: "köpa" blev "koppar".
  assert.deepEqual(svar(["Vattenkanna 9 koppar", "Bastu i trä"], "köpa"), { traffar: [], strukna: [] });
  assert.deepEqual(svar(["Vattenkanna 9 koppar", "Bastu i trä"], "bästa pris"), { traffar: [], strukna: [] });
  // Och söksidan letar då inte efter frågeordet i beskrivningarna: "pris" och "köpa" står i många.
  assert.equal(baraFrageord("bästa pris"), true);
  assert.equal(baraFrageord("bästa soffan"), false);
  assert.equal(baraFrageord(""), false);
  assert.match(readFileSync(new URL("../app/sok/page.tsx", import.meta.url), "utf8"), /kategorier\.length === 0 && !kortOrd\(fraga\) && !baraFrageord\(fraga\)/);
});

test("ett riktigt sammansatt ord rättas inte till ett ovanligt ord som liknar", () => {
  // ☠️ "korgvagn" blev "korvvagn" (en leksak), "stålpall" en ståpall och "bilförvaring" barnförvaring.
  const varor = ["Sittpall med förvaring", "Knäpall för trädgården", "Trappall i björk", "Korvvagn i trä för barn", "Ståpall som gungar", "Barnförvaring 76 cm", "Förvaring för bil och garage", "Garageförvaring i plast", "Skoförvaring i bambu", "Leksaksförvaring", ...STOMME];
  assert.deepEqual(sok(varor, "korgvagn"), ["Vagn på hjul med korg"]);
  assert.equal(svar(varor, "korgvagn").rattat, undefined);
  assert.deepEqual(sok(varor, "stålpall"), ["Pall i stål med dyna"]);
  assert.equal(sok(varor, "bilförvaring")[0], "Förvaring för bil och garage");
  // Två riktiga ord i ett letas inte bland ord som bara liknar.
  assert.deepEqual(sok(["Riktställ för cykelhjul", "Cykelhjul 26 tum", "Cykel för barn", "Hjälm till svetsare", ...STOMME], "cykelhjälm barn"), []);
  assert.equal(svar(["Musikbord för baby", "Blompall med mosaik", "Soffbord i glas", ...STOMME], "mosaikbord").rattat, "bord");
  // Ett vanligt ord med en bokstav fel rättas som förut.
  const bord = [...Array.from({ length: 30 }, (_, i) => `Matbord ${100 + i} cm i ek`), "Redskapsbod i plåt", "Plåtbod 4 m²", "Förrådsbod i gran", "Mat till katt", ...STOMME];
  assert.equal(svar(bord, "matbod").rattat, "matbord");
  // ☠️ Och ett glömt foge-s är ett stavfel, fast båda delarna är riktiga ord.
  const skap = [...Array.from({ length: 6 }, (_, i) => `Badrumsskåp ${40 + i} cm`), "Köksskåp i vitt", "Köksskåp med glas", "Matta för badrum", "Kök i trä för barn", "Vägskylt för barn", "Väggskåp i ek", "Väggskåp med lås", ...STOMME];
  assert.equal(svar(skap, "badrumskåp").rattat, "badrumsskåp");
  assert.equal(svar(skap, "kökskåp").rattat, "köksskåp");
});

test("ett sammansatt ord som vi saknar visar varan det slutar på, med besked", () => {
  // ☠️ "terrassmarkis", "beachvolleybollnät" och "tryckluftsborrmaskin" gav ingenting, fast butiken har 50 markiser.
  const varor = [
    ...Array.from({ length: 6 }, (_, i) => `Markis med vev ${200 + i * 50} × 150 cm`), "Sidomarkis 180 cm", "Fönstermarkis i polyester",
    "Volleybollnät 9 m med stolpar", "Volleybollnät för tre", "Volleybollnät med väska", "Volleybollnät utomhus", "Volleybollnät 6 m", "Badmintonnät 3 m",
    "Skyddshjälm vit med visir", ...STOMME,
  ];
  const m = svar(varor, "terrassmarkis");
  assert.equal(m.rattat, "markis");
  assert.equal(m.traffar.length, 8);
  assert.equal(svar(varor, "beachvolleybollnät").rattat, "volleybollnät");
  assert.equal(svar(varor, "terrassmarkis 200 cm").rattat, "markis 200 cm");
  assert.equal(svar(varor, "terrassmarkis bäst i test").rattat, "markis");
  assert.equal(svar(varor, "köpa terrassmarkis").rattat, "markis");
  assert.ok(sok(varor, "terrassmarkis 200 cm")[0].startsWith("Markis med vev 200"));
  // Sista ledet ska vara ett ord för sig: "ledning" gör inte "höstinredning" till en ledning.
  const slang = [...Array.from({ length: 7 }, (_, i) => `Tryckluftsledning ${i + 10} m`), ...Array.from({ length: 6 }, (_, i) => `Träningsapparat ${i + 1}`), ...STOMME];
  assert.deepEqual(sok(slang, "höstinredning"), []);
  assert.deepEqual(sok(slang, "destillationsapparat"), []);
  // "aktivering" är ingen ring, och "bärgningsdrag" inget överdrag.
  assert.deepEqual(sok([...Array.from({ length: 6 }, (_, i) => `Stödring ${i + 3} m`), ...Array.from({ length: 6 }, (_, i) => `Sätesöverdrag ${i + 2} delar`), "Ring i stål", "Drag i mässing", ...STOMME], "aktivering"), []);
  // Namnen som också har det första ledet går först.
  const pressar = ["French press för kaffe", "Stanspress för läder", "Hamburgerpress i stål", "Hydraulisk verkstadspress 20 ton", "Verkstadspress 12 ton", "Kaffepress 1 liter", "Press för tofu", ...STOMME];
  assert.equal(sok(pressar, "hydraulpressar")[0], "Hydraulisk verkstadspress 20 ton");
  assert.equal(svar(pressar, "hydraulpressar").rattat, "press");
  // ☠️ Ett ärligt noll står kvar: butiken har ingen cykelhjälm, och en enda skyddshjälm är inget svar.
  assert.deepEqual(sok(varor, "cykelhjälm"), []);
  assert.deepEqual(sok(varor, "cykelhjälm barn"), []);
});

test("samma sak med ett annat namn", () => {
  const par: [string, string][] = [
    ["läkemedelsskåp", "Medicinskåp med lås 46 × 48 cm"], ["grilltält", "Grillpaviljong med dubbeltak"], ["hundlatrin", "Hundtoalett med konstgräs"],
    ["jackhängare", "Klädhängare i bambu med 8 krokar"], ["laserdome", "Lasertag 4 spelare"], ["kedjespel", "Kedjetelfer manuell 1 ton"],
    ["verktygshurts", "Verktygsvagn med 16 lådor"], ["tyngdväst", "Viktväst med löstagbara vikter"], ["slagdocka", "Boxdocka 178 cm"],
    ["plåtskjul", "Metallskjul med skjutdörrar"], ["metallbod", "Metallskjul med skjutdörrar"], ["gymnastikbalk", "Balansbom för barn 2,4 m"],
    ["hopplåda", "Plyo box i svart trä"], ["datastol", "Kontorsstol i nätväv"], ["grävskopa", "Grävmaskin att sitta på för barn"], ["läskkyl", "Dryckeskyl 44 liter"],
    ["fällsäng", "Hopfällbar säng på hjul med madrass"], ["vägghängt skötbord", "Väggmonterat skötbord i trä"], ["flyttbar köksö", "Köksö på hjul"],
    ["mobilt tvättställ", "Mobilt handfat med vattentank"], ["klappbord", "Klaffbord i bambu"], ["hundinhägnad", "Hundhage i stål"], ["slanghaspel", "Slangvinda för väggen"],
    ["löpband", "Hopfällbart gåband 1–6 km/h"], ["ihopvikbart löpband", "Hopfällbart gåband 1–6 km/h"], ["julkalender i trä", "Adventskalender i trä"], ["blästerskåp", "Sandblästringsskåp 40 gallon"],
    ["entretak plexiglas", "Entrétak 195 cm i polykarbonat"], ["inhägnad för hund", "Hundhage i stål"], ["diesel heater", "Dieselvärmare 8 kW"],
    ["konfektionsställ", "Klädhängare i bambu med 8 krokar"], ["ölkyl", "Dryckeskyl 44 liter"], ["laddbox", "Elbilsladdare typ 2"], ["plattsåg", "Kakelskärare 600 mm"],
  ];
  const varor = [...new Set(par.map(([, n]) => n)), "Plastskjul med golv", "Dockskåp i trä", "Kantlist i stål", "Hundbur i metall", ...STOMME];
  for (const [q, n] of par) assert.equal(sok(varor, q)[0], n, q);
});

test("söksidan normaliserar varunamnen en gång per varulista, inte vid varje sökning", () => {
  // Söksidan fick 15 269 namn att gå igenom vid varje sökning: 90 av 95 ms.
  const lista = Array.from({ length: 400 }, (_, i) => ({ n: `Matbord ${i + 60} cm i ek` }));
  let last = 0;
  const namnet = (v: { n: string }) => (last++, v.n);
  assert.equal(rankaMedForslag(lista, namnet, "matbord").utfall.traffar.length, 400);
  last = 0;
  assert.equal(rankaMedForslag(lista, namnet, "bord").utfall.traffar.length, 400);
  assert.ok(last < 20, `${last} namn lästes om`);
  // En annan lista, och en lista som bytt innehåll, får sina egna namn.
  assert.equal(rankaMedForslag([{ n: "Soffa i sammet" }], namnet, "soffa").utfall.traffar.length, 1);
  const bytt = lista.map((v) => ({ ...v }));
  bytt[0].n = "Soffa i sammet";
  assert.equal(rankaMedForslag(bytt, namnet, "soffa").utfall.traffar.length, 1);
});

test("varan själv går före en vara som bara nämner den", () => {
  // Kundernas egna sökningar: "bilar" började med ett hundgaller till bilen, och "matta barn" med ett lektält.
  // Hälften av hundgallren heter "Hundgaller bil": det är en vara ändå.
  const galler = ["Hundgaller 90 cm", "Hundgaller i stål", "Hundgaller bil, upp till 152 cm"];
  const utan = STOMME.filter((n) => !/bil/i.test(n));
  assert.deepEqual(sok(["Hundgaller bil justerbart 87–135 cm", "Takbox till bil", "Elbil för barn", "Åkbil för småbarn", ...galler, ...utan], "bilar"),
    ["Elbil för barn", "Åkbil för småbarn", "Hundgaller bil justerbart 87–135 cm", "Hundgaller bil, upp till 152 cm", "Takbox till bil"]);
  // ☠️ Ett ovanligt ord före varan gör den inte till något annat: ordningen är katalogens.
  const tunnor = ["Oval soptunna med sensor", "Takspänd soptunna", "Två soptunnor i stål", "Höj- och sänkbar soptunna", "Soptunna 60 liter", ...utan];
  assert.deepEqual(sok(tunnor, "soptunna").slice(0, 4), tunnor.slice(0, 4));
  const mattor = ["Lektält för barn 1–5 år med matta", "Gymnastikräck för barn med ringar och matta", "Kraschmatta för barn 150 cm", "Pusselmatta för barn i skum", "Matta i ull", ...STOMME];
  const talt = ["Lekhus för barn med tält och tunnel", "Barnsäng för barn i furu med tält", "Lektält för barn 120 cm", "Tipitält för barn i bomull", ...STOMME];
  assert.deepEqual(sok(talt, "tält barn").slice(0, 2).sort(), ["Lektält för barn 120 cm", "Tipitält för barn i bomull"]);
  // En studsmatta och en hängmatta är inga mattor. Den som skriver ordet själv når dem.
  const medStuds = [...mattor, "Studsmatta för barn 140 cm", "Hängmatta med ställning", "Tvättbar matta 160 × 230 cm"];
  assert.ok(!sok(medStuds, "matta barn").includes("Studsmatta för barn 140 cm"));
  assert.ok(!sok(medStuds, "mattor").some((n) => /studs|häng/i.test(n)), sok(medStuds, "mattor").join(" | "));
  assert.equal(sok(medStuds, "studsmatta")[0], "Studsmatta för barn 140 cm");
  assert.equal(sok(medStuds, "hängmattor")[0], "Hängmatta med ställning");
  // Ett ord som ingen vara heter ändrar ingenting: ordningen är katalogens.
  assert.deepEqual(sok(["Hylla för kontor", "Lampa till kontor", "Matta för kontor"], "kontor"), ["Hylla för kontor", "Lampa till kontor", "Matta för kontor"]);
});

test("ett färdigt ord skrivs inte färdigt en gång till, och två ord med ett tappat a är ett", () => {
  // ☠️ "mesa bord" blev "metall bord" och visade mikroskop. Bara det sista ordet kan vara halvskrivet.
  const varor = [...Array.from({ length: 8 }, (_, i) => `Metallbord ${i + 80} cm`), ...Array.from({ length: 5 }, (_, i) => `Metallstativ ${i + 2} plan`), "Mikroskop med bord i metall", "Soffbord i ek", "Matbord i ek", ...STOMME];
  assert.notEqual(svar(varor, "mesa bord").rattat, "metall bord");
  assert.deepEqual(svar(varor, "mesa bord").strukna, ["mesa"]);
  // "matta underlägg" är mattunderlägg.
  const under = ["Underlägg för stödben på husvagn", "Halkfritt mattunderlägg 3 m", "Matta i ull", "Underlägg till kastrull", ...STOMME];
  assert.equal(sok(under, "matta underlägg")[0], "Halkfritt mattunderlägg 3 m");
});

test("breda ord ger varorna som hör dit, inte det som liknar i stavning", () => {
  // ☠️ "bilvård" blev "biljard", "sängkläder" "sängläder", "vintersport" "viktersport" och
  // "städutrustning" visade smedernas städ. Inget varunamn har orden.
  const varor = ["Hopfällbart biljardbord", "Högtryckstvätt 180 bar", "Enkelhornsstäd i gjutet stål", "Städvagn med tre hyllor", "Moppset med hink",
    "Sittbänk i konstläder", "Huvudkudde i memory foam", "Bäddmadrass 90 cm", "Hockeyträningsredskap med fem delar", "Träningsbänk med lutning", "Skivstång 120 cm",
    "Hantelset 20 kg", "Fågellekplats i trä", "Gungställning i metall", "Rutschkana för barn", "Bikupa med tio ramar", "Shuffleboardbord 9 fot", "Riggutrustning till yoga",
    "Väggställ för elverktyg", "Bördelverktyg för bromsrör", "Cykelverktyg 9-i-1", "Uppblåsbar tomte på hjul", "Julkrans 60 cm", "Hålsåg 60 mm", "Hålsågssats 19 delar", "Bastu för två", ...STOMME];
  const forst = (q: string, n: number) => sok(varor, q).slice(0, n).sort();
  assert.deepEqual(sok(varor, "bilvård"), ["Högtryckstvätt 180 bar"]);
  assert.deepEqual(forst("städutrustning", 9), ["Moppset med hink", "Städvagn med tre hyllor"]);
  assert.deepEqual(forst("sängkläder", 9), ["Bäddmadrass 90 cm", "Huvudkudde i memory foam"]);
  assert.deepEqual(forst("styrketräning", 9), ["Hantelset 20 kg", "Skivstång 120 cm", "Träningsbänk med lutning"]);
  assert.deepEqual(forst("lekplats", 9), ["Gungställning i metall", "Rutschkana för barn"].sort());
  assert.deepEqual(sok(varor, "biodling"), ["Bikupa med tio ramar"]);
  // "vinter" lästes som "vikter", och "sim" som "rigg".
  const vikter = [...varor, "Vikter till skivstång 2 × 5 kg", "Vikter i gjutjärn", "Sportmatta", "Sportväska"];
  assert.deepEqual(svar(vikter, "vintersport"), { traffar: [], strukna: [] });
  assert.notEqual(svar(varor, "simutrustning").rattat, "riggutrustning");
  // Ett rättstavat ord för något butiken inte har ger inget, hellre än det som ligger nära i stavning.
  assert.deepEqual(svar([...varor, "Viktat digitalpiano med pedal", "Elmotor 2,2 kW"], "elmoped"), { traffar: [], strukna: [] });
  // "elverktyg" står inte i "cykelverktyg" och "jul" inte i "hjul".
  assert.deepEqual(sok(varor, "elverktyg"), ["Väggställ för elverktyg"]);
  assert.deepEqual(sok(varor, "julsaker"), ["Julkrans 60 cm"]);
  // "hälsa" är inte "hålsåg": ä och å är två bokstäver. Utan prickar går båda ("halsag").
  assert.ok(!sok(varor, "hälsa").some((n) => /^Hålså/.test(n)), sok(varor, "hälsa").join(" | "));
  assert.equal(sok(varor, "halsag")[0], "Hålsåg 60 mm");
  // ☠️ Och orden får inte själva bli mål för en rättning: "mätutrustning" blev "hästutrustning" och
  // "partytillbehör" delades till "par sytillbehör".
  const mat = [...varor, "Hönät för rundbalar", "pH-mätare i fickformat", "Partytält 3 × 6 m", "Knappmaskin för 44 mm knappar"];
  assert.deepEqual(sok(mat, "mätutrustning"), ["pH-mätare i fickformat"]);
  assert.ok(!sok(mat, "partytillbehör").includes("Knappmaskin för 44 mm knappar"));
  // "verktyg" säger inte vad varan är: det gör förledet.
  const ror = [...varor, "Rörbockare för kopparrör", "Rörbockare 9–25 mm", "Rörbockare med pump", "Hydraulisk rörbockare 12 ton", "Matriser för rörbockning", ...Array.from({ length: 6 }, (_, i) => `Verktyg för lager ${i + 20} mm`)];
  assert.match(sok(ror, "hydraulisk rörbockningsverktyg")[0], /rörbockare/i);
  assert.equal(svar(ror, "specialverktyg").rattat, "verktyg");
  // Barnens elcross heter elmotorcykel, och "skaffa" är ett frågeord.
  assert.deepEqual(sok([...varor, "Elmotorcykel för barn 12 V", "Äppelkross 7 liter"], "elcross"), ["Elmotorcykel för barn 12 V"]);
  assert.deepEqual(sok(varor, "skaffa bikupa"), ["Bikupa med tio ramar"]);
  // Med besked om vilket ord som visas.
  assert.equal(svar(varor, "träningsredskap").rattat, "träning");
});

test("kategoriernas ord: kalas, dörrar, träningsutrustning och barnmattor", () => {
  const varor = ["Automatisk kabelskalare 1,5–25 mm", "Digital köldmedieskala 100 kg", "Partytält 3 × 6 m", "Nyckelinkast genom dörren", "Skjutdörr i furu", "Salongsdörrar i vit furu",
    "Yogahängmatta med riggutrustning", "Träningsbänk med lutning", "Träningsapparat för mage", "Väska för studioutrustning", "Värmematta för mat med barnlås", "Lektält för barn med matta", "Lekmatta 160 cm", "Babylekmatta i skum", ...STOMME];
  // ☠️ "kalas" har stammen "kala", och den står i "kabelskalare" och "skala".
  assert.deepEqual(sok(varor, "kalas"), []);
  assert.deepEqual(sok(varor, "kabelskalare"), ["Automatisk kabelskalare 1,5–25 mm"]);
  // "genom dörren" säger var varan sitter, inte vad den är.
  assert.deepEqual(sok(varor, "dörrar").slice(0, 3), ["Skjutdörr i furu", "Salongsdörrar i vit furu", "Nyckelinkast genom dörren"]);
  // "utrustning" i ett namn är sällan det kunden söker, men hela ordet når sin vara.
  assert.match(sok(varor, "träningsutrustning")[0], /^Tränings/);
  assert.deepEqual(sok(varor, "studioutrustning"), ["Väska för studioutrustning"]);
  // Barnens mattor heter lekmatta.
  for (const q of ["matta barn", "barnmatta", "matta för barn", "barnmattor"]) assert.deepEqual(sok(varor, q).slice(0, 2).sort(), ["Babylekmatta i skum", "Lekmatta 160 cm"], q);
});
