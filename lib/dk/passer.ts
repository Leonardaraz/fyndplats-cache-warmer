// "Passer godt til" i kurven: varer, der supplerer det, kunden har valgt. Ren modul.
//
// Reglen går på kategorier: til venstre det, der ligger i kurven, til højre det, der passer
// til, det bedste først. En kategori uden regel giver ingen forslag, hellere det end et
// tilfældigt.

import type { Katalog, Kort } from "./katalog.ts";

const REGLER = `
skriveborde: kontorstole skuffekassetter-og-kontorskabe kontortilbehoer bordlamper
haeve-saenkeborde: kontorstole kontortilbehoer skuffekassetter-og-kontorskabe
kontorstole kontorstole-med-massage knaestole gamerstole: kontortilbehoer skuffekassetter-og-kontorskabe skriveborde
skuffekassetter-og-kontorskabe: kontortilbehoer kontorstole
spiseborde: spisebordsstole skaenke-og-sideboards loftlamper
spisebordsstole: spiseborde skaenke-og-sideboards
spisebordssaet: skaenke-og-sideboards taepper koekkenvogne-og-rulleborde
klapborde: spisebordsstole
barborde: barstole vinreoler
barstole: barborde vinreoler
sofaer: sofaborde sideborde gulvlamper taepper
sovesofaer sovestole-og-gaestesenge: sideborde gulvlamper taepper
laenestole: puffer-og-skamler sideborde gulvlamper
massagestole: sideborde gulvlamper
sofaborde: taepper sideborde puffer-og-skamler
tv-borde: sofaborde reoler-og-smalle-skabe gulvlamper
sengerammer: sengeborde kommoder baenke-med-opbevaring
sengeborde: bordlamper kommoder spejle
kommoder: spejle sengeborde smykkeskabe-og-smykkeskrin
garderobeskabe: toejstativer kommoder spejle
toejstativer: skoskabe spejle
sminkeborde: smykkeskabe-og-smykkeskrin spejle
skoskabe: skobaenke-og-entremoebler spejle toejstativer
skobaenke-og-entremoebler: skoskabe spejle
konsolborde: spejle bordlamper vaegpynt
skaenke-og-sideboards: spejle bordlamper vaegpynt
reoler-og-smalle-skabe: kunstige-planter bordlamper
sideborde: bordlamper kunstige-planter
rumdelere: kunstige-planter gulvlamper
badevaerelsesskabe: badevaerelsesspejle vasketoejskurve haandklaedestativer
underskabe-til-haandvask: haandvaske badevaerelsesspejle spejlskabe
haandvaske: underskabe-til-haandvask badevaerelsesspejle
badevaerelsesspejle: badevaerelsesskabe haandklaedestativer
spejlskabe medicinskabe: badevaerelsesskabe haandklaedestativer vasketoejskurve
brusere-og-brusepaneler: brusedoere-og-brusenicher haandklaedestativer
brusedoere-og-brusenicher: brusere-og-brusepaneler haandklaedestativer
vasketoejskurve: rengoering-og-toejvask badevaerelsesskabe
haandklaedestativer: badevaerelsesskabe vasketoejskurve
koekkenoeer: barstole koekkenvogne-og-rulleborde
koekkenskabe: koekkenvogne-og-rulleborde madopbevaring
koekkenvogne-og-rulleborde: madopbevaring gryder-og-koekkenredskaber vinreoler
skraldespande skraldespande-med-sensor: rengoering-og-toejvask koekkenvogne-og-rulleborde
frugtpresser-og-vinpresser: oelbrygning-og-fadoel vinreoler drikkedispensere
oelbrygning-og-fadoel: drikkedispensere vinreoler
vinkoeleskabe: vinreoler
pizzaovne: udekoekken-og-grilltilbehoer gryder-og-koekkenredskaber
broedristere-og-elkedler: kaffemaskiner
kaffemaskiner: broedristere-og-elkedler
drikkedispensere: fest-og-bryllup
koedhakkere-og-poelsestoppere: vakuumpakkere gryder-og-koekkenredskaber
storkoekken: gryder-og-koekkenredskaber koekkenvogne-og-rulleborde
varmemontrer-og-madvarmere: storkoekken drikkedispensere
drivhuse: hoejbede-og-drivbaenke vanding-og-haveslanger plantekasser-og-espalier ukrudtsdug-og-bedkanter
hoejbede-og-drivbaenke: vanding-og-haveslanger ukrudtsdug-og-bedkanter plantekasser-og-espalier
plantekasser-og-espalier: hoejbede-og-drivbaenke vanding-og-haveslanger ukrudtsdug-og-bedkanter
kompostbeholdere: hoejbede-og-drivbaenke haveredskaber-og-traekvogne
loungesaet-og-havemoebelsaet: overtraek-til-havemoebler parasoller-og-markiser udelamper
cafesaet-og-altanmoebler: parasoller-og-markiser overtraek-til-havemoebler kunstig-haek-og-altanafskaermning
haveborde: havestole overtraek-til-havemoebler parasoller-og-markiser
havestole: haveborde hynder-til-havemoebler overtraek-til-havemoebler
havebaenke: hynder-til-havemoebler haveborde overtraek-til-havemoebler
solsenge-og-liggestole: parasoller-og-markiser hynder-til-havemoebler overtraek-til-havemoebler
gyngesofaer haengesofaer-og-haengestole: overtraek-til-havemoebler udelamper parasoller-og-markiser
pavilloner: udelamper haveborde havestole
parasoller-og-markiser: havestole haveborde
hynder-til-havemoebler: overtraek-til-havemoebler
baalfade: braende-og-skovvaerktoej havebaenke havestole
kulgrill: udekoekken-og-grilltilbehoer overtraek-til-havemoebler haveborde
udekoekken-og-grilltilbehoer: kulgrill
terrassevarmere: havestole udelamper
pool-og-spa: poolpumper solsenge-og-liggestole
poolpumper poolvarmepumper: pool-og-spa
redskabsskure-og-hyndebokse: redskabsholdere haveredskaber-og-traekvogne
garagetelte-og-carporte: garagereoler garageport-og-parkering
kunstig-haek-og-altanafskaermning: udelamper cafesaet-og-altanmoebler
havebroer-og-hegn: ukrudtsdug-og-bedkanter haveredskaber-og-traekvogne
havemaskiner: haveredskaber-og-traekvogne
havepynt: udelamper
braende-og-skovvaerktoej: braendestativer-og-gnistskaerme
motorsave: braende-og-skovvaerktoej arbejdstoej-og-sko
braendestativer-og-gnistskaerme: braende-og-skovvaerktoej
juletraeer: julepynt oppustelig-julepynt
julepynt: oppustelig-julepynt juletraeer
oppustelig-julepynt: julepynt
kunstige-planter: plantestativer
plantestativer: kunstige-planter vanding-og-haveslanger
fest-og-bryllup: drikkedispensere popcornmaskiner-og-candyfloss
popcornmaskiner-og-candyfloss: fest-og-bryllup drikkedispensere
rengoering-og-toejvask: vasketoejskurve
hundebure-og-hvalpegaarde: hundesenge hundetoiletter-skaale-og-transport hundegitre
hundehuse hundeklapvogne: hundesenge hundetoiletter-skaale-og-transport
hundesenge: hundetoiletter-skaale-og-transport hundetrapper-og-hunderamper
hundegitre: hundesenge hundetoiletter-skaale-og-transport
hundetrapper-og-hunderamper: hundesenge hundetoiletter-skaale-og-transport
hundebade: trimmeborde-til-hunde hundetoiletter-skaale-og-transport
trimmeborde-til-hunde: hundebade hundetoiletter-skaale-og-transport
cykeltrailere-til-hunde: hundesenge hundetoiletter-skaale-og-transport
hundetraening-og-agility: hundetoiletter-skaale-og-transport hundesenge
kradsetraeer: kattebakker kattehuse-og-kattesenge
kattebakker: kradsetraeer kattehuse-og-kattesenge
kattehuse-og-kattesenge: kradsetraeer kattebakker
traeningsbaenke-og-traeningsudstyr: haandvaegte crosstraening pilates-og-dans
haandvaegte: crosstraening pilates-og-dans traeningsbaenke-og-traeningsudstyr
crosstraening boksesaekke-og-boksebolde: haandvaegte pilates-og-dans
pilates-og-dans: haandvaegte crosstraening
motionscykler-og-pedaltraenere romaskiner stepmaskiner vibrationsplader: haandvaegte pilates-og-dans
telte tagtelte: campingudstyr koelebokse
campingudstyr: koelebokse telte
koelebokse kompressorkoelebokse: campingudstyr
kajak-og-paddleboard: baadudstyr koelebokse
jagt-og-fiskeri: campingudstyr koelebokse
fodboldmaal basketkurve: boldspil-og-net
cykel-og-garage: garagereoler
varmepresser: folieskaerere haandvaerk-og-tryk
folieskaerere: varmepresser haandvaerk-og-tryk
digitalklaverer: hobby-og-musik
vaerktoejsvogne: topnoegler-og-momentnoegler haandvaerktoej vaegsystemer-til-vaerktoej
vaegsystemer-til-vaerktoej: haandvaerktoej topnoegler-og-momentnoegler
savbukke-og-arbejdsborde: skruestikke-ambolte-og-tvinger haandvaerktoej vaegsystemer-til-vaerktoej
skruestikke-ambolte-og-tvinger: haandvaerktoej savbukke-og-arbejdsborde
topnoegler-og-momentnoegler: haandvaerktoej vaerktoejsvogne
svejseudstyr: arbejdstoej-og-sko skruestikke-ambolte-og-tvinger
svejsemaskiner punktsvejsere: svejseudstyr skruestikke-ambolte-og-tvinger
elvaerktoej ledningsfrit-vaerktoej kerneboremaskiner magnetboremaskiner nedbrydningshamre: bor-klinger-og-fraesere
soejleboremaskiner drejebaenke: bor-klinger-og-fraesere skruestikke-ambolte-og-tvinger maalevaerktoej
bordsave-og-koldsave overfraesere baandsave: bor-klinger-og-fraesere savbukke-og-arbejdsborde traebearbejdning
traebearbejdning: bor-klinger-og-fraesere skruestikke-ambolte-og-tvinger
presse-og-metalbearbejdning: maalevaerktoej skruestikke-ambolte-og-tvinger
fliseskaerere: gulve-og-gulvvaerktoej maalevaerktoej bor-klinger-og-fraesere
gulve-og-gulvvaerktoej vaeg-og-loftpaneler: maalevaerktoej haandvaerktoej
malersproejter: maling-og-sproejteudstyr stiger-og-arbejdsplatforme
maling-og-sproejteudstyr: stiger-og-arbejdsplatforme malersproejter
malekabiner: malersproejter maling-og-sproejteudstyr
stiger-og-arbejdsplatforme: haandvaerktoej maling-og-sproejteudstyr
havepumper dykpumper: vanding-og-haveslanger
kloakkameraer: afloebsrensere
afloebsrensere: kloakkameraer
tang-og-kabelvaerktoej: maalevaerktoej kabelbeskyttelse-og-eltavler
gelaendere-og-haandlister doere-og-doerbeslag: byggebeslag haandvaerktoej
solpaneler: solceller-og-ladning invertere
donkrafte: bilvaerktoej topnoegler-og-momentnoegler daekvaerktoej
billifte-og-bilramper: donkrafte bilrullere bilvaerktoej
bilvaerktoej olie-og-vaerkstedsudstyr: topnoegler-og-momentnoegler donkrafte
daekvaerktoej: donkrafte topnoegler-og-momentnoegler kompressorer-12-volt
tagbagagebaerere-og-tagbokse: surring-og-kaeder biltasker-og-braendstofdunke
anhaengertraek-og-trailer ladkasser-og-pickuptilbehoer: surring-og-kaeder ramper
ramper taljer-spil-og-kraner el-hejs-og-el-taljer saekkevogne-og-platformsvogne loeftevogne-og-pallegafler: surring-og-kaeder
elspil bjaergning-og-koereplader: surring-og-kaeder biltilbehoer
motorcykeludstyr: surring-og-kaeder bilvaerktoej
garagereoler: vaegsystemer-til-vaerktoej savbukke-og-arbejdsborde haandvaerktoej
autocamper-og-campingvogn: campingudstyr koelebokse
bilforstaerkere: subwoofere-til-bil
subwoofere-til-bil: bilforstaerkere
poseforseglere-og-pakkemaskiner: vaegte labelprintere
netvaerksskabe-og-racks: tang-og-kabelvaerktoej kabelbeskyttelse-og-eltavler
`;

