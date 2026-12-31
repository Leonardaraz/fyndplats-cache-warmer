// lib/sok-2026-12-27.test.ts
//
// Run with: `npm test` (node --test --experimental-strip-types).
//
// Sökningen när butiken gått från 7 900 till 15 400 varor (Leonard 2026-12-27:
// "är vårt sökfält optimerad för dom också både sök träff o hastighet").
// Varje prov är ett fel som stod i den riktiga butiken samma dag. Namnen är
// katalogens, kortade.

import test from "node:test";
import assert from "node:assert/strict";
import { kapadFraga, rankaMedForslag, rankaMedInfo, rankByName } from "./search.ts";

const sok = (namn: string[], q: string) => rankByName(namn, (n) => n, q);

test("ett ord på tre bokstäver är huvudet också sist i en sammansättning", () => {
  // ☠️ "våg" visade växelriktare med sinusvåg före varenda våg, och "bur" en burköppnare före hamsterburen.
  const vagar = [
    "Ren sinusvågsväxelriktare 3500 W, 12 V DC till 230 V AC", "Digital kranvåg 2000 kg med fjärrkontroll", "Precisionsvåg för laboratorium, 5000 g",
    "Lastbilskran 500 kg", "Precision i varje mått", "Kran i mässing", "Växel för verktyg", "Mikrovågsugn 20 liter", "Ugn i stål",
  ];
  assert.deepEqual(sok(vagar, "våg").slice(0, 2).sort(), ["Digital kranvåg 2000 kg med fjärrkontroll", "Precisionsvåg för laboratorium, 5000 g"]);
  assert.equal(sok(vagar, "våg").includes(vagar[0]), false, "en sinusvåg är ingen våg");
  assert.equal(sok(vagar, "våg").includes("Mikrovågsugn 20 liter"), false, "en mikrovågsugn är ingen våg");
  const burar = ["Burköppnare för storkök, bänkmonterad", "Burfälla för levande fångst 122 cm", "Hamsterbur i furu med mellanvägg", "Öppnare för burk och flaska", "Fälla för hamster", "Rullande bur för smådjur"];
  assert.deepEqual(sok(burar, "bur").slice(0, 3), ["Rullande bur för smådjur", "Hamsterbur i furu med mellanvägg", "Burfälla för levande fångst 122 cm"]);
});

test("ett ord som börjar likadant är ett annat ord", () => {
  // ☠️ "vas" visade ett vasstaket och en campingvask före bröllopsvaserna, "brun" brunnspumpar.
  const vaser = ["Vassstaket 5 x 1,7 m av naturligt vass på rulle", "Staket i trä", "Guldfärgade bröllopsvaser i tolvpack", "Blommor för bröllop", "Kristallvas i silver", "Kristall 10-pack"];
  assert.deepEqual(sok(vaser, "vas").slice(0, 2).sort(), ["Guldfärgade bröllopsvaser i tolvpack", "Kristallvas i silver"]);
  const brun = ["Kattbrunn i keramik – 2,2 liter", "Katt i trä", "Bäddsoffa gråbrun 141 cm", "Kontorsstol i brunt konstläder", "Brun manchestersoffa med breda armstöd"];
  assert.equal(sok(brun, "brun").at(-1), "Kattbrunn i keramik – 2,2 liter");
  const mikro = ["Digital mikrometer 0–25,4 mm", "Mikroskopstativ med fjäderarm", "Meter i stål", "Mikrovågsugnshylla i svart metall", "Hylla i stål", "Ugn i stål"];
  assert.equal(sok(mikro, "mikro")[0], "Mikrovågsugnshylla i svart metall");
});

