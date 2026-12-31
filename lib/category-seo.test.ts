// Run: node --test --experimental-strip-types lib/category-seo.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORY_SEO, categorySeo, kategoriBeskrivning } from "./category-seo.ts";
import { CATEGORY_CONTENT } from "./category-content.ts";
import { MENY_GRUPPER } from "./meny-grupper.ts";
import { MENY_BILD_VAL } from "./meny-bild-val.ts";

// Layoutens template är "%s | Fyndplats" (12 tecken). Google klipper runt 60,
// så själva titeln måste hålla sig under 48 för att aldrig kapas i resultatet.
const SUFFIX = " | Fyndplats".length;

test("titlar ryms i Googles klippgräns", () => {
  for (const [slug, seo] of Object.entries(CATEGORY_SEO)) {
    assert.ok(
      seo.title.length + SUFFIX <= 60,
      `${slug}: "${seo.title}" blir ${seo.title.length + SUFFIX} tecken med suffix (max 60)`
    );
    assert.ok(seo.title.length > 0, `${slug}: tom titel`);
  }
});

test("beskrivningar ligger i det spann Google visar", () => {
  for (const [slug, seo] of Object.entries(CATEGORY_SEO)) {
    assert.ok(
      seo.description.length >= 110 && seo.description.length <= 165,
      `${slug}: beskrivningen är ${seo.description.length} tecken (ska vara 110–165)`
    );
  }
});

// Mallen gav 36 nästan identiska sidor — det var halva problemet. Unikhet är
// alltså inte kosmetik utan hela poängen med filen.
test("varje titel och beskrivning är unik", () => {
  const titles = Object.values(CATEGORY_SEO).map((s) => s.title);
  const descs = Object.values(CATEGORY_SEO).map((s) => s.description);
  assert.equal(new Set(titles).size, titles.length, "dubblerad titel");
  assert.equal(new Set(descs).size, descs.length, "dubblerad beskrivning");
});

// Kategorinamnet ("Friluftsliv & Resa") är hyllskylten som INTE rankar — titeln
// ska vara kundens sökord. Stickprov på de tydligaste omskrivningarna.
test("titlarna använder kundspråk, inte den interna hyllskylten", () => {
  assert.match(categorySeo("friluftsliv-resa")!.title, /[Cc]amping/);
  assert.match(categorySeo("mat-vattenskalar")!.title, /skålar/i);
  assert.match(categorySeo("hundgrindar")!.title, /[Hh]undgrind/);
  assert.match(categorySeo("gamingstolar")!.title, /[Gg]amingstol/);
  // Runda S19: hundtrapporna fick en egen sida, och Lek & Tillbehör tog agility.
  assert.match(categorySeo("lek-tillbehor-for-husdjur")!.title, /[Aa]gility/);
  assert.match(categorySeo("hundtrappor-hundramper")!.title, /[Hh]undtrappa/);
  assert.match(categorySeo("klostrad")!.title, /[Kk]lösträd/);
  assert.match(categorySeo("elbilar-for-barn")!.title, /[Ee]lbil/);
  // Runda S20: hemmagymmen fick en egen sida, och Träning & Gym samlar redskapen.
  assert.match(categorySeo("traning-gym")!.title, /[Tt]räningsredskap/);
  assert.match(categorySeo("hemmagym-kraftstationer")!.title, /[Hh]emmagym/);
  assert.match(categorySeo("hantlar-hantelset")!.title, /[Hh]antlar/);
  assert.match(categorySeo("knastolar")!.title, /[Kk]nästol/);
  assert.match(categorySeo("uppresningsfatoljer")!.title, /[Uu]ppresningsfåtölj/);
});

