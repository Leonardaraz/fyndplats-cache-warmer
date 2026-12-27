// Den danska sökningen. Varje prov är något som var fel mot en hel varulista: "sofa"
// visade en hundramp först, "lampe" en verkstadsbräda och "sofa med sovefunktion" ingenting.
import { test } from "node:test";
import assert from "node:assert/strict";
import { byggSokindex, sok, sokMed, type Sokpost } from "./sok.ts";

const KAT = [
  { id: "sofaer", namn: "Sofaer", sokord: ["sofa", "2-personers sofa"], avdelning: "moebler" },
  { id: "hundesenge", namn: "Hundesenge og hundesofaer", sokord: ["hundeseng", "hundekurv"], avdelning: "kaeledyr" },
  { id: "hunderamper", namn: "Hundetrapper og hunderamper", sokord: ["hunderampe"], avdelning: "kaeledyr" },
  { id: "gulvlamper", namn: "Gulvlamper", sokord: ["gulvlampe", "standerlampe"], avdelning: "bolig" },
  { id: "bilrullere", namn: "Bilrullere", sokord: ["liggebræt"], avdelning: "bil-og-garage" },
  { id: "sengeborde", namn: "Sengeborde", sokord: ["natbord", "sengebord"], avdelning: "moebler" },
  { id: "tov", namn: "Tov og wirer", sokord: ["reb"], avdelning: "vaerktoej" },
  { id: "beslag", namn: "Beslag", sokord: ["skuffegreb"], avdelning: "vaerktoej" },
];
const v = (id: string, namn: string, kategori: string, mer: Partial<Sokpost> = {}): Sokpost => ({ id, namn, kategori, val: [], iLager: true, omtalt: 0, ...mer });
const VARER = [
  v("rampe", "Hunderampe til sofa og seng", "hunderamper", { omtalt: 90 }),
  v("hundesofa", "Hundesofa i fløjl med kant", "hundesenge", { omtalt: 50 }),
  v("sofa1", "Bred sofa i grå fløjl med kopholdere", "sofaer", { omtalt: 2 }),
  v("sofa2", "Hjørnesofa med opbevaring, beige, 200 cm", "sofaer", { omtalt: 12 }),
  v("sofa3", "Lille 2-personers sofa i velourlook", "sofaer", { omtalt: 5, iLager: false }),
  v("sovesofa", "Sovesofa med tre positioner, mørkegrå", "sofaer", { omtalt: 3 }),
  v("sofabord", "Sofabord i egelook med hylde", "sengeborde"),
  v("bilrulle", "Liggebræt til værksted, LED-lampe, blå", "bilrullere", { omtalt: 70 }),
  v("gulvlampe", "Gulvlampe med tre hylder", "gulvlamper", { omtalt: 4 }),
  v("buelampe", "Buelampe med marmorfod", "gulvlamper", { omtalt: 9 }),
  v("natbord", "Sengebord med to skuffer, hvid", "sengeborde", { omtalt: 8 }),
  v("natbord2", "Væghængte sengeborde i højglans, 2 stk.", "sengeborde", { val: ["Hvid", "Sort"] }),
  v("reb", "Flettet nylonreb, sort", "tov"),
  v("greb", "Skuffegreb i messing, 10 stk.", "beslag"),
  // Ord som finns i en riktig varulista, så att förleden är kända.
  v("ovrigt1", "Skuffe i nylon, 2 stk.", "beslag"),
  v("ovrigt2", "Plade i marmor, 30 × 30 cm", "beslag"),
  v("ovrigt3", "Hjørne til hylde", "beslag"),
  v("ovrigt4", "Sovestol til to", "sengeborde"),
  v("ovrigt5", "Sovepose til børn", "beslag"),
  v("ovrigt6", "Soveplads", "beslag"),
  v("ovrigt7", "Stol med plads, pose og greb", "beslag"),
  v("ovrigt8", "Fod til bord, pakke med 4", "beslag"),
];
const index = byggSokindex(VARER, KAT);
const s = (q: string) => sok(index, q);

