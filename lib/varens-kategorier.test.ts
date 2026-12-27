// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// Vårens kategorier (runda S17, 2026-12-22): egna sidor för klaffbord,
// fotbollsmål, rutschkanor och dieselvärmare, som folk söker på men som bara
// fanns som varor inne i en större kategori. Runda S18 samma kväll lade till
// växthus och tunnelväxthus, som låg i Växthus & Odling bland lådor och spaljéer.
// Runda S19 (2026-12-27) lade till sommarens tretton sidor och nio som söks året
// runt (Leonard 2026-12-27: "Gör 3,4,6,7,8,9").
//
// En ny sökordskategori behöver en rad på åtta ställen. Den som glöms syns inte
// som ett fel: sidan får mallens titel, varan tappar sin Google-kategori i
// flödet, eller kategorin hamnar under "Mer" i menyn. Provet räknar upp ställena.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { CATEGORY_SEO } from "./category-seo.ts";
import { CATEGORY_CONTENT } from "./category-content.ts";
import { asciiSlug } from "./category-slug.ts";
import { grupperaUnderkategorier } from "./meny-grupper.ts";
import { MENY_BILD_VAL } from "./meny-bild-val.ts";
import { KONFIGURERADE } from "./spec-config.ts";
import { arDelPaSidan, djupareKategori } from "./feed/djupare-kategori.ts";
import { getLocalPosts } from "./local-blog.ts";
import { huvudkategori } from "./seo/blog-link-index.ts";

type Ny = { namn: string; avdelning: string; rubrik: string; google: number; nod: string; ord: RegExp };