// Två kategorisidor som siktar på samma huvudord delar på rankingen i stället
// för att lägga den på en sida. 2026-09-24 fick klösträd, elbilar och elva andra
// sökord egna kategorier, och de gamla samlingssidorna (Lek & Tillbehör för
// husdjur, Leksaker & Spel) bytte till ord som ingen annan sida tar.
// Samma dag kom fyra säsongssidor till: halloweendekoration, juldekoration,
// eldkorgar och konstväxter, och Trädgårds åtta underkategorier fick egna titlar.
// Runda S7 lade till elva: badrumsskåp, golvlampor, elkaminer, värmefläktar,
// verktygsvagnar, bäddfåtöljer, massagestolar, tv-bänkar, skoskåp, köksöar och
// boxningssäckar. Belysning och Förvaring släppte golvlampor och skoskåp.
// Runda S8 lade till sex: kaninburar, hamsterburar, terrarier, hönshus, hundvagnar
// och vedställ.
// Runda S9 lade till hantlar, träningsbänkar och motionscyklar, och Träning & Gym
// släppte hantlar för hemmagym.
// Runda S10 lade till speglar, badrumsspeglar, sidobord, nattduksbord, byråer,
// bokhyllor, tvättkorgar och vattenkokare, och Förvaring släppte byrå och bokhylla.
// Runda S11 lade till pallar, sittpuffar, klädhängare och hallmöbler, sideboards,
// vinställ, barnmöbler och projektordukar.
// Runda S12 lade till massagebänkar. Massage & Återhämtning och Kropp &
// Välbefinnande hade båda "Massagebänkar" i titeln och tog uppresningsfåtölj
// och kontorsstol med massage respektive rollator, ljusterapilampa och sittdyna.
// Runda S13 lade till soptunnor, miniugnar och airfryers, barbord, snurrfåtöljer,
// öronlappsfåtöljer, matgrupper, hörnskrivbord, skärmtak, gnistskydd och elementskydd.
// Runda S14 lade till motorcyklar för barn, valphagar, blomställ, serveringsvagnar
// och odlingslådor. Elbil för barn tappade "motorcykel" och Växthus & odling
// "odlingslådor" ur titeln, så att ingen gammal sida delar ord med en ny.
// Kategoriträdet 2026-09-30 gav nya sidor egna ord (gamingstol, hundgrind,
// garderob, torktumlare, minikyl, hemlarm …). Kontorsstolarna med massage flyttade
// till Kontorsstolar, och duschpallen gick från Pallar till Kropp & välbefinnande,
// som släppte sittdynan ur titeln. Kompostkvarnen finns inte längre i sortimentet.
// "elbil" gäller barnbilarna; elbilsladdare är ett eget ord.
// Runda S15 (2026-10-03) gav knästolarna en egen sida, och Kontorsstolar
// släppte knästol ur titeln.
// Runda S16 (2026-10-22) gav uppresningsfåtöljerna en egen sida, och Massage &
// Återhämtning släppte uppresningsfåtölj ur titeln och tog benmassage.
// Runda S17 (2026-12-22) gav klaffbord, fotbollsmål och rutschkanor egna sidor.
// Matbord & stolar släppte klaffbord ur titeln och tog de runda matborden, och
// Bollsport släppte fotbollsmål och tog basketkorgen, som Utelek & Spel lämnade.
// Dieselvärmarna fick en egen sida samma dag.
// 2026-12-25 fick de 52 kategorier som bara hade namnet som titel en egen (VEVOR-
// trädet, Bygg & Renovering och Företag & Proffs). Domkraften, takräcket och
// handvinschen har egna sidor sedan dess, så Bil & släp släppte dem och tog
// spännbanden, dragkrokslåsen och släpvagnstillbehören.
// Runda S19 (2026-12-27): 22 nya sidor, och de breda sidor som hade orden släppte dem.
test("ett huvudsökord finns i exakt en kategorititel", () => {
  const ord = [
    /parasoll(?!fot)/i, /parasollfot/i, /pergola(?!tak)/i, /paviljong(?!tak)/i, /partytält/i, /pop up-tält/i,
    /(?<![a-zåäö])markis/i, /sidomarkis/i, /hammock/i, /(?<!yoga)hängmatta/i, /hängstol/i, /solsäng/i,
    /solstol/i, /gungställning/i, /kompisgunga/i, /(?<![a-zåäö-])tält/i, /strandtält/i, /skärmtält/i,
    /konsolbord/i, /klädställ(?!ning)/i, /gungstol/i, /gungfåtölj/i, /postlåda/i, /paketlåda/i, /ismaskin/i,
    /sprutpistol/i, /diskbänk/i, /hundtrappa/i, /hundramp/i, /agility/i, /hoppborg/i,
    /målartält/i, /linjemålare/i, /sockervadd/i, /klätterkupol/i, /klätterställning/i,
    // "Sminkbord med spegel" söks för sig och är ingen spegel: därav (?<!med ) nedan.
    /klösträd/i, /elbil(?!sladd)/i, /sparkcykel/i, /hundbädd/i, /hundbur/i, /kattlåd/i, /katthus/i,
    /hundkoj/i, /gunghäst/i, /leksakskök/i, /sandlåd/i, /garagetält/i, /redskapsbod/i,
    /halloween/i, /juldekoration/i, /eldkorg/i, /konstgjorda växter/i,
    /tunnelväxthus/i, /loungeset/i, /paviljongtak/i, /plancha/i, /solcellslamp/i,
    /studsmatta/i, /basketkorg/i, /terrassvärmare/i,
    /badrumsskåp/i, /golvlamp/i, /elkamin/i, /värmefläkt/i, /verktygsvagn/i, /bäddfåtölj/i,
    /massagestol/i, /tv-bänk/i, /skoskåp/i, /köksö/i, /boxningssäck/i,
    /kaninbur/i, /hamsterbur/i, /terrari/i, /hönshus/i, /hundvagn/i, /vedställ/i,
    /hantl/i, /träningsbänk/i, /motionscykel/i, /hemmagym/i,
    /(?<!med )\bspegel\b/i, /badrumsspegel/i, /sidobord/i, /avlastningsbord/i, /nattduksbord/i,
    /byrå/i, /(?<!barn)bokhyll/i, /tvättkorg/i, /vattenkokare/i, /brödrost/i,
    /\bpall\b/i, /stegpall/i, /duschpall/i, /pianopall/i, /rullpall/i, /sittpuff/i, /fotpall/i,
    /klädhängare/i, /klädställning/i, /hallmöbel/i, /hallbänk/i, /sideboard/i, /skänk/i,
    /vitrinskåp/i, /vinställ/i, /vinkyl/i, /vinhylla/i, /barnfåtölj/i, /barnsoffa/i,
    /sminkbord/i, /barngarderob/i, /projektorduk/i,
    /massagebänk/i, /behandlingsbänk/i, /uppresningsfåtölj/i,
    /rollator/i, /ljusterapi/i,
    /soptunn/i, /sopsortering/i, /miniugn/i, /airfryer/i, /varmluftsfritös/i, /barbord/i,
    /bardisk/i, /snurrfåtölj/i, /öronlappsfåtölj/i, /matgrupp/i, /hörnskrivbord/i,
    /skärmtak/i, /entrétak/i, /gnistskydd/i, /elementskydd/i, /radiatorskydd/i,
    /elmotorcykel/i, /motorcykel för barn/i, /valphag/i, /hundhag/i, /växthyll/i, /blomställ/i,
    /blomhyll/i, /blompall/i, /serveringsvagn/i, /barvagn/i, /rullvagn/i, /odlingslåd/i,
    /planteringslåd/i,
    /gamingstol/i, /hundgrind/i, /(?<![a-zåäö])garderob/i, /torktumlare/i, /minikyl/i,
    /hemlarm/i, /trimbord/i, /darttavla/i, /fotbollsmål/i, /träningskläder/i, /staffli/i,
    /domkraft/i, /elbilsladd/i, /cykeltillbehör/i, /klädångare/i, /medicinskåp/i,
    /knästol/i, /lyftfåtölj/i, /benmassage/i,
    /dieselvärmare/i, /klaffbord/i, /slagbord/i, /runda bord/i, /rutschkan/i, /rebounder/i,
    /(?<![a-zåäö])växthus(?![a-zåäö])/i, /miniväxthus/i, /väggväxthus/i, /drivhus/i, /odlingstunnel/i,
    /växthusplast/i, /drivbänk/i,
    /värmejacka/i, /duschset/i, /duschpanel/i, /badkarsblandare/i, /badstege/i, /båttillbehör/i, /kajakvagn/i,
    /lådsken/i, /bordsben/i, /brevlåd/i, /bildelar/i, /biltillbehör/i, /växelriktare/i, /starthjälp/i,
    /avdragare/i, /bucklorsats/i, /butiksinredning/i, /farthinder/i, /kabelskydd/i, /väggpanel/i, /takplatt/i,
    /taktält/i, /campingkök/i, /pallbock/i, /mc-lyft/i, /skjutdörr/i, /kodlås/i, /(?<![a-zåäö])elskåp/i, /dragfjäder/i,
    /värmekamera/i, /(?<!kött)bandsåg/i, /köttbandsåg/i, /kärnborrmaskin/i, /färgspruta/i, /flaklåda/i, /dieseltank/i,
    /garageinredning/i, /arbetsbänk/i, /slushmaskin/i, /mjukglass/i, /vinylgolv/i, /kakelskärare/i, /momentnyckel/i,
    /hylsnyckel/i, /drejskiva/i, /värmepress/i, /vinylskärare/i, /serverrack/i, /rattställ/i, /takhögtalare/i,
    /högtryckstvätt/i, /terrasstvätt/i, /husvagnstillbehör/i, /husbilstillbehör/i, /jakttält/i, /isfisketält/i,
    /kassaskåp/i, /nyckelskåp/i, /kompressor/i, /monitorarm/i, /whiteboard/i, /etikettskrivare/i, /köttkvarn/i,
    /korvspruta/i, /säckkärra/i, /lyftbord/i, /telfer/i, /kryddhylla/i, /brödlåda/i, /skafferiskåp/i, /dörrmatta/i,
    /tatamimatta/i, /poolpump/i, /sandfilter/i, /poolstege/i, /djupbrunnspump/i, /dränkbar pump/i, /schampostol/i,
    /frisörstol/i, /stängsel/i, /hönsnät/i, /insynsskydd/i, /teleskopstege/i, /vindstrappa/i, /trappstege/i,
    /storköksutrustning/i, /(?<!varmlufts)fritös/i, /mig-svets/i, /tig-svets/i, /plasmaskärare/i, /svetsbord/i,
    /takräcke/i, /takbox/i, /takkorg/i, /skidhållare/i, /rabattkant/i, /markduk/i, /grusgaller/i, /konstgräs/i,
    /jordfräs/i, /motorsåg/i, /stångsåg/i, /gräsmatteluftare/i, /ledstång/i, /trappräcke/i, /mikroskop/i, /ph-mätare/i,
    /kanalfläkt/i, /takfläkt/i, /verkstadspress/i, /planhyvel/i, /blästerskåp/i, /fettspruta/i, /oljesug/i,
    /lastramp/i, /motorstativ/i, /hålsåg/i, /aluminiumprofil/i, /elvinsch/i, /handvinsch/i, /diskho/i,
    /avloppsrensare/i, /vattenutkastare/i, /spännband/i, /dragkrokslås/i, /släpvagnstillbehör/i,
    // Runda S20 (2026-12-30): typsidorna i lib/typsidor.ts.
    /barstol/i, /matstolar/i, /bäddsoffa/i, /hörnsoffa/i, /sittbänk/i, /förvaringsbänk/i, /sänkbart skrivbord/i,
    /skohylla/i, /skoställ/i, /hurts/i, /arkivskåp/i, /sadelstol/i, /anslagstavla/i, /taklampa/i, /bordslampa/i,
    /förvaringslåda/i, /smyckesskåp/i, /smyckeskrin/i, /shoppingvagn/i, /torkställning/i, /gardinstång/i,
    /pizzaugn/i, /vattenfilter/i, /balkongmöbler/i, /utesoffa/i, /trädgårdsbänk/i, /dynbox/i, /kolgrill/i,
    /ogräsduk/i, /blomlåda/i, /balkonglåda/i, /slangvinda/i, /kompost/i, /bastuaggregat/i, /fågelmatare/i,
    /elstängsel/i, /växtlampa/i, /handfat(?!s)/i, /duschvägg/i, /duschdörr/i, /akustikpanel/i, /barngrind/i,
    /trappgrind/i, /barnbord/i, /barnskrivbord/i, /leksaksförvaring/i, /barnbokhyll/i, /balanscykel/i,
    /trehjuling/i, /lekstuga/i, /lektält/i, /fågelbur/i, /hundlucka/i, /kattlucka/i, /viktväst/i, /kraftstation/i,
    /roddmaskin/i, /pilates/i, /gymgolv/i, /biljardbord/i, /pingisbord/i, /cykelvagn(?! för hund)/i, /cykelkärra/i, /(?<!tor)cykelställ/i,
    /kylbox/i, /bilkylskåp/i, /campingstol/i, /campingbord/i, /digitalpiano/i, /kajak(?!vagn)/i, /krysslaser/i,
    /vattenpass/i, /skruvstäd/i, /plattformsvagn/i, /lyftblock/i, /palltruck/i, /inspektionskamera/i, /endoskop/i,
    /lastsäkring/i, /bensindunk/i, /laddkabel/i, /subwoofer/i, /bilförstärkare/i, /lagerhylla/i, /garagehylla/i,
    /sällskapsspel/i, /träningsredskap/i, /lyftutrustning/i, /mountainbike/i, /barnsäng/i, /skötbord/i, /snöskyffel/i,
  ];
  for (const re of ord) {
    const traffar = Object.entries(CATEGORY_SEO).filter(([, s]) => re.test(s.title)).map(([slug]) => slug);
    assert.equal(traffar.length, 1, `${re} finns i ${traffar.length} titlar: ${traffar.join(", ")}`);
  }
});

