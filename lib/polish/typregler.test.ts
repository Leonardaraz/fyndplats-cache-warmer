// Sortssidornas regler (lib/polish/typregler.ts). Ett riktigt varunamn per sida,
// plus fallen där ett ord i namnet INTE gör varan till den sorten.

import { describe, expect, it } from "vitest";
import { TYPREGLER, typfras, typtraffar } from "./typregler";

/** Sida → ett varunamn ur butiken 2026-12-30. */
const EXEMPEL: Record<string, string> = {
  "Barstolar": "Barstolar 2-pack i gul konstrotting",
  "Matstolar & köksstolar": "Matstolar 2-pack med medaljongrygg – kalkat gummiträ, sitshöjd 50,5 cm",
  "Bäddsoffor": "Bäddsoffa 102 cm i teddylook – bädd 183 × 98 cm och rygg i fem lägen",
  "Hörnsoffor": "Hörnsoffa gräddvit 241 cm i manchester – vändbar schäslong, bär 450 kg",
  "Sittbänkar & förvaringsbänkar": "Halvoval förvaringsbänk 120 cm",
  "Höj- & sänkbara skrivbord": "Elektriskt skrivbord 140 × 70 cm i ek och vitt, 72–116 cm",
  "Skohyllor & skoställ": "Skoställ i bambu, fyra plan",
  "Bordsben": "Hairpin bordsben i svart stål, set om fyra",
  "Hurtsar & arkivskåp": "Arkivlåda på hjul med teleskophandtag, nyckellås och kodlås, svart",
  "Arbetsstolar & sadelstolar": "Ritstol med svankstöd – 53 cm bred sits och uppfällbara armstöd",
  "Taklampor": "Dimbar LED-pendellampa i svart metall med fjärrkontroll, 24 W",
  "Bordslampor": "Bordslampor 2-pack, bärnstensglas och linneskärm, 56 cm",
  "Takfläktar": "Takfläkt med LED-lampa och fjärrkontroll – 46 cm, vit, sex hastigheter",
  "Förvaringslådor": "Hopfällbara förvaringskorgar i plast, 3-pack, 45 liter per korg",
  "Smyckeskrin & smyckesskåp": "Klocklåda för 24 klockor – 2 plan med glaslock, rustik brun",
  "Medicinskåp": "Medicinskåp rostfritt 30 × 60 cm – låsbart, 4 fack, trycköppning",
  "Shoppingvagnar": "Shoppingvagn hopfällbar 46 L – 3-i-1 med ryggsäcksläge, max 25 kg",
  "Torkställningar": "Torkvagn vit med fyra nivåer – 60 kg och sex hjul",
  "Gardinstänger & gardinskenor": "Takgardinskena i aluminium, 6 skenor, totalt 5,4 m, vit",
  "Pizzaugnar": "Elektrisk pizzaugn 1200 W med kordieritsten för 30 cm pizza",
  "Köksskåp & skafferiskåp": "Högt skafferiskåp i vitt med fyra dörrar, låda och tre hyllplan, 183 cm",
  "Vattenfilter": "Vattendestillator med glaskanna, 4 liter, 750 W och rostfritt stål",
  "Slushmaskiner": "Slushmaskin kommersiell 2 × 12 liter, -15 till 10 °C, 81 cm hög, 45 kg",
  "Balkongmöbler": "Balkonggrupp i grå polyrotting med två stolar och ett bord med glasskiva",
  "Utesoffor & loungegrupper": "Loungeset i rotting 4 delar – L-form 191 cm med gråblå dynor",
  "Trädgårdsbänkar": "Trädgårdsbänk i furu 122 cm med stålram – 10,9 kg, 220 kg last",
  "Dynboxar & förvaringsboxar": "Förvaringsbänk för uteplatsen i granträ, två sittplatser, bär 319,8 kg",
  "Kolgrillar": "Vridbar lägereldsgrill i stål på markspett, två modeller",
  "Markduk & ogräsduk": "Ogräsduk av vävd polypropen på rulle, 5 OZ, för trädgård och uppfart",
  "Rabattkanter": "Kantlist i väderbeständigt stål, 10-pack, 1016 mm, rostfärg",
  "Blomlådor & balkonglådor": "Urnkrukor 2-pack i vit plast, 25 x 42 cm med dräneringshål",
  "Slangvindor": "Väggmonterad slangvinda 10 m för trädgård – automatisk upprullning",
  "Komposter": "Rullkompost med två kammare, 130 liter – vridbar trumma på stålställning",
  "Poolpumpar & poolfilter": "Filterbollar för sandfilter i polyester, 1,8 kg med tvättpåse",
  "Bastu & bastuaggregat": "Bastuaggregat 9 kW, 380 till 415 V, väggmonterat, rostfritt stål",
  "Fågelmatare & fladdermusholkar": "Fladdermusholkar i granträ – set med tre för trädgård och fruktträdgård",
  "Hönsnät & stängsel": "Elstängselnät, 1,21 × 51,2 m, med glasfiberstolpar och dubbla stålspikar",
  "Solcellslampor": "Solcellslampa med dimbar LED – tre lyktor på rostfri mast, 182,5 cm",
  "Växtlampor & inomhusodling": "Odlingstält för inomhusodling med reflekterande insida, 4 storlekar",
  "Ledstänger & trappräcken": "Ledstång i rörstil av svart stål för trappa och vägg, med väggfästen",
  "Handfat & tvättställ": "Rektangulärt handfat i keramik för bänkskiva, 406 × 305 × 133 mm",
  "Blandare & kranar": "Fyrkantig termostatblandare för dusch, spärr vid 38 grader",
  "Duschset & takduschar": "Duschpanel med 6 duschlägen och LED-display, rostfritt stål 304",
  "Duschväggar & duschdörrar": "Ramlös skjutdörr till badkar i 8 mm härdat glas, svart, 1422 till 1524 mm",
  "Skjutdörrar & skjutdörrsbeslag": "Skjutdörrsbeslag trädörr 183 cm – skensats med hjulvagnar, 100 kg",
  "Kodlås & dörrlås": "Mekaniskt kodlås med 14 knappar för dörrar och grindar, zinklegering",
  "Barngrindar": "Infällbar barngrind i nät, 87 cm hög, upp till 215 cm",
  "Barnbord & barnskrivbord": "Montessoribord med stol i vitt, med griffeltavla och tre höjdlägen",
  "Barnfåtöljer & barnsoffor": "Barnsoffa i jordgubbsdesign – rosa, med två kuddar, 90 cm",
  "Leksaksförvaring & barnbokhyllor": "Leksakshylla med 6 tyglådor och boklist – 63 cm, 3–6 år",
  "Balanscyklar & trehjulingar": "Barntrehjuling som blir barnvagn – vändbar sits, skjutstång och sufflett",
  "Klätterställningar": "Klätterset 5-i-1 i trä med rutschkana – för barn 18–48 månader, bär 50 kg",
  "Lekstugor & lektält": "Lekstuga i trä med brevlåda, griffeltavla och bänk – 122 × 108 × 135,5 cm",
  "Hoppborgar": "Hoppborg med basketkorg, rutschkana och 50 lekbollar för barn 3–8 år",
  "Fågelburar": "Fågelbur med lekplats på hjul 210 cm",
  "Kattluckor & hundluckor": "Hundlucka för skjutdörr i glas, höjd 1927 till 2040 mm, brun",
  "Viktvästar": "Justerbar viktväst med 16 järnblock, 0,63 till 16 kg, av nylon",
  "Hemmagym & kraftstationer": "Gymstation 207 cm med vridbara armar – 45 kg viktblock, 0–90°",
  "Roddmaskiner": "Hydraulisk roddmaskin med LCD-display – 130 × 47,5 × 67 cm, tål 100 kg",
  "Pilates & yoga": "Pilatesbox med mjuk PU-klädsel och handtag, 625 × 435 × 240 mm",
  "Träningsmattor & gymgolv": "Brottningsmatta i XPE-skum och PVC, 3 × 1,5 m eller 10 × 10 fot, svart",
  "Darttavlor": "Darttavla i självläkande sisalfiber med roterbar nummerring, 450 mm",
  "Biljardbord & spelbord": "Hopfällbart biljardbord med röd duk, bollar, köer, kritor och borste",
  "Cykelvagnar & cykelkärror": "Cykelkärra 2-i-1 för varor – blir dragvagn, 55 liter",
  "Cykelställ": "Cykelställ WEST BIKING – höjdjusterbart för en cykel i järn, svart/vitt",
  "Kylboxar & bilkylskåp": "Kylvagn röd retro på hjul, 80 liter",
  "Campingstolar & campingbord": "Campingbord med förvaringsskåp 120 cm – hopfällbart, tre höjder",
  "Basketkorgar": "Basketkorg i stål med dubbla fjädrar och nät, 45 cm, för väggmontering",
  "Musikinstrument": "Akustisk gitarr 41 tum med cutaway, nybörjarpaket med gigbag",
  "Hylsnyckelsatser & verktygssatser": "Verktygssats 450 delar med hylsor, nycklar och bits i låda",
  "Momentnycklar": "Momentnyckel 3/8 tum 5-60 Nm med hylssats",
  "Vattenpass & lasrar": "Laserstativ med teleskopstång 1040 till 3400 mm i aluminium",
  "Skruvstäd & städ": "Bänkskruvstäd i gjutjärn, käkbredd 12,5 cm, klämkraft upp till 24 kN",
  "Säckkärror & transportvagnar": "Hopfällbar trappvagn i rosa med lock och teleskophandtag, 65 liter",
  "Telfrar & lyftblock": "Elektrisk lyftvinsch 250 kg med vajer och kontrolldosa",
  "Lyftbord & pallyftare": "Hydrauliskt lyftbord med dubbel sax och 4 hjul, lastvikt 227 kg",
  "Inspektionskameror & endoskop": "Ledad endoskopkamera med 5-tums skärm, 8 LED-lampor och 1,5 m kabel",
  "Spännband & lastsäkring": "Spärrband 4-pack med S-krokar, 740 kg lastkapacitet per band",
  "Bensindunkar & bränsletankar": "Bensindunk 10 liter med hällpip och låsbart fäste, röd platt modell",
  "Elbilsladdare & laddkablar": "Bärbar elbilsladdare typ 2, 16 A med 8,6 m kabel",
  "Bilstereo & subwoofers": "Aktiv subwoofer 8 tum för under sätet, 400 W RMS med fjärrkontroll",
  "MC-lyftar & mc-tillbehör": "Motorcykelstöd med saxlyft, spärrnyckel och vev, lastvikt 500 kg",
  "Lagerhyllor & garagehyllor": "Garagehyllor för vägg 4-pack, två plan på 610 x 1828 mm, svarta",
  "Arbetsbänkar": "Arbetsbänk med justerbar höjd, ekskiva, hjul och eluttag, 122 x 51 cm",
  "Kajak & SUP": "Kajakställ på hjul för 3 kajaker, kolstål, 90 kg, 925 × 1185 × 1280 mm",
  "Akustikpaneler & väggpaneler": "3D-väggpaneler i stenimitation, 4 st, 1200 × 600 mm",
  "Whiteboards & anslagstavlor": "Griffeltavla med A-ram i trä, rustikbrun, 508 × 1016 mm",
  "Kabelskydd": "Kabelskyddsramp med två kanaler, 7 938 kg per axel, svart PP, 1-pack",
};