test("varan före varan som bara nämner den, och ordets egen kategori först", () => {
  assert.deepEqual(new Set(s("sofa").slice(0, 3)), new Set(["sofa2", "sovesofa", "sofa1"]));
  assert.ok(s("sofa").indexOf("sofa2") < s("sofa").indexOf("sovesofa"), "den mest omtyckta först");
  assert.ok(s("sofa").indexOf("hundesofa") > s("sofa").indexOf("sofa1"));
  assert.ok(s("sofa").indexOf("rampe") > s("sofa").indexOf("hundesofa"), "rampen til sofaen är ingen sofa");
  assert.deepEqual(s("lampe").slice(0, 2), ["buelampe", "gulvlampe"]);
  assert.equal(s("lampe").at(-1), "bilrulle");
});

test("ett ord i alla sina böjningar ger samma varor", () => {
  assert.deepEqual(s("sofaer"), s("sofa"));
  assert.deepEqual(s("lamper"), s("lampe"));
  assert.deepEqual(s("sengeborde"), s("sengebord"));
  assert.deepEqual(s("natborde"), s("natbord"));
  assert.deepEqual(s("gulvlampen")[0], "gulvlampe");
});

test("bokstäver mitt i ett annat ord är ingen träff", () => {
  assert.deepEqual(s("reb"), ["reb"], "skuffegreb är inget reb");
  assert.deepEqual(new Set(s("fod")), new Set(["buelampe", "ovrigt8"]), "marmorfod har en fod");
});

test("småord och frågeord krävs inte, och färgen får stå var som helst", () => {
  assert.equal(s("lampe til stuen").length > 0, true);
  assert.deepEqual(s("grå sofa").slice(0, 1), ["sofa1"]);
  assert.deepEqual(s("hvidt sengebord").sort(), ["natbord", "natbord2"], "färgen står i valen");
  assert.deepEqual(s("billig sofa"), s("sofa"));
  assert.deepEqual(s("sofa 200 cm"), ["sofa2"]);
  assert.deepEqual(s("sofa 200cm"), ["sofa2"]);
});

test("ord som inte finns stryks med besked, men aldrig ordet som är varan", () => {
  const u = sokMed(index, "sofa med sovefunktion");
  assert.equal(u.ids[0], "sovesofa", "sovefunktion är en sovesofa");
  const w = sokMed(index, "gulvlampe til terrassen");
  assert.deepEqual(w.ids.slice(0, 1), ["gulvlampe"]);
  assert.deepEqual(w.strukket, ["terrassen"]);
  // Vi har ingen elbil: den som söker den ska inte få allt med "hvid".
  assert.deepEqual(sokMed(index, "elbil hvid").ids, []);
});

test("ett skrivfel rättas och sägs", () => {
  const u = sokMed(index, "gulvlmpe");
  assert.equal(u.ids[0], "gulvlampe");
  assert.equal(u.rettet, "gulvlampe");
  assert.equal(sokMed(index, "sengebrod").rettet, "sengebord");
  assert.equal(sokMed(index, "sofa").rettet, undefined);
});

test("isär och ihop: spise bord är spisebord", () => {
  assert.deepEqual(s("gulv lampe"), s("gulvlampe"));
  assert.deepEqual(s("sofa bord")[0], "sofabord");
  // Et sammensat ord som ingen vare har: huvudet gäller.
  const u = sokMed(index, "stuelampe");
  assert.equal(u.ids[0], "buelampe");
});

test("den som är mitt i ordet ser varorna som börjar så", () => {
  assert.equal(s("gulvl")[0], "gulvlampe");
  assert.deepEqual(new Set(s("gulvl")), new Set(["gulvlampe", "buelampe"]), "gulvlamper är en kategori, och buelampen står i den");
  assert.ok(["sofa1", "sofa2", "sovesofa", "sofabord"].includes(s("sof")[0]));
  assert.ok(s("so").length > 0);
});