// Namnet är det som kategorin får i Wix. Adressen räknas ur namnet.
const NYA: Record<string, Ny> = {
  "klaffbord": {
    namn: "Klaffbord", avdelning: "Möbler", rubrik: "Matplats", ord: /klaffbord/i,
    google: 4355, nod: "Furniture > Tables > Kitchen & Dining Room Tables",
  },
  "fotbollsmal": {
    namn: "Fotbollsmål", avdelning: "Sport & Fritid", rubrik: "Spel & bollsport", ord: /fotbollsmål/i,
    google: 1113, nod: "Sporting Goods > Athletics > Soccer > Soccer Goals",
  },
  "rutschkanor": {
    namn: "Rutschkanor", avdelning: "Barn & Familj", rubrik: "Barnrum & utelek", ord: /rutschkana/i,
    google: 2867, nod: "Toys & Games > Outdoor Play Equipment > Slides",
  },
  "dieselvarmare": {
    namn: "Dieselvärmare", avdelning: "Bil & Garage", rubrik: "Släp & husbil", ord: /dieselvärmare/i,
    google: 2805, nod: "Vehicles & Parts > Vehicle Parts & Accessories > Motor Vehicle Parts > Motor Vehicle Climate Control",
  },
  "vaxthus": {
    namn: "Växthus", avdelning: "Trädgård & Utemöbler", rubrik: "Odling", ord: /(?<![a-zåäö])växthus(?![a-zåäö])/i,
    google: 693, nod: "Home & Garden > Lawn & Garden > Gardening > Greenhouses",
  },
  "tunnelvaxthus": {
    namn: "Tunnelväxthus", avdelning: "Trädgård & Utemöbler", rubrik: "Odling", ord: /tunnelväxthus/i,
    google: 693, nod: "Home & Garden > Lawn & Garden > Gardening > Greenhouses",
  },
  // ── Runda S19: sommaren ──
  "parasoller": {
    namn: "Parasoller", avdelning: "Trädgård & Utemöbler", rubrik: "Sol & skugga", ord: /parasoll/i,
    google: 719, nod: "Home & Garden > Lawn & Garden > Outdoor Living > Outdoor Umbrellas & Sunshades",
  },
  "pergolor": {
    namn: "Pergolor", avdelning: "Trädgård & Utemöbler", rubrik: "Sol & skugga", ord: /pergola/i,
    google: 703, nod: "Home & Garden > Lawn & Garden > Outdoor Living > Outdoor Structures > Garden Arches, Trellises, Arbors & Pergolas",
  },
  "paviljonger": {
    namn: "Paviljonger", avdelning: "Trädgård & Utemöbler", rubrik: "Sol & skugga", ord: /paviljong/i,
    google: 716, nod: "Home & Garden > Lawn & Garden > Outdoor Living > Outdoor Structures > Canopies & Gazebos",
  },
  "partytalt": {
    namn: "Partytält", avdelning: "Trädgård & Utemöbler", rubrik: "Sol & skugga", ord: /partytält/i,
    google: 716, nod: "Home & Garden > Lawn & Garden > Outdoor Living > Outdoor Structures > Canopies & Gazebos",
  },
  "markiser": {
    namn: "Markiser", avdelning: "Trädgård & Utemöbler", rubrik: "Sol & skugga", ord: /markis/i,
    google: 499907, nod: "Home & Garden > Lawn & Garden > Outdoor Living > Awnings",
  },
  "insynsskydd": {
    namn: "Insynsskydd", avdelning: "Trädgård & Utemöbler", rubrik: "Sol & skugga", ord: /insynsskydd/i,
    google: 502973, nod: "Hardware > Fencing & Barriers > Fence Panels",
  },
  "hammockar": {
    namn: "Hammockar", avdelning: "Trädgård & Utemöbler", rubrik: "Uteplats", ord: /hammock/i,
    google: 718, nod: "Home & Garden > Lawn & Garden > Outdoor Living > Porch Swings",
  },
  "hangmattor-hangstolar": {
    namn: "Hängmattor & hängstolar", avdelning: "Trädgård & Utemöbler", rubrik: "Uteplats", ord: /hängmatta/i,
    google: 7197, nod: "Furniture > Chairs > Hanging Chairs",
  },
  "solsangar-solstolar": {
    namn: "Solsängar & solstolar", avdelning: "Trädgård & Utemöbler", rubrik: "Uteplats", ord: /solsäng/i,
    google: 4105, nod: "Furniture > Outdoor Furniture > Outdoor Seating > Sunloungers",
  },
  "studsmattor": {
    namn: "Studsmattor", avdelning: "Barn & Familj", rubrik: "Barnrum & utelek", ord: /studsmatta/i,
    google: 1738, nod: "Toys & Games > Outdoor Play Equipment > Trampolines",
  },
  "gungstallningar": {
    namn: "Gungställningar", avdelning: "Barn & Familj", rubrik: "Barnrum & utelek", ord: /gungställning/i,
    google: 6271, nod: "Toys & Games > Outdoor Play Equipment > Swing Sets & Playsets",
  },
  "talt": {
    namn: "Tält", avdelning: "Sport & Fritid", rubrik: "Fritid", ord: /tält/i,
    google: 1022, nod: "Sporting Goods > Outdoor Recreation > Camping & Hiking > Tents",
  },
  "taktalt": {
    namn: "Taktält", avdelning: "Sport & Fritid", rubrik: "Fritid", ord: /taktält/i,
    google: 1022, nod: "Sporting Goods > Outdoor Recreation > Camping & Hiking > Tents",
  },
  // ── Runda S19: året runt ──
  "sminkbord": {
    namn: "Sminkbord", avdelning: "Möbler", rubrik: "Sovrum", ord: /sminkbord/i,
    google: 6360, nod: "Furniture > Cabinets & Storage > Vanities > Bedroom Vanities",
  },
  "avlastningsbord-konsolbord": {
    namn: "Avlastningsbord & konsolbord", avdelning: "Möbler", rubrik: "Hall", ord: /avlastningsbord/i,
    google: 1602, nod: "Furniture > Tables > Accent Tables > Sofa Tables",
  },
  "kladstallningar": {
    namn: "Klädställningar", avdelning: "Möbler", rubrik: "Sovrum", ord: /klädställning/i,
    google: 5714, nod: "Home & Garden > Household Supplies > Storage & Organization > Clothing & Closet Storage > Closet Organizers & Garment Racks",
  },
  "gungstolar": {
    namn: "Gungstolar", avdelning: "Möbler", rubrik: "Vardagsrum", ord: /gungstol/i,
    google: 2002, nod: "Furniture > Chairs > Rocking Chairs",
  },
  "brevlador-paketlador": {
    namn: "Brevlådor & paketlådor", avdelning: "Bygg & Renovering", rubrik: "Golv, färg & dörrar", ord: /brevlåda/i,
    google: 706, nod: "Home & Garden > Decor > Mailboxes",
  },
  "fargsprutor": {
    namn: "Färgsprutor", avdelning: "Bygg & Renovering", rubrik: "Golv, färg & dörrar", ord: /färgspruta/i,
    google: 2465, nod: "Hardware > Tools > Paint Tools > Paint Sprayers",
  },
  "diskhoar-diskbankar": {
    namn: "Diskhoar & diskbänkar", avdelning: "Bygg & Renovering", rubrik: "VVS & el", ord: /diskho/i,
    google: 2757, nod: "Hardware > Plumbing > Plumbing Fixtures > Sinks > Kitchen & Utility Sinks",
  },
  "ismaskiner": {
    namn: "Ismaskiner", avdelning: "Kök & Husgeråd", rubrik: "Apparater", ord: /ismaskin/i,
    google: 4161, nod: "Home & Garden > Kitchen & Dining > Kitchen Appliances > Ice Makers",
  },
  "hundtrappor-hundramper": {
    namn: "Hundtrappor & hundramper", avdelning: "Husdjur", rubrik: "Hund", ord: /hundtrappa/i,
    google: 6973, nod: "Animals & Pet Supplies > Pet Supplies > Pet Steps & Ramps",
  },
};