test("bokstäver mitt i ett annat ord är ingen träff", () => {
  // ☠️ "utv" började med skjutvagnar, "eva" med strandfiskevagnar, "atv" hade tomatväxthus och "ris" 434 elektriska varor.
  const varor = [
    "Hopfällbar skjutvagn med plattform", "Strandfiskevagn med 8 spöhållare", "Tomatväxthus med grön duk", "Elektrisk minicykel för sittande träning",
    "Elbil för barn 12 V, grön UTV med lastflak", "Pusselmatta i mjukt skum, EVA", "Elvinsch ATV 2041 kg", "Förvaringsbehållare för ris och foder",
    "Kassaskåp 80 L med 2 dörrar", "Askhink 15 liter med lock", "Fisk i trä", "Vagn på hjul", "Tomat i kruka", "Kassa i stål",
  ];
  assert.deepEqual(sok(varor, "utv"), ["Elbil för barn 12 V, grön UTV med lastflak"]);
  assert.deepEqual(sok(varor, "eva"), ["Pusselmatta i mjukt skum, EVA"]);
  assert.deepEqual(sok(varor, "atv"), ["Elvinsch ATV 2041 kg"]);
  assert.deepEqual(sok(varor, "ris"), ["Förvaringsbehållare för ris och foder"]);
  assert.deepEqual(sok(varor, "ask"), ["Askhink 15 liter med lock"]);
  // Ett led mitt i en riktig sammansättning står kvar, sist.
  const hjul = ["Bakhjulsstöd för motorcykel", "Stöd i gummi", "Bak och fram", "Hjul 4 tum"];
  assert.deepEqual(sok(hjul, "hjul"), ["Hjul 4 tum", "Bakhjulsstöd för motorcykel"]);
});

test("den som är på väg mot ett längre ord ser varorna ändå", () => {
  // "bor" är början på "bord" i "Matbord": sökningen går vid varje tangent.
  const bord = ["Matbord 110 cm", "Bord i ek", "Mat till katt", "Borr 10 mm"];
  assert.equal(sok(bord, "bor").includes("Matbord 110 cm"), true);
  assert.deepEqual(sok(["Fåtölj i sammet", "Bäddfåtölj i grått", "Bädd 90 cm"], "fåtö").sort(), ["Bäddfåtölj i grått", "Fåtölj i sammet"]);
});

test("ordet som varans eget namn går före bokstäver som råkar inleda ett annat", () => {
  // ☠️ "ford" visade en fordonsmarkis och ett byggfordon före delarna till Ford, "foto" en fotogenvärmare.
  const ford = ["Fordonsmarkis med 270 graders täckning", "Elfordon för barn med tre hjul", "Turboaggregat till Ford Escape 2013", "Fotsteg till Ford pickup", "Ramper för fordon", "Markis 3 m i grått"];
  assert.deepEqual(sok(ford, "ford").slice(0, 2).sort(), ["Fotsteg till Ford pickup", "Turboaggregat till Ford Escape 2013"]);
  const foto = ["Fotogenvärmare 20 kW, torpedovärmare", "Bakgrundsstativ för foto, 3,5 m bred", "Värmare i stål"];
  assert.equal(sok(foto, "foto")[0], "Bakgrundsstativ för foto, 3,5 m bred");
  // "silver" är ingen sil, och veckoprogrammet gör inte termostaten till ett program.
  assert.equal(sok(["Navkapslar 16 tum silver, 4-pack", "Diskho i rostfritt stål med sil"], "sil")[0], "Diskho i rostfritt stål med sil");
  const program = ["Programmerbar termostat med veckoprogram", "Bordsdiskmaskin med sex program", "Program för tvätt", "Termostat 24 V"];
  assert.equal(sok(program, "program").indexOf("Programmerbar termostat med veckoprogram") > sok(program, "program").indexOf("Bordsdiskmaskin med sex program"), true);
});

test("3 in 1 är 3-i-1", () => {
  // ☠️ En kund skrev "13 in 1" och fick en momentskruvmejsel i in-lbs i stället för spelbordet.
  const namn = ["Momentskruvmejsel 10–70 in-lbs (1,13–7,91 Nm) med 12 bits", "13-i-1-spelbord med bordsfotboll och biljard", "Klätterställning inne 8-i-1 i trä", "Mixer 3 i 1 med skål"];
  assert.equal(sok(namn, "13 in 1")[0], namn[1]);
  assert.equal(sok(namn, "13-in-1")[0], namn[1]);
  assert.equal(sok(namn, "3 in 1 mixer")[0], namn[3]);
});

test("en sammansättning vars andra led aldrig står för sig är ändå varan", () => {
  // Sedda i jämförelsen före och efter, 14 000 frågor mot katalogen.
  const turbo = ["Läckagetestare för turbo med mätare", "Turboaggregat med packningssats", "Bastuaggregat 6 kW", "Elstängselaggregat 12 V", "Bastu i cederträ", "Elstängsel 200 m"];
  assert.equal(sok(turbo, "turbo")[0], "Turboaggregat med packningssats");
  const ljud = ["Käpphäst i plysch med ljud", "Ljuddämpande matta för bilar"];
  assert.equal(sok(ljud, "ljud")[0], "Ljuddämpande matta för bilar");
  const kabel = ["Kabelhållare för kabelspolar, hopfällbar", "Skrivbord med hylla och kabelhål", "Hållare för kabel"];
  assert.equal(sok(kabel, "kabelhål")[0], "Skrivbord med hylla och kabelhål");
});