test("det köpbara först, också när det slutsålda är det bästa", () => {
  const r = s("sofa");
  assert.equal(r.at(-1), "sofa3");
  assert.deepEqual(sokMed(index, "2-personers sofa velourlook").ids, ["sofa3"]);
});

// Kategoriernas sökord är kundens egna ord för varorna, ofta flera ord i rad.
const K2 = [
  { id: "afloebsrensere", namn: "Afløbsrensere", sokord: ["stoppet afløb", "rensebånd"], avdelning: "vaerktoej" },
  { id: "poelse", namn: "Kødhakkere og pølsestoppere", sokord: ["pølsestopper"], avdelning: "storkoekken" },
  { id: "hundebure", namn: "Hundebure og hvalpegårde", sokord: ["hundebur", "løbegård til hund"], avdelning: "kaeledyr" },
  { id: "kaninbure", namn: "Kaninbure og løbegårde", sokord: ["kaninbur", "løbegård"], avdelning: "kaeledyr" },
  { id: "drivhuse", namn: "Drivhuse", sokord: ["drivhus"], avdelning: "have" },
  { id: "stel", namn: "Hæve-sænkeborde", sokord: ["elektrisk skrivebord"], avdelning: "moebler" },
  { id: "pumper", namn: "Havepumper", sokord: ["vandpumpe til have"], avdelning: "have" },
  { id: "dekoration", namn: "Bryllup og fest", sokord: [], avdelning: "bolig" },
  { id: "hynder", namn: "Hynder til havemøbler", sokord: ["hynde til bænk"], avdelning: "have" },
];
const V2 = [
  v("rens", "Rensespiral med håndsving", "afloebsrensere"),
  v("pstop", "Stor pølsestopper i stål", "poelse", { omtalt: 40 }),
  v("hbur", "Hundebur i hvid MDF med to døre", "hundebure", { omtalt: 4 }),
  v("hgaard", "Hvalpegård med otte paneler", "hundebure"),
  v("kbur", "Kaninbur på hjul med rampe, gråt", "kaninbure", { omtalt: 30 }),
  v("kgaard", "Løbegård til marsvin med hus, 120 cm", "kaninbure", { omtalt: 9 }),
  v("bue", "3 baggrundsbuer i guld", "dekoration", { omtalt: 60 }),
  v("netbur", "Net-bur til grøntsager og bær", "drivhuse", { omtalt: 50 }),
  v("mini", "Mini drivhus med tre niveauer", "drivhuse"),
  v("mini2", "Minidrivhus til altanen", "drivhuse", { omtalt: 5 }),
  v("stel1", "Hæve-sænkestel med to motorer", "stel", { omtalt: 20 }),
  v("stel2", "Hæve-sænkebord med plade i eg", "stel", { omtalt: 3 }),
  v("crosstr", "Elektrisk mini crosstrainer til skrivebordet", "dekoration", { omtalt: 70 }),
  v("pumpe", "Vandpumpe til haven", "pumper"),
  v("marsvinehus", "Marsvinehus i træ", "kaninbure"),
  v("saede", "Sædehynder i grå, 4 stk.", "hynder"),
  v("foder", "Foderskål til kanin og marsvin", "kaninbure"),
  v("loungesaet", "Loungesæt med hynder til havemøbler", "drivhuse", { omtalt: 80 }),
];
const i2 = byggSokindex(V2, K2);
const s2 = (q: string) => sok(i2, q);

test("ett sökord på flera ord ger kategorins varor, i vilken ordning orden än står", () => {
  assert.deepEqual(s2("stoppet afløb"), ["rens"], "inte pølsestopperen");
  assert.deepEqual(s2("afløb stoppet"), ["rens"]);
  assert.deepEqual(new Set(s2("løbegård til hund").slice(0, 2)), new Set(["hbur", "hgaard"]));
  assert.deepEqual(s2("hynder til havemøbler")[0], "saede", "kategorins namn, före varan som nämner dem");
});