test("okänd slug faller tillbaka på mallen (ingen krasch)", () => {
  assert.equal(categorySeo("finns-inte"), undefined);
  assert.equal(categorySeo(""), undefined);
});

// Sidorna fick tidigare bara redaktionell text på 9 av 36 kategorier; resten var
// ren produktgrid utan brödtext. Håll de två filerna i takt.
test("varje kategori med SEO-titel har också redaktionell text", () => {
  for (const slug of Object.keys(CATEGORY_SEO)) {
    assert.ok(CATEGORY_CONTENT[slug], `${slug}: saknar redaktionellt innehåll`);
  }
});

// Sidan renderar intro och FAQ som ren text (<p>{para}</p>, <dd>{f.a}</dd>), och
// titel och beskrivning hamnar i <title> och metataggen. Markdown eller HTML syns
// alltså ordagrant för kunden: /kategori/belysning visade "**Sockeln**" med
// asteriskerna från #400 (2026-08-12) tills det mättes 2026-09-24.
const MARKUP = /\*+|`+|_+|<[^>]*>|\[[^\]]*\]\([^)]*\)|&[A-Za-z0-9#]+;|^#{1,6}\s/m;

test("kategoritexterna bär ingen markup (sidan visar ren text)", () => {
  const texter: [string, string][] = [];
  for (const [slug, s] of Object.entries(CATEGORY_SEO)) {
    texter.push([slug, s.title], [slug, s.description]);
  }
  for (const [slug, c] of Object.entries(CATEGORY_CONTENT)) {
    for (const t of [...c.intro, ...c.faq.flatMap((f) => [f.q, f.a])]) texter.push([slug, t]);
  }
  for (const [slug, t] of texter) {
    const m = t.match(MARKUP);
    assert.equal(m, null, `${slug}: ${JSON.stringify(m?.[0])} syns ordagrant i "${t.slice(0, 60)}…"`);
  }
});

test("redaktionellt innehåll håller måttet: text + minst två frågor", () => {
  for (const [slug, c] of Object.entries(CATEGORY_CONTENT)) {
    const words = c.intro.join(" ").split(/\s+/).filter(Boolean).length;
    assert.ok(words >= 90, `${slug}: bara ${words} ord intro (minst 90)`);
    assert.ok(c.faq.length >= 2, `${slug}: bara ${c.faq.length} FAQ (minst 2)`);
    for (const f of c.faq) {
      assert.ok(f.q.trim().length > 0 && f.a.trim().length > 0, `${slug}: tom FAQ-post`);
    }
  }
});

// 52 av 189 kategorisidor saknade text under varorna, och 15 av dem visade
// mallraden "Noga utvalda fynd inom …" under rubriken (mätt på sajten 2026-12-25:
// "Har alla våra kategorisidor beskrivningar om inte borde det fixas"). Kategorin
// skapas i Wix, så den kan bara fångas här när den läggs in i menyn: varje sida i
// menyns grupper eller med en vald menybild ska ha titel, beskrivning, text och
// frågor. En ny kategori får sin text i samma ändring som sin plats i menyn.
test("varje kategori i menyn har titel, beskrivning, text och frågor", () => {
  const iMenyn = new Set([
    ...Object.keys(MENY_GRUPPER),
    ...Object.values(MENY_GRUPPER).flatMap((g) => g.flatMap((x) => x.slugs)),
    ...Object.keys(MENY_BILD_VAL),
    // Den enda sidan som varken har en grupp (Företag & Proffs har inga) eller en vald bild.
    "salong-spa",
  ]);
  const utan = [...iMenyn].filter((slug) => !CATEGORY_SEO[slug] || !CATEGORY_CONTENT[slug]).sort();
  assert.deepEqual(utan, [], `${utan.length} kategorier saknar text`);
  assert.ok(iMenyn.size >= 189, `bara ${iMenyn.size} kategorier kontrollerade`);
});

test("beskrivningen är en hel mening, för sidan visar den under rubriken", () => {
  for (const [slug, { description }] of Object.entries(CATEGORY_SEO)) {
    assert.match(description, /^[A-ZÅÄÖ0-9].*\.$/, `${slug}: ska börja med versal och sluta med punkt`);
    assert.doesNotMatch(description, /Noga utvalda fynd/, `${slug}: mallraden`);
  }
});

test("kategoriBeskrivning: kategorins egen, ingenting för en okänd", () => {
  assert.equal(kategoriBeskrivning("mobler"), CATEGORY_SEO["mobler"].description);
  assert.equal(kategoriBeskrivning("finns-inte"), undefined);
});