test("formen med bindestreck och ändelserna -lös och -fri", () => {
  const form = ["Pitchingskärm Z-form för baseboll", "Sidobord i C-form 30 cm", "L-formad hörnsoffa med schäslong", "Bokhylla L-formad för hörn"];
  assert.deepEqual(sok(form, "l-form").slice(0, 2), ["L-formad hörnsoffa med schäslong", "Bokhylla L-formad för hörn"]);
  const los = ["Armlös snurrfåtölj i chenille", "Gungfåtölj med lös fotpall i linnelook", "Arm till bänk"];
  assert.equal(sok(los, "fåtölj lös")[0], "Gungfåtölj med lös fotpall i linnelook");
});

test("den som skriver ett halvt ord ser varorna som börjar så först", () => {
  const namn = ["Vingtorkställ i rostfritt – 8 cm tjockt hopfällt", "Hopfällbar solsäng i aluminium", "Hopfällbart skrivbord i vitt"];
  assert.deepEqual(sok(namn, "hopfäll").slice(0, 2).sort(), ["Hopfällbar solsäng i aluminium", "Hopfällbart skrivbord i vitt"]);
});

test("en avledning är en träff, sist, och en böjning av ett annat ord är ingen", () => {
  const anga = ["Stående klädångare rosa, 1800 W", "Bullvärmare med ånga och två hyllor", "Krok för kläder", "Byrå med ingångar för kablar", "Klädställ i stål", "Klädstång 90 cm", "Klädskåp i vitt", "Ställ i trä", "Stång 2 m", "Skåp 80 cm"];
  assert.deepEqual(sok(anga, "ånga"), ["Bullvärmare med ånga och två hyllor", "Stående klädångare rosa, 1800 W"]);
  const par = ["Bärbara skyltstolpar i stål", "Stolpe 90 cm", "Bilramper 2-pack, 3629 kg per par", "Skylt i trä", "Stol i ek"];
  assert.deepEqual(sok(par, "par"), ["Bilramper 2-pack, 3629 kg per par"]);
  const form = ["Golvlampa i bågform med marmorfot", "Bågformad golvlampa med skärm"];
  assert.equal(sok(form, "bågform").length, 2);
});

test("en omtyckt sammansättning går före en okänd vara som råkar heta bara ordet", () => {
  // Katalogen står populärast först. "stol" började med "Romersk stol", en träningsbänk,
  // före varenda kontorsstol, och "skåp" med tre skåp för brandfarliga vätskor.
  const fyll = Array.from({ length: 2500 }, (_, i) => `Vara nummer ${i}`);
  const katalog = ["Kontorsstol med hög rygg", ...fyll, "Romersk stol för ryggträning"];
  assert.deepEqual(sok(katalog, "stol"), ["Kontorsstol med hög rygg", "Romersk stol för ryggträning"]);
  // Den som heter exakt så har ett försprång: en säng går före en solsäng som är lite mer omtyckt.
  const sangar = ["Solsäng i textilen", ...fyll.slice(0, 900), "Hopfällbar säng på hjul", ...fyll.slice(900)];
  assert.deepEqual(sok(sangar, "säng"), ["Hopfällbar säng på hjul", "Solsäng i textilen"]);
});

test("ett é är en bokstav", () => {
  // "buffévärmare" delades vid é, så "värmare" stod som eget ord före varenda dieselvärmare.
  const namn = ["Buffévärmare 2-pack i rostfritt stål", "Vattenkokare i svart och roséguld", "Trädgårdsrosor i guld", "Rosenbåge i guldfärgad metall"];
  assert.deepEqual(sok(namn, "roséguld"), ["Vattenkokare i svart och roséguld"]);
  assert.deepEqual(sok(["Spaljé i trä 180 cm", "Bågspaljé i metall"], "spalje"), ["Spaljé i trä 180 cm", "Bågspaljé i metall"]);
  assert.deepEqual(sok(["Cafébord i stål för två", "Runt kafébord"], "cafe"), ["Cafébord i stål för två"]);
});