test("sökordet hindrar inte varan som heter så, men går före den som bara nämner det", () => {
  assert.deepEqual(new Set(s2("elektrisk skrivebord").slice(0, 2)), new Set(["stel1", "stel2"]));
  assert.equal(s2("elektrisk skrivebord").at(-1), "crosstr");
});

test("säger sökordet en storlek kommer varorna med den först, och räcker de visas inga andra", () => {
  assert.deepEqual(s("2-personers sofa").at(-1), "sofa3", "den enda är slutsåld: de andra sofaerne går att köpa");
  assert.ok(s("2-personers sofa").length > 1);
  const manga = byggSokindex([...VARER, ...[1, 2, 3, 4].map((n) => v(`to${n}`, `2-personers sofa i stof, ${100 + n} cm`, "sofaer"))], KAT);
  assert.deepEqual(new Set(sok(manga, "2-personers sofa")), new Set(["to1", "to2", "to3", "to4", "sofa3"]));
});

test("sökordet med en färg till kräver färgen", () => {
  assert.deepEqual(s2("løbegård til hund hvid"), ["hbur"]);
});

test("isär och ihop: båda skrivsätten är med", () => {
  assert.deepEqual(new Set(s2("mini drivhus")), new Set(["mini", "mini2"]));
  assert.deepEqual(new Set(s2("minidrivhus")), new Set(["mini", "mini2"]));
  assert.ok(s2("Løbegård til marsvin med hus, 120 cm").includes("kgaard"), "varans eget namn hittar varan");
});

test("have är inte hæve, och bur är inte buer", () => {
  assert.equal(s2("vandpumpe til have")[0], "pumpe");
  assert.ok(!s2("have").includes("stel1"));
  assert.ok(!s2("bur").includes("bue"));
});

test("ae, oe och aa är æ, ø och å medan ordet skrivs", () => {
  const i = byggSokindex([v("lak", "Lakridspresse med plade", "sengeborde", { omtalt: 9 }), v("stol", "Lænestol i fløjl", "sengeborde"), v("tov", "Haandsav i stål", "tov")], KAT);
  assert.deepEqual(sok(i, "lae"), ["stol"]);
  assert.deepEqual(new Set(sok(i, "la")), new Set(["lak", "stol"]));
  assert.deepEqual(sok(i, "haa"), ["tov"], "står ordet så i namnet gäller det");
});

test("det halvskrivna ordet är i första hand det vanligaste som börjar så", () => {
  const farg = byggSokindex([...[1, 2, 3].map((n) => v(`s${n}`, `Sort kasse nr. ${n}`, "sengeborde")), v("sofa", "Sofa til to", "sofaer")], KAT);
  assert.equal(sok(farg, "so")[0], "sofa", "en färg är ingen vara");
  const sma = byggSokindex([v("m", "Madras med gel", "sengeborde"), v("k", "Kasse med låg", "sengeborde"), v("s", "Søjle i træ", "sengeborde"), v("so", "Sø i plast", "sengeborde"), v("sofa", "Sofa til to", "sofaer")], KAT);
  assert.deepEqual(sok(sma, "me"), [], "med är inget sökord");
  assert.ok(sok(sma, "so").includes("sofa"), "so är inte sø medan man skriver");
  const i = byggSokindex([v("laeder", "Læderpresse med plade", "sengeborde", { omtalt: 90 }), v("a", "Lænestol i fløjl", "sengeborde"), v("b", "Lænestole i stof, 2 stk.", "sengeborde"), v("c", "Lænestol til to", "sengeborde")], KAT);
  assert.deepEqual(sok(i, "læ").at(-1), "laeder");
  assert.equal(sok(i, "læd")[0], "laeder");
});

test("djurens varor går först när ordet mest är deras", () => {
  assert.deepEqual(new Set(s2("bur").slice(0, 2)), new Set(["hbur", "kbur"]));
});