export const PASSER: ReadonlyMap<string, readonly string[]> = new Map(
  REGLER.trim()
    .split("\n")
    .flatMap((linje) => {
      const [fra, til] = linje.split(": ").map((x) => x.split(" "));
      return fra.map((f) => [f, til] as const);
    }),
);

/** Det dyreste forslag til en billig vare, i kroner. */
const MINDST_LOFT = 300;
/** Mest købt først: antallet af omdømmer, når snittet er godt. */
const koebt = (k: Kort): number => (k.omt && k.omt.snit >= 4 ? k.omt.antal : 0);

/** Op til `antal` varer på lager, hver fra sin kategori. Varerne i kurven skiftes til at få en plads. */
export function passerTil(ids: string[], k: Pick<Katalog, "kort" | "listor">, antal = 3): Kort[] {
  const iKurv = ids.flatMap((id) => k.kort.get(id) ?? []);
  const brugt = new Set(iKurv.map((x) => x.kategori));
  const rader = iKurv.map((x) => ({ loft: Math.max(x.pris, MINDST_LOFT), til: [...(PASSER.get(x.kategori) ?? [])] }));
  const ud: Kort[] = [];
  while (ud.length < antal && rader.some((r) => r.til.length)) {
    for (const r of rader) {
      const kategori = r.til.shift();
      if (!kategori || brugt.has(kategori) || ud.length === antal) continue;
      const bedst = (k.listor.get(kategori) ?? []).filter((x) => x.iLager && x.pris <= r.loft).reduce<Kort | null>((a, b) => (a && koebt(a) >= koebt(b) ? a : b), null);
      if (!bedst) continue;
      brugt.add(kategori);
      ud.push(bedst);
    }
  }
  return ud;
}