// ── Kategorierna: ordets egen hylla ─────────────────────────────────────────
const KAT = [
  { n: "Möbler", f: -1 }, { n: "Soffor & bäddsoffor", f: 0 }, { n: "Barn & Familj", f: -1 }, { n: "Barnmöbler", f: 2 },
  { n: "Hem & Inredning", f: -1 }, { n: "Mattor", f: 4 }, { n: "Bil & Garage", f: -1 }, { n: "Biltillbehör", f: 6 }, { n: "Sport & Fritid", f: -1 },
  { n: "Husdjur", f: -1 }, { n: "Hundbäddar & hundsoffor", f: 9 },
];
const medKat = (varor: { n: string; k: number[] }[], q: string) => rankaMedInfo(varor, (v) => v.n, q, undefined, { kat: KAT, av: (v) => v.k }).traffar.map((v) => v.n);

test("kategorin som heter som sökordet går först, också när ordet finns i mycket annat", () => {
  // "mattor" visade ljuddämpning till bilen och en brottningsmatta före mattorna i kategorin Mattor.
  const varor = [
    { n: "Ljuddämpande matta för bilar", k: [7] }, { n: "Brottningsmatta i skum", k: [8] }, { n: "Yogamatta 6 mm", k: [8] }, { n: "Gymmatta i gummi", k: [8] },
    { n: "Golfmatta för bilen", k: [7] }, { n: "Tvättbar bohemisk matta 1,8 x 2,7 m", k: [5] }, { n: "Entrématta 152 x 91 cm", k: [5] }, { n: "Garagematta i filt", k: [5] },
  ];
  for (const q of ["matta", "mattor"]) assert.deepEqual(medKat(varor, q).slice(0, 3).sort(), ["Entrématta 152 x 91 cm", "Garagematta i filt", "Tvättbar bohemisk matta 1,8 x 2,7 m"]);
});

test("barnsoffan står efter sofforna när kunden inte skrivit barn", () => {
  const varor = [
    { n: "Barnsoffa i jordgubbsdesign", k: [1, 3] }, { n: "Tresitssoffa 212 cm i manchester", k: [1] }, { n: "Bäddsoffa 102 cm i teddylook", k: [1] },
    { n: "Hörnsoffa med schäslong", k: [1] }, { n: "Trädgårdssoffa i rotting", k: [4] },
    { n: "Hundsoffa 64 cm med rygg", k: [10] },
  ];
  assert.deepEqual(medKat(varor, "soffa"), ["Tresitssoffa 212 cm i manchester", "Bäddsoffa 102 cm i teddylook", "Hörnsoffa med schäslong", "Barnsoffa i jordgubbsdesign", "Trädgårdssoffa i rotting", "Hundsoffa 64 cm med rygg"]);
  assert.equal(medKat(varor, "barnsoffa")[0], "Barnsoffa i jordgubbsdesign");
});

test("ett bindestreck gör en sammansättning, och en romersk stol är ett träningsredskap", () => {
  const fyll = Array.from({ length: 2500 }, (_, i) => `Vara nummer ${i}`);
  // "DJ-bord" räknades som ett eget "bord" och fick försprånget.
  assert.deepEqual(sok(["Sidobord på hjul", "Matbord 110 cm", ...fyll, "Hopfällbart DJ-bord i svart"].slice(0, 2).concat("Hopfällbart DJ-bord i svart", fyll), "bord"), ["Sidobord på hjul", "Matbord 110 cm", "Hopfällbart DJ-bord i svart"]);
  assert.equal(sok(["Hopfällbara stolar i böjträ", "Romersk stol och träningsbänk", "Kontorsstol med hög rygg"], "stol").at(-1), "Romersk stol och träningsbänk");
  assert.equal(sok(["Romersk stol och träningsbänk", "Kontorsstol med hög rygg"], "romersk stol")[0], "Romersk stol och träningsbänk");
});

test("en orimligt lång sökning fäller inte motorn", () => {
  // ☠️ Ett ord på 5 000 tecken gav "Invalid regular expression", och söksidan svarade med ett fel.
  const namn = ["Soffa i sammet", "Stol i trä"];
  for (const q of ["a".repeat(5000), "stol ".repeat(2000), "1".repeat(3000)]) {
    assert.doesNotThrow(() => rankaMedForslag(namn, (n) => n, q));
    assert.doesNotThrow(() => rankaMedInfo(namn, (n) => n, q));
  }
  assert.deepEqual(sok(namn, `soffa${" ".repeat(300)}`), ["Soffa i sammet"]);
  assert.equal(kapadFraga("soffa i sammet"), "soffa i sammet");
  assert.equal(kapadFraga("x".repeat(500)).length, 120);
});