const rutt = readFileSync("app/feed/google.xml/route.ts", "utf8");
const start = rutt.indexOf("const GOOGLE_CATEGORY_BY_SLUG");
const googleKarta = rutt.slice(start, rutt.indexOf("};", start));
const grupper = readFileSync("lib/category-groups.ts", "utf8");

test("adressen räknad ur Wix-namnet är den som butiken har texten under", () => {
  for (const [slug, k] of Object.entries(NYA)) assert.equal(asciiSlug(k.namn), slug);
});

test("egen titel och egen text, med sökordet i titeln", () => {
  for (const [slug, k] of Object.entries(NYA)) {
    assert.match(CATEGORY_SEO[slug]?.title ?? "", k.ord, `${slug}: titeln saknar sökordet`);
    assert.match(CATEGORY_CONTENT[slug]?.intro[0] ?? "", k.ord, `${slug}: första stycket saknar sökordet`);
  }
});

test("egen rad i Google-flödets karta, med taxonomins namn bredvid", () => {
  for (const [slug, k] of Object.entries(NYA)) {
    const rad = googleKarta.split("\n").find((r) => r.trim().startsWith(`${slug}:`) || r.trim().startsWith(`"${slug}":`));
    assert.ok(rad, `${slug} saknar rad i GOOGLE_CATEGORY_BY_SLUG`);
    assert.ok(rad.includes(`${k.google},`), `${slug}: fel ID i "${rad.trim()}"`);
    assert.ok(rad.includes(k.nod), `${slug}: raden saknar "${k.nod}"`);
  }
});

test("under rätt rubrik i menyn, inte under Mer", () => {
  for (const [slug, k] of Object.entries(NYA)) {
    const ut = grupperaUnderkategorier(asciiSlug(k.avdelning), [{ id: slug, slug }]);
    assert.deepEqual(ut.map((g) => g.rubrik), [k.rubrik], slug);
  }
});

test("länkad från avdelningens kort på /butik och startsidan", () => {
  for (const [slug, k] of Object.entries(NYA)) {
    const fran = grupper.indexOf(`main: "${k.avdelning}"`);
    const subs = grupper.slice(fran, grupper.indexOf("heroPicks", fran));
    assert.ok(fran > 0 && subs.includes(`"${k.namn}"`), `${slug} står inte under ${k.avdelning} i MAIN_GROUPS`);
  }
});

test("egna filter och en handvald bild i menyn", () => {
  for (const slug of Object.keys(NYA)) {
    assert.ok(KONFIGURERADE.includes(slug), `${slug} saknar egen rad i lib/spec-config.ts`);
    assert.ok(MENY_BILD_VAL[slug], `${slug} saknar bild i lib/meny-bild-val.ts`);
  }
});