const sidor = (namn: string) => typtraffar(namn).map((t) => t.regel.kategori);

describe("typregler", () => {
  it("varje sida har ett riktigt varunamn som hamnar där, och bara där", () => {
    expect(Object.keys(EXEMPEL).sort()).toEqual(TYPREGLER.map((r) => r.kategori).sort());
    for (const [sida, namn] of Object.entries(EXEMPEL)) expect(sidor(namn), namn).toEqual([sida]);
  });

  it("varje sida har en regel, och samlingen är en annan sida", () => {
    expect(new Set(TYPREGLER.map((r) => r.kategori)).size).toBe(TYPREGLER.length);
    for (const r of TYPREGLER) expect(r.samling, r.kategori).not.toBe(r.kategori);
  });

  it("det som följer med eller står längre bak gör inte varan till sorten", () => {
    for (const namn of [
      "Bardisk med två barstolar",
      "Matgrupp med barstolar i ek",
      "Skrivbord med hurts på hjul",
      "Fåtölj med fotpall och taklampa",
      "Rumsavdelare med gardinskena",
    ]) {
      expect(sidor(namn), namn).toEqual([]);
    }
  });

  it("huvudfrasen slutar vid prepositionen, tankstrecket eller kommat", () => {
    expect(typfras("Barstol i sammet med ryggstöd – 2-pack")).toBe("barstol");
    expect(typfras("Höj- och sänkbart skrivbord, 140 x 70 cm")).toBe("höj-");
    expect(typfras("Tält Åre för fyra")).toBe("tält åre");
  });

  // "Höj- och sänkbart" slutar redan vid "och", så den sorten läses ur hela namnet.
  it("höj- och sänkbara skrivbord hittas fast huvudfrasen är kort", () => {
    expect(sidor("Höj- och sänkbart skrivbord, 140 x 70 cm")).toEqual(["Höj- & sänkbara skrivbord"]);
  });
});