// Ord där den första delen inte säljs för sig ("medicin", "felt"), och där fogen är ett s.
const K3 = [
  { id: "telte", namn: "Telte", sokord: ["telt"], avdelning: "have" },
  { id: "skabe", namn: "Skabe", sokord: ["skab"], avdelning: "moebler" },
  { id: "katte", namn: "Kattebakker og kattehuse", sokord: ["kattetræ"], avdelning: "kaeledyr" },
  { id: "hunde", namn: "Hundebure og hvalpegårde", sokord: ["hundebur"], avdelning: "kaeledyr" },
  { id: "loeft", namn: "Hejs og løbekatte", sokord: ["kædetalje"], avdelning: "vaerktoej" },
  { id: "motion", namn: "Motionscykler og gåbånd", sokord: ["motionscykel"], avdelning: "sport" },
  { id: "ude", namn: "Udekøkkener", sokord: ["udekøkken"], avdelning: "have" },
];
const V3 = [
  v("redskabstelt", "Redskabstelt med lynlås", "telte"),
  v("redskab", "Redskab til haven", "telte"),
  v("stel", "Stel i stål til telt", "telte"),
  ...["Skoskab", "Køkkenskab", "Glasskab", "Hjørneskab", "Vægskab", "Værktøjsskab"].map((n, i) => v(`skab${i}`, `${n} i træ`, "skabe")),
  ...["Sko", "Køkken", "Glas", "Hjørne", "Væg", "Værktøj", "Skab"].map((n, i) => v(`del${i}`, `${n} i miniature`, "loeft")),
  v("medicin", "Medicinskab med lås", "skabe"),
  v("opbevaring", "Opbevaring til garagen", "skabe"),
  v("loebekat", "Løbekat til bjælke", "loeft", { omtalt: 90 }),
  v("bakke", "Kattebakke med låg", "katte", { omtalt: 3 }),
  v("hus", "Kattehus i filt", "katte", { omtalt: 2 }),
  v("toilet", "Kattetoilet i eg", "katte", { omtalt: 1 }),
  v("kradse", "Kradsestolpe med rund seng", "katte"),
  v("hvalp", "Hvalpegård med otte paneler", "hunde"),
  v("hbur", "Hundebur i stål", "hunde"),
  v("hund", "Hund i plys", "loeft"),
  v("bur", "Bur til kanin", "loeft"),
  v("huller", "Hylde med huller i stål", "skabe"),
  v("hul", "Hul i midten", "skabe"),
  v("fold", "Foldbar vogn med store ruller, lyserød", "loeft"),
  v("fold2", "Fold i papir", "loeft"),
  v("bar", "Bar til stuen", "skabe"),
  v("rul", "Rulle i stål", "loeft"),
  v("ler", "Ler til keramik, 5 kg, rød", "loeft"),
  v("lyse", "Lyse farver, seks tuber", "loeft"),
  v("gaa", "Gåbånd til under skrivebordet", "motion"),
  v("bord", "Bord på hjul til løbebånd", "motion"),
  v("modul", "Udekøkkenmodul med to skuffer", "ude"),
  v("ukok", "Udekøkken på hjul", "ude"),
  v("mod", "Modul til reol", "skabe"),
];
const i3 = byggSokindex(V3, K3);
const s3 = (q: string) => sok(i3, q);

test("sista ledet känns igen också när det första inte är ett ord för sig", () => {
  assert.ok(s3("telt").includes("redskabstelt"), "redskabs|telt, inte redskab|stelt");
  assert.ok(!s3("stel").includes("redskabstelt"));
  assert.ok(s3("skab").includes("medicin"), "medicin|skab");
  assert.ok(!s3("ring").includes("opbevaring"), "opbeva|ring är inget ord");
});

test("en böjning eller ändelse är inget sista led", () => {
  assert.deepEqual(s3("bar"), ["bar"], "fold|bar är ett adjektiv");
  assert.deepEqual(s3("ler"), ["ler"], "ruller är flera hjul, inte rul|ler");
  assert.deepEqual(s3("rød"), ["ler"], "lyserød är rosa");
});