// Menyn ger alla kategorier samma länk. Bloggen är det som får klick från Google
// (44 inlägg gav fler klick än 183 kategorier 22/11 till 19/12), så därifrån ska
// det gå att klicka sig till en ny sida.
test("minst två blogginlägg länkar till varje ny sida", () => {
  const inlagg = readdirSync("content/blog").filter((f) => f.endsWith(".md"))
    .map((f) => readFileSync(`content/blog/${f}`, "utf8"));
  for (const slug of Object.keys(NYA)) {
    const antal = inlagg.filter((t) => t.includes(`](/kategori/${slug})`)).length;
    assert.ok(antal >= 2, `${slug}: ${antal} inlägg länkar dit`);
  }
});

// Flödet tar varans FÖRSTA underkategori. Blir den nya sidan först får varan
// aldrig en grundare eller felaktig nod än den hade: ett matset är fortfarande
// ett set, skumklossar är skumklossar och en vattenrutschkana hör till vattenleken.
test("varorna behåller sin Google-kategori när den nya sidan blir deras första", () => {
  const fall: [string, string, number | undefined][] = [
    ["klaffbord", "Matgrupp 3 delar — klaffbord 70/110 cm och två stolar", 6347],
    ["klaffbord", "Klaffbord i bambu 149,5 cm – två klaffar och två hyllplan, bär 150 kg", undefined],
    ["klaffbord", "Ovalt klaffbord 163 cm – två klaffar, vitt med ekfärgad skiva", undefined],
    ["fotbollsmal", "Fotbollsmål 240 × 160 cm med vadderad ram och nät", undefined],
    ["rutschkanor", "Barnrutschkana 3-i-1, 133 cm med tvåstegs stege och basketkorg", undefined],
    ["rutschkanor", "Rutschbana 5-i-1 för barn med kikare och basketkorg - Grön och gul", undefined],
    ["rutschkanor", "Lekstuga med rutschkana för småbarn från 1 år, med basketkorg och kryptunnel", undefined],
    ["rutschkanor", "Klätterkupol med rutschkana 2,4 m – galvaniserat stål för 2–3 barn", undefined],
    ["rutschkanor", "Mjukt klätterset med trappa, rutschkana och pall för barn 1–3 år - Vit och grå", 3172],
    ["rutschkanor", "Vattenrutschkana för barn, 165 cm med sprinkler och glidmatta – orange", 6464],
    ["rutschkanor", "Klätterställning 3-i-1 i trä – hopfällbar med rutschkana och klättervägg", 6271],
    ["rutschkanor", "Klätterställning för barn 4-i-1 – klätterbåge, ramp, rutschkana och vippa", 6271],
    ["vaxthus", "Tomatväxthus med upphöjd odlingsbädd – foliehus i stål, 141 × 141 × 190 cm", undefined],
    ["tunnelvaxthus", "Låg odlingstunnel med nätfönster – 45 cm hög, i två längder - Grön / 200 cm", undefined],
    // Runda S19. Reservdelar, dynor och beslag är inte själva varan.
    ["parasoller", "Parasoll Ø 265 cm med lutning och vev – himmelsblått med 15 cm volang", undefined],
    ["parasoller", "Parasollfot 18 kg, Ø 45 cm – fylld med betong", 6751],
    ["parasoller", "Viktplattor till parasoll – fyra plattor, 89 × 89 × 10,5 cm", 6751],
    ["pergolor", "Pergola 3 × 3 m med skjutbart tak i grått, stålstomme", undefined],
    ["pergolor", "Trevägs pergolafästen för 92 × 92 mm trästolpar, 4 st, kolstål", 7092],
    ["pergolor", "Pergolasats med 4 trevägs hörnfästen och 4 stolpfästen, 142 mm", 7092],
    ["pergolor", "Takduk till pergola med skjutbart tak, grå, 350 × 260 cm", 6105],
    ["paviljonger", "Paviljong 3 × 3,6 m med dubbeltak och myggnät – plats för åtta personer", undefined],
    ["paviljonger", "Ventilerat reservtak till paviljong, 298 × 298 cm, cremevitt", 6105],
    ["paviljonger", "Vinteröverdrag för paviljong 3,68 x 4,9 m, beige", 6105],
    ["partytalt", "Pop-up-tält 6 × 3 m – sex väggar och justerbar höjd", undefined],
    ["partytalt", "Vit sidovägg med tre fönster till partytält, 597 × 200 cm", 6105],
    ["markiser", "Markis med handvev och blåvit randig duk – 396 × 300 cm", undefined],
    ["insynsskydd", "Fristående insynsskydd i trä med markspett, 91 × 186 cm", undefined],
    ["insynsskydd", "Konstgjord häck på rulle 300 × 150 cm – UV-beständigt insynsskydd", 6265],
    ["insynsskydd", "Sidomarkis infällbar grå, 300 cm lång och 180 cm hög", 499907],
    ["insynsskydd", "Odlingslåda med insynsskydd i bladmönster, 90 × 180 cm, svart", 721],
    ["insynsskydd", "Insynsskydd för nätstaket, lameller i grönt eller svart", 502983],
    ["hammockar", "Hammock för tre med tak och sidobrickor, mörkgrå, 208 × 121 × 172 cm", undefined],
    ["hammockar", "Skyddsöverdrag för hammock 205 cm i Oxford-tyg med dragkedjor och resår", 6964],
    ["hangmattor-hangstolar", "Hängstol i makramé med sits- och ryggdyna, 145 kg, beige", undefined],
    ["hangmattor-hangstolar", "Vadderad hängmatta för två med kudde och ficka, grå, 200 × 140 cm", 717],
    ["hangmattor-hangstolar", "Hängmattestativ i svart stål med hjul och bärväska, 290 cm", 6737],
    ["hangmattor-hangstolar", "Överdrag till hängstol, svart, Ø196 × 230 cm, med dragkedja", 6964],
    ["solsangar-solstolar", "Solsäng med dyna, nackkudde och sidoficka, mörkgrå, 189 × 68 cm", undefined],
    ["solsangar-solstolar", "Dyna till solsäng med nackkudde – grå, 198 × 53 × 5 cm", 4453],
    ["studsmattor", "Studsmatta för barn 150 cm med säkerhetsnät, justerbart handtag och tillbehör", undefined],
    ["studsmattor", "Kantskydd till studsmatta Ø366 cm – 30 cm i bredd, med skumstoppning", 5524],
    ["hangmattor-hangstolar", "Stativ till hängstol med bricka, svart metall, 215 cm högt", 6737],
    ["hangmattor-hangstolar", "Ställning för hängstol i A-form, svart stål, 183 cm hög", 6737],
    ["hangmattor-hangstolar", "Hängstolsställ i svart pulverlackat stål, bär 150 kg", 6737],
    ["hangmattor-hangstolar", "Hängstol med ställ och tjocka dynor, hopfällbar korg, grå", undefined],
    ["hangmattor-hangstolar", "Hängstol för två med stativ – 240 kg, två dynor och förvaringskorg", undefined],
    // Träningsstudsmattorna har samma nod som i Träning & Gym, oavsett vilken sida Wix nämner först.
    ["studsmattor", "Fitness trampolin hopfällbar 130 cm med justerbart handtag, 42 gummirep", 499792],
    ["studsmattor", "Fitnesstrampolin med justerbart skumhandtag och tysta fotplattor", 499792],
    ["studsmattor", "Svart träningsstudsmatta med T-handtag och 36 elastiska rep – 102 cm", 499792],
    ["studsmattor", "Studsmatta för träning Ø102 cm – hopfällbar med justerbart handtag", 499792],
    ["studsmattor", "Minitrampolin med handtag 102 cm (40 tum), 34 gummirep, max 150 kg", 499792],
    ["studsmattor", "Tyst studsmatta 102 cm med handtag, 36 gummirep", 499792],
    ["studsmattor", "Studsmatta Ø102 cm med handtag i fyra höjder – bär 150 kg", 499792],
    ["studsmattor", "Barntrampolin med justerbart handtag för två barn, hopfällbar, blå", undefined],
    ["studsmattor", "Rosa barnstudsmatta 92 cm med handtag – hopfällbar, för barn från 3 år", undefined],
    ["studsmattor", "Studsmatta för barn med säkerhetsnät och justerbart handtag, 150 cm", undefined],
    ["gungstallningar", "Gungställning med fatgunga 100 cm och markankare, grön", undefined],
    ["gungstallningar", "Gungställningsfästen 4-pack för stolpar 91 x 91 mm, vinkelbara", 6269],
    ["gungstallningar", "A-ramsfästen för gungställning i kolstål, ben 4 × 4 och balk 4 × 6 tum", 6269],
    ["gungstallningar", "Fågelbogunga Ø110 cm – blå, två justerbara rep, bär 100 kg", 6270],
    ["talt", "Tunneltält för 4 personer med sovdel och vardagsrum – 565 × 370 × 200 cm", undefined],
    ["taktalt", "Taktält med hårt skal för 2 till 3 personer, med stege", undefined],
    ["sminkbord", "Sminkbord med spegel och pall – uppfällbar spegel, 7 fack och låda, vit", undefined],
    ["sminkbord", "Sminkpall i teddytyg – rund pall Ø40 cm, 45 cm hög, bär 120 kg", 4241],
    ["sminkbord", "Sminkbord barn – leksakssminkbord med spegel, ljus, ljud och pall, 31 delar", 3229],
    ["avlastningsbord-konsolbord", "Konsolbord i glas med två nivåer, järnram och tippskydd, 107 cm", undefined],
    ["avlastningsbord-konsolbord", "Smalt sidobord med tre plan – 43 × 18 × 62,5 cm, metallram", 1549],
    ["brevlador-paketlador", "Paketlåda med lås, galvaniserat stål, svart, 98 cm hög", undefined],
    ["brevlador-paketlador", "Brevlådestolpe i pulverlackerat stål, 109,5 cm, vit eller svart", 6334],
    ["ismaskiner", "Portabel ismaskin 12 kg per dygn – 9 isbitar på 7 minuter, självrengörande", undefined],
    ["ismaskiner", "Iskross 300 W med fyra blad, skål och lock, silver", 749],
    ["ismaskiner", "Snöflingeismaskin 40 kg/dygn, 260 W, 1,8 l tank, steglös hastighet 0–100", 749],
    ["kladstallningar", "Rullande klädställning i kolstål med två hängstänger och två hyllor", undefined],
    ["fargsprutor", "Airless färgspruta 1500 W på vagn, 3300 psi, 5 munstycken", undefined],
    ["fargsprutor", "Högtrycksslang för färgspruta 15 m, 1/4 tum, upp till 300 bar", 7019],
    ["diskhoar-diskbankar", "Undermonterad diskho 76 × 43 cm i rostfritt stål 304 med avloppskit", undefined],
    ["gungstolar", "Gungstol med fotpall i linnelook – bär 130 kg", undefined],
    ["gungstolar", "Gungstol i grå PE-rotting med grågrön sittdyna för trädgård och terrass", 6828],
    ["gungstolar", "Gungstol för barn i teddytyg med regnbåge, 50 × 45 × 44 cm", undefined],
    ["hundtrappor-hundramper", "Hundramp för bil 160 cm hopfällbar i 4 delar", undefined],
  ];
  for (const [slug, namn, id] of fall) assert.equal(djupareKategori(slug, namn), id, `${slug}: ${namn}`);
});