test("ett ord som mest är förled är det kunden menar: kat är kattens saker, inte løbekatten", () => {
  assert.deepEqual(s3("kat").slice(0, 3), ["bakke", "hus", "toilet"]);
  assert.ok(s3("kat").includes("kradse"), "kradsestolpen står i kattens kategori");
  assert.ok(s3("hund").includes("hvalp"));
  assert.ok(s3("køkken").includes("modul"), "ude|køkken|modul");
});

test("kundens ord för det vi kallar annat ger båda", () => {
  assert.ok(s3("løbebånd").includes("gaa"));
  assert.ok(s3("løbebånd").includes("bord"));
});

test("börn är barn, och barn är inte bar", () => {
  const i = byggSokindex([
    v("bbord", "Børnebord med to stole", "sengeborde"),
    v("barbord", "Barbord med to skamler", "sengeborde", { omtalt: 9 }),
    v("bar", "Bar i eg", "sengeborde"),
    v("bort", "Bord til børn", "sengeborde"),
    v("glas", "Glas til vin", "sengeborde"),
    v("glat", "Glat plade", "sengeborde"),
  ], KAT);
  assert.deepEqual(new Set(sok(i, "barn ")), new Set(["bbord", "bort"]));
  assert.deepEqual(new Set(sok(i, "børn ")), new Set(["bbord", "bort"]));
  assert.deepEqual(sok(i, "glas "), ["glas"]);
});

test("en vara som säljs för sig går före den som har ordet som förled", () => {
  const i = byggSokindex([
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => v(`boks${n}`, `Kompressorkøleboks ${n * 10} liter`, "sengeborde", { omtalt: 90 })),
    v("boks", "Køleboks 5 liter", "sengeborde"),
    v("komp", "Kompressor 12 V", "sengeborde"),
  ], KAT);
  assert.equal(sok(i, "kompressor")[0], "komp");
});

test("avdelningens namn ger hela avdelningen, det mest omtyckta först", () => {
  const K = [
    { id: "badevaerelse", namn: "Badeværelse", sokord: ["badeværelse", "bad", "toilet"], avdelning: null },
    { id: "bil-og-garage", namn: "Bil og garage", sokord: [], avdelning: null },
    { id: "kurve", namn: "Vasketøjskurve", sokord: [], avdelning: "badevaerelse" },
    { id: "bskabe", namn: "Badeværelsesskabe", sokord: ["badeværelsesskab"], avdelning: "badevaerelse" },
    { id: "hbad", namn: "Hundepleje", sokord: [], avdelning: "kaeledyr" },
    { id: "ramper", namn: "Ramper", sokord: ["rampe"], avdelning: "bil-og-garage" },
  ];
  const i = byggSokindex([
    v("kurv", "Smal vasketøjskurv i bambus", "kurve", { omtalt: 8 }),
    v("bskab", "Badeværelsesskab i bambus", "bskabe", { omtalt: 2 }),
    v("hund", "Hundebadestation med rampe", "hbad", { omtalt: 99 }),
    v("rampe", "Rampe i gummi til kantsten", "ramper"),
  ], K);
  assert.deepEqual(new Set(sok(i, "bad").slice(0, 2)), new Set(["kurv", "bskab"]));
  assert.deepEqual(new Set(sok(i, "badeværelse")), new Set(["kurv", "bskab"]));
  assert.deepEqual(sok(i, "garage"), ["rampe"]);
  assert.ok(!sok(i, "toilet").includes("kurv"), "ett sökord för en sorts vara är inte hela avdelningen");
  assert.deepEqual(sok(i, "vasketøjskurv til bad"), ["kurv"]);
});

test("en stige är en stige, fast kunstige också slutar så", () => {
  const i = byggSokindex([v("stige", "Teleskopstige i aluminium", "beslag"), v("s", "Stige i træ", "beslag"), v("kun", "Kunstige blomster, kun til pynt", "beslag", { omtalt: 9 })], KAT);
  assert.deepEqual(new Set(sok(i, "stige ")), new Set(["stige", "s"]));
});