// Den gamla sidan behåller varorna men ska inte tävla om samma sökord. Från mars
// till 19 december 2026 visades den omkring 250 gånger, på plats 25 till 80.
test("Växthus & Odling handlar om det som inte har en egen sida", () => {
  const seo = CATEGORY_SEO["vaxthus-odling"];
  assert.doesNotMatch(seo.title, /tunnelväxthus|miniväxthus|väggväxthus|(?<![a-zåäö])växthus(?![a-zåäö])/i);
  assert.match(seo.title, /växthusplast/i);
  assert.match(seo.title, /drivbänk/i);
  // Texten visar vidare till båda sidorna med deras namn.
  const intro = CATEGORY_CONTENT["vaxthus-odling"].intro.join(" ");
  assert.match(intro, /Under Växthus ligger/);
  assert.match(intro, /under Tunnelväxthus ligger/);
});

// Rutan sist i en guide leder till kategorin som guiden länkar mest till, och till
// den första vid lika många. De nya sidorna länkas högst upp i flera guider, och då
// bytte rutan ämne: terrassvärmarguiden skickade kunden till Insynsskydd.
test("rutan sist i guiden leder dit guiden handlar om", async () => {
  const inlagg = new Map((await getLocalPosts()).map((p) => [p.slug, p]));
  for (const [slug, kategori] of [
    ["terrassvarmare-kopguide-2026", "terrassvarmare-infravarmare"],
    ["smarta-forvaringslosningar-sma-lagenheter", "garderober-kladstall"],
    ["verktyg-for-nyborjare", "verktyg-hemmafix"],
    ["fynda-smart-online", "alla"],
    ["paviljong-kopguide-2026", "paviljonger"],
    ["uppblasbart-talt-kopguide-2026", "talt"],
  ]) {
    const p = inlagg.get(slug);
    assert.ok(p, slug);
    assert.equal(p.butikskategori || huvudkategori(p.contentHtml), kategori, slug);
  }
});

// Startsidans rad med avdelningar visar alla. När Bygg och Företag kom med blev de
// tretton, och ett tak på tolv hade tagit bort den minsta.
test("startsidan visar alla avdelningar", () => {
  const sida = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  const rad = sida.split("\n").find((r) => r.includes("const homeCats ="));
  assert.ok(rad, "raden med homeCats finns");
  assert.doesNotMatch(rad, /slice\(/);
});

test("beslag, dukar och överdrag märks som delar på sina egna sidor", () => {
  for (const [slug, namn, del] of [
    ["pergolor", "Pergolakit 92 × 92 mm: 4 trevägsfästen, 2 fyrvägsfästen och 6 stolpbaser", true],
    ["pergolor", "Pergolatak 250 × 255 cm till indragbart tak – tio dräneringshål", true],
    ["pergolor", "Pergola 3 × 3 m med skjutbart tak i grått, stålstomme", false],
    ["gungstallningar", "A-ramsfästen för gungställning i kolstål, ben 4 × 4 och balk 4 × 6 tum", true],
    ["gungstallningar", "Fågelbogunga Ø110 cm – blå, två justerbara rep, bär 100 kg", false],
    ["parasoller", "Parasollfot 18 kg, Ø 45 cm – fylld med betong, för stänger på 32, 38 och 48 mm", true],
    ["parasoller", "Parasoll Ø300 cm i trä – dubbeltak och 8 spröt, elfenben", false],
    ["studsmattor", "Kantskydd till studsmatta 366 cm, rött, gult och blått", true],
    ["studsmattor", "Fitness trampolin hopfällbar 130 cm med justerbart handtag, 42 gummirep", false],
    ["hangmattor-hangstolar", "Stativ till hängstol med bricka, svart metall, 215 cm högt", true],
    ["hangmattor-hangstolar", "Vadderad hängmatta 200 × 140 cm – löstagbar kudde och tidningsficka", false],
    ["sminkbord", "Sminkpall i teddytyg – rund pall Ø40 cm, 45 cm hög, bär 120 kg", true],
    // Paviljonger blandas med flit: titeln lovar paviljongtak också.
    ["paviljonger", "Paviljongtak 3 × 3 m med dubbeltak – reservduk utan stomme", false],
    // En gammal sida ändras inte.
    ["utelek-spel", "Kantskydd till studsmatta 366 cm, rött, gult och blått", false],
  ] as const) assert.equal(arDelPaSidan(slug, namn), del, `${slug}: ${namn}`);
});

// Servern och webbläsaren räknar ordningen var för sig, så märket måste följa med
// på alla tre ställena. Annars byter korten plats när hela listan har hämtats.
test("märket på delarna når sidan, listan som hämtas och webbläsaren", () => {
  const las = (fil: string) => readFileSync(new URL(fil, import.meta.url), "utf8");
  assert.match(las("../app/kategori/[slug]/page.tsx"), /ordnaKategorin\(dedupeProducts\(catList\), active\.slug, dagMs\)/);
  assert.match(las("./list-pages.ts"), /return ordnaKategorin\(dedupeProducts\(kategoriProdukter\(active, collections, produkter\)\), active\.slug, dagMs\);/);
  assert.match(las("./products.ts"), /if \(p\.sist\) lp\.sist = true;/);
});
