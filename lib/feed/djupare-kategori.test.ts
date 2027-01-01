// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// Djupare google_product_category per vara (lib/feed/djupare-kategori.ts).
// Titlarna är riktiga varunamn ur Pinterest-flödet 2026-11-15, och de
// förväntade id:na är lästa ur Googles taxonomifil samma dag.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DJUPARE_KATEGORIER, djupareKategori } from "./djupare-kategori.ts";

describe("djupareKategori: varans namn väljer en djupare nod", () => {
  const fall: [string, string, number | undefined][] = [
    // Fåtöljer: rätt sorts stol, annars fåtölj.
    ["fatoljer", "Gungstol i chenille med medar i bok – 53 cm bred sits, bär 120 kg - Brun", 2002],
    ["fatoljer", "Gungstol med fotpall i fleece – öronlappsrygg, nackkudde och medar i bok - Beige", 2002],
    ["fatoljer", "Massagestol mörkgrå med USB – tvåpunktsmassage och fotstöd", 2919],
    ["fatoljer", "Golvfåtölj som fälls ut till 203 cm lång bädd – rygg i sex lägen, bär 120 kg - Grå", 500051],
    // Massagepunkterna står efter tankstrecket: det är en uppresningsfåtölj.
    ["fatoljer", "Uppresningsfåtölj i grå frotté – elektrisk lyft 60° och åtta massagepunkter", 6499],
    ["kontorsstolar", "Kontorsstol i mesh – justerbart nackstöd, svankstöd och gungfunktion, beige", 2045],
    // Matbord & stolar: barstol före stol, stol före bord.
    ["matbord-stolar", "Barstol på hjul med ryggstöd – beige konstläder, sitthöjd 72–95 cm", 1463],
    ["matbord-stolar", "Klaffbord på hjul med två hyllor – 133,4 × 80 cm, plats för fyra personer - Svart", 4355],
    ["matbord-stolar", "Runt matbord Ø80 cm med ekfärgad skiva och svarta korsade stålben – 75 cm högt", 4355],
    // Utemöbler: en grupp är en grupp, även när stolar och bord nämns.
    ["utemobler", "Bistroset i PE-rotting med två stolar och glasbord – stol 55 × 58 × 76 cm - Grå och ljusgrå", 6367],
    ["utemobler", "Balkongset 3 delar – två repstolar och bord Ø 50 cm", 6367],
    ["utemobler", "Soffbord för balkong och uteplats i svart stål med spjälad skiva", 2684],
    ["utemobler", "Bistrobord Ø60 cm med mosaikskiva i keramik och metallstativ – 71 cm högt", 2684],
    ["utemobler", "Tvåsitssoffa i konstrattan med nedfällbara armstöd – 129 cm - Grå", 4513],
    // Paviljong med myggnät är en paviljong; reservtaket är ett tillbehör.
    ["solskydd-paviljonger", "Paviljong 3 × 3 m med dubbeltak och myggnät - Mörkgrå", 716],
    ["solskydd-paviljonger", "Reservtak till paviljong 3 × 3 m med dubbeltak", 6105],
    // Beslagen till en pergola är beslag; nätet till en markis är ett markistillbehör.
    ["solskydd-paviljonger", "Pergolabeslag med snedställt fyrvägsfäste och två baser för 92 × 92 mm trä", 7092],
    ["solskydd-paviljonger", "Pergolakit 92 × 92 mm: 4 trevägshörnfästen och 4 stolpfästen i kolstål", 7092],
    ["solskydd-paviljonger", "Trevägs pergolafästen för 92 × 92 mm trästolpar, 4 st, kolstål", 7092],
    ["solskydd-paviljonger", "Pergola 3 × 3 m med sluttande tak – galvaniserad ram och polyestertak UPF 30+", 703],
    ["solskydd-paviljonger", "Solskyddsnät för husbilsmarkis, 2 × 3,7 m, för markiser på 4 m", 499908],
    ["solskydd-paviljonger", "Markis med handvev och blåvit randig duk – 396 × 300 cm", 499907],
    // Träning: kläderna behåller sin kategori, aerobicsteppern är ingen trappmaskin.
    ["traning-gym", "Sömlösa leggings med låg ribbad midja – ankellånga i elva färger - Druva Lila / M", undefined],
    ["traning-gym", "Aerobicstepper 80 × 31 cm med tre höjder – bär 150 kg - Rosa", 237166],
    ["traning-gym", "Benpress med justerbart ryggstöd och förvaring för viktskivor – bär 455 kg", 3542],
    ["traning-gym", "Sissy squat-bänk 3-i-1 – justerbar magträningsbräda för squats och armhävningar - Svart", 499795],
    // Leksaker.
    ["leksaker-spel", "Elbil Audi e-tron Sportback för barn 3–5 år – 12 V, fjärrkontroll och musik - Röd", 2753],
    ["leksaker-spel", "Svängbil för barn 2–6 år – wigglebil med 16 melodier, ljus och dragrep, khaki", 2724],
    ["leksaker-spel", "Verktygsbänk för barn i trä med 15 verktyg, klocka och hylla – 88 cm", 3751],
    ["leksaker-spel", "Lasertag 4 spelare med USB-laddning – pistoler och västar", undefined],
    // Studsmatta med nät är en studsmatta; kantskyddet är ett tillbehör.
    ["utelek-spel", "Studsmatta 305 cm med skyddsnät och stege", 1738],
    ["utelek-spel", "Kantskydd till studsmatta 305 cm", 5524],
    // Mattan, hoppduken och gungfästena är tillbehör (Leonards audit 2026-11-15).
    ["utelek-spel", "Ersättningsmatta för studsmatta, 373 cm, 72 V-ringar, för ram på 14 fot", 5524],
    ["utelek-spel", "Hoppduk till studsmatta Ø 323 cm – 72 V-ringar för 14 cm fjädrar", 5524],
    ["utelek-spel", "Gungfästen A-ram för gungställning i trä, 2 fästen och 4 hängare, grön", 6269],
    ["utelek-spel", "A-ramsfästen för gungställning i kolstål, ben 4 × 4 och balk 4 × 6 tum - 2 st", 6269],
    ["utelek-spel", "Gungställning med tallriksgunga och bältesgunga, grön A-ram av stål", 6271],
    ["klostrad", "Klöstunna 70 cm med tre hålor i spiral och liggyta överst - Ljusgrå", 4997],
    ["vaxthus-odling", "Tunnelväxthus 5,95 × 3 m – 17,9 m² med åtta nätfönster", 693],
    ["vaxthus-odling", "Låg odlingstunnel med nätfönster – 45 cm hög, i två längder - Grön / 200 cm", 693],
    // Förvaring: krokarna i smyckeskrinet gör det inte till en krokhängare.
    ["forvaring-organisering", "Smyckeskrin med spegel – 4 plan, 2 lådor och 8 krokar, vitt", 5974],
    ["forvaring-organisering", "Förvaringsbänk 112 cm i manchester med 84 liter - Beige", 6851],
    ["forvaring-organisering", "Rund förvaringspall i gräddvit manchester med lock som blir bricka – Ø56 cm", 458],
    ["forvaring-organisering", "Tyggarderob med dragkedjor – hängstänger på 40 cm och sex sidofickor - 212 cm", 4063],
    ["forvaring-organisering", "Mediahylla för DVD, CD & böcker – torn, skåp & bredhylla i flera färger - Smalt torn 16 fack – mörkbrun", 6358],
    // Belysning: taklampan är ingen lampa på golvet.
    ["belysning", "Taklampa i rotting med tre skärmar – 60 cm", 2524],
    ["belysning", "Golvlampa med tre hyllor och fotbrytare - Svart", 4636],
    // Handverktyg: en nyckelsats är nycklar, en gängsats är gängverktyg.
    ["handverktyg", "Spärrnyckelsats 8 delar, flexibelt huvud, metrisk 8 till 17 mm, rullficka", 1632],
    ["handverktyg", "F-klämmor med låsbar stång, 91,4 cm öppning, 4-pack eller 2-pack, blå - 2-pack", 2835],
    ["handverktyg", "Gängsats 80 delar, gängtappar och gängsnitt, metrisk och SAE, två väskor", 1184],
    ["selar-koppel-transport", "Hundvagn med fyra hjul och nätfönster – hopfällbar, för små hundar - Blå", 6276],

    // ── Fel som granskningen av träffarna hittade (2026-11-15) ──────────────
    // Ett ord längre bak i namnet får inte styra: "i tre delar" är en grupp,
    // fotpallen gör inte fåtöljen till en pall, parasollhålet gör inte bordet
    // till ett parasoll.
    ["utemobler", "Trädgårdsset i tre delar – två staplingsbara rottingstolar med dynor och bord", 6367],
    ["utemobler", "Äggformad trädgårdsfåtölj i PE-rotting med fotpall – 76 × 65 × 147 cm", 6828],
    ["utemobler", "Matbord för uteplatsen i stål med parasollhål, 1500 × 960 mm, svart", 2684],
    ["utemobler", "Hängstol med stativ och nackstöd – 120 kg, hopfällbar korg, ljusgrå", 7197],
    ["utemobler", "Utedagbädd 178 cm med soltak – fyra delar som blir soffa, bord och pallar", 6892],
    ["utemobler", "Hammocköverdrag i oxfordtyg – blixtlås, snörlås och två storlekar - Mörkgrå / 205 cm", 6964],
    // Dynor är dynor, inte stolen eller solsängen de ligger på.
    ["utemobler", "Sittdynor för stolar i fyrapack – 39,5 × 39,5 × 10 cm med knytband och halkskydd", 4453],
    ["utemobler", "Dyna till solsäng med nackkudde – grå, 198 × 53 × 5 cm", 4453],
    ["dekoration-prydnad", "Klockuppdragare för en automatisk klocka, med fem rotationslägen och LED-ljus", undefined],
    ["badrum-hemtextil", "Handdukshållare med två stänger 110 cm – fristående i svart metall", 586],
    ["badrum-hemtextil", "Stegformad badrumshylla i bambu med tre handdukspinnar och tvättkorg 48 L", 465],
    ["badrum-hemtextil", "Ergonomisk nackkudde i minnesskum med axelurtag", 2700],
    // Bandet som följer med gör inte vibrationsplattan till ett träningsband.
    ["traning-gym", "Vibrationsplatta med 120 hastigheter, träningsband, svart", 8066],
    ["traning-gym", "Hopfällbar pilatesreformer i gummiträ, 2430 × 655 × 730 mm, med hoppbräda", 3810],
    ["traning-gym", "Armhävningsbräda i trä med handtag och gummiband – även balansbräda", 8215],
    ["traning-gym", "Viktskivestativ med hjul för viktskivor på 50 mm, 450 kg, svart", 8083],
    ["traning-gym", "Boxsäckshållare för vägg med chinsstång – svart stål, bär 130 kg", 7129],
    ["friluftsliv-resa", "Campingkök med två förvaringsskåp och avtagbar vindskärm, 176 × 45 × 70 cm", 1014],
    // "tång" mitt i ett ord är ingen tång: mätstång, lyfttång, fyrkantsstänger.
    ["handverktyg", "Lasthöjdsmätstång i glasfiber med bärväska, två längder - 4,5 m", 1305],
    ["handverktyg", "Stocklyfttång med fyra klor och roterande lyftögla, 900 kg dynamisk last", undefined],
    ["handverktyg", "Manuell bockare för massiva rund- och fyrkantsstänger, 7 matriser", 1667],
    ["handverktyg", "Tångset med sju tänger för hem, bil och rörarbete", 1958],
    ["handverktyg", "Rörtång 24 tum i aluminium med justermutter, käftöppning 105 mm", 1632],
    ["handverktyg", "Lageravdragarsats för blindhål med glidhammare, 16 delar, 6 till 59 mm", undefined],
    ["handverktyg", "Hylsnyckelsats 1/2 tum, 33 delar, SAE och metrisk, spärrnyckel och förlängning", 1195],
    ["handverktyg", "Rörskärare 3 delar, 3/16 till 2 tum, med minirörskärare och gradningsverktyg", 2080],
    // Runda S20 (2026-12-30): Verktyg & Hemmafix är upplöst. Varorna behåller sin nod i den nya kategorin.
    ["verktygstillbehor", "Sågbockar 2-pack – hopfällbara arbetsbockar i stål, 125 kg per bock", 1201],
    ["verktygstillbehor", "Pocket hole-jigg (fickhålsjigg) i aluminium – justerbart djup och 2-stegs borr", 6907],
    ["verktygstillbehor", "Svarvstål i HSS – 12-delars set med träförvaringslåda", 2174],
    ["verktygstillbehor", "Rullstöd hopfällbart 68–110 cm – rullbock för sågbord med snabblås", 4659],
    ["verktygsvagnar-verktygslador", "Verktygslåda 51 cm i stål med hänglåsöglor – tre eller fyra lådor", 3980],
    ["verktygsvagnar-verktygslador", "Verktygsvagn 113 cm med 16 lådor – överkista och underskåp", 3280],
    ["verktygsvagnar-verktygslador", "Verktygsbälte med 13 fickor och avtagbara väskor, brun polyester", 2485],
    ["elverktyg", "Väggfräs 4800W med lasersikte – spårfräs för betong, marmor och granit", 1180],
    ["elverktyg", "Bandsågblad i kolstål, 2780 mm långt, 16 mm brett, 4 TPI", 2202],
    ["el-installation", "Kopplingsdosa utomhus IP67 – vattentät ABS-kapsling med gångjärnslock", 2006],
    ["byggmaterial-byggverktyg", "Takplåt i trapetsprofil, 12-pack – 129 × 45 cm och 0,25 mm", 123],
    ["golv-golvverktyg", "Dräneringsplattor i PVC, 12 st, 30 × 30 cm, för våtrum och kök", 2826],
    ["kontorstillbehor", "Skärmhöjare 60–116 cm med två lådor", 5489],
    ["kontorstillbehor", "Anslagstavla med linneyta och vit ram, 900 × 600 mm, för vägg", 2401],
    ["butik-evenemang-trafik", "Talarpulpet i svart med skrivyta och nedre hylla, höjd 1065 mm", 970],
    ["koksredskap-tillbehor", "Knivset 15 delar med block och slipstål, svart", 665],
    ["husbil-husvagn", "Husvagnsöverdrag i 4 lager – med däckskydd och dragkedjedörrar", 3436],
    ["sangar-sovrum", "Hopfällbar japansk tatamimatta av naturligt gräs, 2032 × 990 mm", 598],
    ["fagelmatare-fladdermusholkar", "Fladdermusholkar 3-pack i trä med plåttak", 500079],
    ["fagelmatare-fladdermusholkar", "Fågelmatare i trä på ställ med plåttak – finns i två höjder", 698],
    ["fagelmatare-fladdermusholkar", "Fågelmatarstation 226 cm med sex krokar, två skålar och fyra matare", 698],
    ["pumpar", "Cirkulationspump ECM för värmesystem – 5 driftlägen, 1½ tum, max 8 m", 500101],
    ["biltillbehor", "Växelriktare ren sinus 2000 eller 2500 W – 12 V eller 24 V", 5142],
    ["biltillbehor", "Snöborste med isskrapa 4-i-1 – teleskopisk för bil, vridbart huvud", 5364],
    ["biltillbehor", "Säkerhetsdunk typ II, röd, 19 liter, med flamspärr och metallpip", undefined],
    ["verkstadsutrustning", "Rullande verkstadspall med gaslyft, 136 kg, justerbar höjd 595 till 710 mm", 8236],
    ["varme-ventilation-ac", "Avfuktare 10 liter per dygn med 2 L tank – 8–12 m²", 607],
    ["varme-ventilation-ac", "Badrumsfläkt med fjärrkontroll – tyst till- och frånluftsfläkt 100 mm", 4485],
    ["varme-ventilation-ac", "Portabel luftkonditionering 9000 BTU med avfuktare och fläkt", undefined],
    ["storkok-restaurang", "Toppmonterad diskho i rostfritt stål 304, 400 x 450 mm, med avloppskit", 2757],
    ["hobby-musik", "Förvaringslåda för graderade kort i aluminium, 5 fack, kombinationslås", 5631],
    ["garageinredning", "Verktygsvägg av hålplåt i svart stål med röda verktygshållare och krokar", 3974],
    ["garageinredning", "Väggställ för elverktyg – 2 hyllplan, 5 fack och 4 krokar", 3974],
    ["lyft-transport", "Stållina i rostfritt stål 304, 3/16 tum (4,76 mm), 7 × 19, 150 meter på rulle", 3053],
    ["bat-vattensport", "Tube för båt, 2 personer – uppblåsbar towable draglek", 6301],
    // Brädan och kajaken är egna noder, och ställen har den som friluftsliv redan
    // använder. Vagnar, sitsar och flottörer är tillbehör: sortens egen nod
    // (kajak-sup i lib/typsidor.ts) gäller, så reglerna ger inget.
    ["bat-vattensport", "Uppblåsbar stand up paddleboard 3,35 m med paddel, pump och ryggsäck, 168 kg", 6288],
    ["bat-vattensport", "Uppblåsbar paddelbräda med sits och pump, 3,05 m, bär 150 kg", 6288],
    ["bat-vattensport", "Uppblåsbar kajak för 2 personer, 318 kg, med 2 paddlar och handpump", 1127],
    ["bat-vattensport", "Kajakställ för två kajaker eller SUP-brädor – fristående, bär 80 kg", 8172],
    ["bat-vattensport", "Kajakvagn med breda 12-tums hjul, bär 145 kg, för kajak, kanot och paddleboard", undefined],
    ["bat-vattensport", "Uppblåsbara kajakutriggare i PVC, två flottörer med stång", undefined],
    ["bat-vattensport", "Kajaksits med ryggstöd och väska, vadderad, för kajak och SUP", undefined],
    ["beslag-jarnvaror", "Låsbart fönsterhandtag med nyckel – barnsäkert, vit", 499772],
    ["kalas-fest", "Ballongbåge rund 2 m – ballongring i metall som monteras utan verktyg", 6311],
    ["tradgardsmaskiner", "Domkraft för åkgräsklippare, 360 kg, lyfthöjd 0,6 m, hopfällbar", 503771],
    ["vard-labb", "Turbiditetskalibreringslösning med fyra standarder på 20, 100, 400 och 800 NTU", 3002],
    ["hemelektronik-tillbehor", "Väggmonterat nätverksskåp 15U med glasdörr och lås, 600 x 450 x 770 mm", 5938],
    ["lek-tillbehor-for-husdjur", "Akvarium 41 liter i glas – filter, färgskiftande LED och pump", 3238],
    ["tradgardsskotsel-bevattning", "Sågbock för ved i stål – hopfällbar, 83 × 83 × 79 cm, bär 100 kg", 1201],
    ["verktygstillbehor", "SDS Max skalmejsel 350 × 150 mm i 40Cr-stål med triangelformat blad", 3944],
    ["byggmaterial-byggverktyg", "Betongspruta 17 liter på hjulvagn, tank i rostfritt stål 304, 25–60 PSI", 1193],
    // Madrassen som följer med sängen gör den inte till en madrass.
    ["sangar-sovrum", "Extrasäng i två storlekar med 10 cm madrass – hopfällbar på hjul, bär 150 kg - 90 × 200 cm", 505764],
    ["sangar-sovrum", "Sängram 140 × 200 cm i beige sammet med ställbar, kanalstickad sänggavel", 505764],
    ["sangar-sovrum", "Hopfällbar madrass 90 × 200 cm, 15 cm tjock – gelmemoryskum och sidficka", 2696],
    ["sangar-sovrum", "Hopfällbart madrasstöd i plywood, 195 × 148 cm, med nylonband", 2720],
    ["sangar-sovrum", "Översängsbord i svart med justerbar längd och höjd och fyra hjul med bromsar", undefined],
    // Stativ, fodral, väskor och bänkar är tillbehör, inte instrumentet.
    ["hobby-musik", "Pianobänk i vitt med förvaringsfack – 76 × 36 × 50 cm, sits i konstläder", 505328],
    ["hobby-musik", "Hopfällbart gitarrstativ med tre ben och justerbar höjd, 900 till 1200 mm", 3646],
    ["hobby-musik", "Hårt gitarrfodral med lås, plyschfoder och tillbehörsfack, 1050 × 370 × 110 mm", 3882],
    ["hobby-musik", "Väska med hjul för elektroniskt trumset, 600D, med sex avtagbara avdelare", 7100],
    ["hobby-musik", "Cajon i björk med gitarrsträngar och justerbar axelrem, åttkantig", 7297],
    ["hobby-musik", "Klassisk gitarr för nybörjare, 960 mm, med nylonsträngar, gigbag och stämapparat", 80],
    ["hobby-musik", "Trumset för vuxna, 5 delar med 22 tums bastrumma, pall, pedal och cymbaler - Svart", 2518],
    ["tradgardsskotsel-bevattning", "Tryckspruta i rostfritt stål på 6 liter med sprutstav, slang och axelrem", 1967],
    ["tradgardsskotsel-bevattning", "Snöskyffel 45 cm med extra handtag – D-grepp, metallkant och aluminiumskaft", 5363],
    ["tradgardsskotsel-bevattning", "Batteridriven häcksax 51 cm – 20 V med batteri och laddare", 3120],
    ["spel-bordsspel", "Spelbord 5-i-1: biljard, bordtennis, bågskytte, hockey och basket", 7010],
    ["spel-bordsspel", "Hopfällbar bordsfotboll med 22 spelare för 2–4 personer – 118 × 107,5 × 78 cm", 3847],
    // En rebounder är ingen fotboll, och returnätet gör inte målet till en rebounder.
    ["bollsport", "Rebounder för fotboll – justerbar vinkel, hopfällbar stålram och allvädersnät - Röd", undefined],
    ["bollsport", "Fotbollsmål med returnät, 242 × 184 cm, vitt järnrör och polyesternät", 1113],
    ["bollsport", "Bollretur för basketkorg med 360° rotation, justerbara remmar och krokar", 499751],
    ["bollsport", "Volleybollträningsnät för serve och spike, justerbar höjd och vinkel", 499787],
    ["solskydd-paviljonger", "Viktplattor till parasoll – fyra plattor, 89 × 89 × 10,5 cm, fylls med sand", 6751],
    ["solskydd-paviljonger", "Myggnät till parasoll Ø 300 cm – 230 cm långt, med blixtlås", 6751],
    ["solskydd-paviljonger", "Parasoll Ø 265 cm med lutning och vev – himmelsblått med 15 cm volang", 719],
    ["solskydd-paviljonger", "Pergolamarkis 2,85 × 2 m – veckad reservduk, mörkgrå, utan stomme", 6105],
    // Tillbehör till maskinen är inte maskinen.
    ["verkstadsmaskiner", "Svarvchuck med fyra käftar, 96 mm, för träsvarv, med fem käftsatser och adapter", undefined],
    ["verkstadsmaskiner", "Spännhylssats ER40, 23 hylsor, 1/8–1 tum, för fräsmaskin och borrpress", undefined],
    ["elverktyg", "Plåtnibbler för borrmaskin med dubbla huvuden, 1,6 mm stål, stegborr", 1454],
    ["lek-tillbehor-for-husdjur", "Katthjul med klösmatta och broms – löphjul på 91 cm för katter under 5 kg - Grå", 5001],
    ["lek-tillbehor-for-husdjur", "Kattunnel i trä och trådnät med fyra dörrar, 200 cm", 4997],
    ["lek-tillbehor-for-husdjur", "Kattunnel i plysch, hopfällbar 3-i-1 med tvättbar kudde", 5001],
    ["bil-slap", "Verktygslåda för släpvagn i aluminium, 990 × 419 × 305 mm, med lås, tål 50 kg", 8378],
    ["barnmobler", "Barnnattduksbord i vitt med molnhandtag och förvaringsfack – 34 × 31 × 25 cm", 462],
    ["barnmobler", "Barnsittgrupp med två hopfällbara stolar, bord och parasoll i djungelmönster", 6349],
    ["baby-smabarn", "Mjukt klätterset med trappa, rutschkana och pall för barn 1–3 år - Vit och grå", 3172],
    ["lyft-transport", "Viltlyft i stativ med handvinsch och krok, tål 226,8 kg, höjd 2750 mm", 503768],
    // Skumklossar med tunnel är skumklossar; hoppborgen med rutschkana är en hoppborg.
    ["leksaker-spel", "Skumklossar 5 delar med tunnel – bågar som passar i varandra, ramp och trappa - Sand och turkos", 3172],
    ["leksaker-spel", "Mjuka byggklossar i skumgummi, sex delar – klätterset för barn från 1 år", 3172],
    // Klätterset i trä är inga skumklossar, men en leksak för motorik.
    ["leksaker-spel", "Klätterset i trä med prinsesskronor – triangel, båge och ramp, 18–48 månader", 3199],
    ["baby-smabarn", "Klätterset 4-i-1 i furu – båge, ramp med två sidor och dyna, 18–48 månader", undefined],
    ["leksaker-spel", "8-i-1-hoppborg med rutschkana, pool och klättervägg – 350 × 325 × 210 cm", 6396],
    ["leksaker-spel", "Kundvagn för barn i metall, rosa – med babydocka, korg och hylla", 8295],
    ["leksaker-spel", "Gåvagn i trä med aktivitetspanel – xylofon, formsortering, från 18 månader", 1241],
    ["bollsport", "Returnät för fotboll med justerbar vinkel och höjd – 123 × 73 × 178,5 cm", undefined],
    ["forvaring-organisering", "Utdragbar låda under skrivbordet i svart stål, tre storlekar - 84 cm", 503766],
    ["forvaring-organisering", "Paraplyställ med droppbricka i vitt – smalt 14 cm, fyra krokar", 5494],
    ["spel-bordsspel", "Biljardbord och pingisbord 2 i 1, 140 × 63 cm, höjdjusterbart och hopfällbart", 7010],
    ["el-installation", "Kabelskalare för borrmaskin och handvev – 6 hål, 3–17 mm", 1469],
    // Odlingslådan med spaljé eller växthusduk är en odlingslåda.
    ["vaxthus-odling", "Odlingslåda på hjul med spaljé för klätterväxter – 40 × 40 × 185 cm", 721],
    ["vaxthus-odling", "Odlingslåda med växthusduk och fyra spaljéer – 53 × 53 × 90 cm, stål", 721],
    ["vaxthus-odling", "Spaljé i A-form 180 cm med klätternät", 499894],
    ["utemobler", "Hängsoffa 2-sits i konstrotting – kedjor och dynor, stativ ingår inte", 718],

    // ── Standardnoden får inte ta det som inte hör dit (förhandsbygget 2026-11-15) ──
    // I Skrivbord ligger också skärmstöd, bordsskivor och arkivskåp.
    ["skrivbord", "Monitorställ i transparent akryl – 53 cm bred, med plats för tangentbordet under", 5489],
    ["skrivbord", "Datorbord med monitorställ och fyra hyllor, brunt trädekor och svart ram", 4191],
    ["skrivbord", "Elektrisk höj- och sänkbar skrivbordsram, 70 till 117 cm, tre minnesplatser", 503766],
    ["skrivbord", "Vit bordsskiva i spånskiva med runda hörn, 1397 × 711 × 25 mm", 6910],
    ["skrivbord", "Arkivskåp på hjul med två lådor och centrallås – hängmappar A4, 90 × 40 cm", 5938],
    ["skrivbord", "Ritbord med lutbar skiva 90 × 60 cm – höjd 70–90 cm i fem steg, svart", 2242],
    ["skrivbord", "Racingstativ för ratt & pedaler – hopfällbart, justerbart", undefined],
    ["skrivbord", "Hörnskrivbord 170 cm med tre lådor – svart", 4191],
    // I Pallar ligger pianopallar, sminkpallar och en trappall.
    ["pallar", "Pianopall i svart högglans, höjdjusterbar 45–56 cm", 505328],
    ["pallar", "Pall till sminkbord i ljusgrå sammet – Ø35 cm, på hjul, sitthöjd 49–61 cm", 4241],
    ["pallar", "Förvaringspall i sammetslook med lock som blir bricka – Ø 44 cm, bär 150 kg", 458],
    ["pallar", "Pall för barn med tre steg och handtag – ställs om till två steg, 2–5 år", 635],
    ["pallar", "Salongspall med fotring – sitthöjd 50–64 cm, bär 110 kg", 1463],
    ["hundburar", "Hundgård för utomhusbruk med tak, 2 × 2 m eller 2,3 × 2,3 m", 7274],
    ["soffbord-smabord", "Nattduksbord på hjul, tre hyllor – vitt med grå betonglook, 35 × 29,5 × 65,5 cm", 462],
    ["sandlador", "Vattenbord för barn med fiskespel och 9 tillbehör", 6464],
    ["sandlador", "Sensoriskt aktivitetsbord i trä för barn med 3 lådor och vändbar skiva", 6351],
    ["sandlador", "Sandlåda med lekkök och sandtratt – 154 × 80 cm, diskho", 2743],
    ["utelek-spel", "Driftkart för barn med musik och ljus – 3–8 km/h, 8–12 år", 2753],
    ["utelek-spel", "Trampgokart för barn i ljusblått med handbroms – 97 × 66 × 59 cm", 2724],
    ["utelek-spel", "Barntrampolin med justerbart handtag för två barn, hopfällbar, 1435 × 970 mm", 1738],
    ["utelek-spel", "Gungsits för barn i EVA, 2-pack – med belagda kedjor och karbinhakar", 6270],
    ["utelek-spel", "Mudkök för barn i trä – utomhus lekkök med 2 diskhoar och spishäll", 543622],
    // En häst på hjul gungar inte.
    ["gunghastar-gungdjur", "Åkhäst i plysch på hjul – för barn 3–5 år, bär 25 kg", 2724],
    ["gunghastar-gungdjur", "Gunghäst med ljud – handtag, stigbyglar och medar i trä, 12–36 mån", 3441],
    ["massage-aterhamtning", "Massagefåtölj i svart konstläder – åtta punkter och ländvärme", 1442],
    ["massage-aterhamtning", "Benmassager med luftkompression och värme – hela benet, 3 program och 3 styrkor", 543596],
    // Pälsvård för får och kor är inte husdjursvård.
    ["palsvard-skotsel", "Klippbord för får och getter med nosögla, höjdjusterbart, 130 × 59 cm", 6991],
    ["palsvard-skotsel", "Trimbord för hund, hopfällbart med galge, blått", 6383],
    ["rumsavdelare", "Skrivbordsavdelare med tre gröna paneler, 152 cm lång, med klämfästen", 6909],
    ["redskapsbodar-forrad", "Garage för robotgräsklippare i granträ med tak av takpapp – 75 × 76 × 70 cm", 4566],
    ["redskapsbodar-forrad", "Förvaringsbänk för uteplatsen i granträ, två sittplatser, bär 319,8 kg", 7310],
    // Kattsängar är kattsängar, i Katthus och i Hundbäddar.
    ["katthus", "Rund kattbädd med klämma för skrivbord – avtagbar och tvättbar", 4433],
    ["katthus", "Husdjurstrappa med kattgrotta och förvaring i ljusgrått tyg – 40,5 cm hög", 6973],
    ["katthus", "Modulär kattbur i svart stål med 3 nivåer, 71,1 × 35,5 × 104,1 cm", 5087],
    ["katthus", "Kattgård utomhus 191 cm – hus, rastgård och tre plattformar", 4997],
    ["hundbaddar-hundsoffor", "Kattbädd med kattöron 50 cm – öppen korg, avtagbar kudde", 4433],
    ["hundbaddar-hundsoffor", "Husdjurssoffa 70 cm i krämvitt – plysch och massiv fururam", 4434],
    // Utfodring för grisar och får är lantbruk.
    ["mat-vattenskalar", "Grisutfodringsautomat i galvaniserat stål med en foderlucka, för 5 grisar", 6990],
    ["mat-vattenskalar", "Fodertråg i galvaniserat stål, 74 liter, för 10 får eller getter", 6990],
    ["mat-vattenskalar", "Foderbehållare för torrfoder – vikbar, 25 liter, med lås och fuktfack", 5162],
    ["mat-vattenskalar", "Kattbrunn i keramik – 2,2 liter, fyrstegsfilter och tyst pump", 6252],

    // ── Varor som stod kvar grunda trots regler i kategorin ─────────────────
    ["utemobler", "Hollywoodgunga för tre med justerbart soltak och stålram – 198 × 118 × 168 cm", 718],
    ["utemobler", "3-i-1 hängmattestativ, hopfällbart, svart/silver", 6737],
    ["utemobler", "Tikiparasoll med halmtak, lutbart 30 grader, diameter 1981 mm", 719],
    ["utemobler", "Pallkuddar 120 × 80 × 12 cm – sitsdyna och ryggdyna i polyester med knappar - Ljusgrå", 4453],
    ["traning-gym", "Knäböjsställ med justerbar höjd och bredd och två J-krokar för hemmagymmet", 3542],
    ["traning-gym", "Väggmonterad pull up-stång i stål med två djupinställningar", 8215],
    ["traning-gym", "Gymgolv av 24 pusselplattor, 61 × 61 cm, 14 mm tjocka, två färger - Blå prickar", 4669],
    ["traning-gym", "Smart hula hoop med viktkula och räknare – 16 delar för midjor 76–113 cm - Ljusblå och vit", 3215],
    ["traning-gym", "Boxningsmaskin med musik och Bluetooth – för väggen, handskar ingår", 499720],
    ["leksaker-spel", "Krypmatta för baby, hopfällbar och dubbelsidig med dinosaurier och trafik - 200 × 180 cm", 1243],
    ["leksaker-spel", "Hjullastare att sitta på 78 cm – skopa fram och tippskydd", 2724],
    ["leksaker-spel", "Käpphäst enhörning i rosa plysch med hovslag och gnägg – 95 cm med hjul", 6407],
    ["leksaker-spel", "Fotbollsspel för barn i trä – 18 spelare, 6 stänger och manuell räknare", 3847],
    ["forvaring-organisering", "Hopfällbara förvaringslådor med lock, 3-pack, 45 liter per låda", 5631],
    ["friluftsliv-resa", "Kylbox 70 liter på hjul – håller kylan i 72 timmar", 1017],
    ["friluftsliv-resa", "Kajakställ för två kajaker eller SUP-brädor – fristående, bär 80 kg", 8172],
    ["vaxthus-odling", "Odlingslådor 2-pack, runda Ø 60 × 30 cm – galvaniserat stål med öppen botten", 721],
    ["vaxthus-odling", "Växttrappa i stål, fyra nivåer, 162 cm", 6428],
    ["vaxthus-odling", "Minidrivhus i trä 90 × 52 cm med uppfällbart lock på stötta - Natur", 693],
    ["matbord-stolar", "Sittpallar 4-pack stapelbara – rund sits, bär 120 kg - Gräddvit", 1463],
    ["hobby-musik", "Tenorsaxofon i mässing, stämd i B, 23 tangenter, med bärväska och tillbehör", 91],
    ["hobby-musik", "Xylofon med 37 toner, trätangenter och höjdjusterbart X-stativ", 7431],
    ["hobby-musik", "Violinfodral 4/4 i vattentät nylon med axelremmar och stråkhållare", 503039],
    ["hobby-musik", "Violin 4/4 i full storlek med fodral, stråke och stämapparat", 86],
    ["hobby-musik", "Lågvolymcymbaler i rostfritt stål, 4 delar: 14, 16, 18 och 20 tum, med väska", 3043],
    ["hobby-musik", "Teleskop 70 mm för nybörjare — två okular, ställbart stativ och väska", 165],
    // Andra passet 2026-11-16 (Pinterests varning 126 och 157). Riktiga varunamn.
    // Ett ord längre bak flyttar inte varan: bokhyllorna är bokhyllor.
    ["forvaring-organisering", "Bokhylla med fem hyllplan i svart metall, industriell stil, 170,5 cm hög", 465],
    ["forvaring-organisering", "Bokhylla barn 3-i-1 med tidningsställ och nattduksbord i rosa MDF", 465],
    ["forvaring-organisering", "Två hyllplan i vit melamin, 58,4 × 35,5 × 1,5 cm", 8024],
    // Den portabla kolgrillen behåller sin campingnod; den hopfällbara är en grill.
    ["friluftsliv-resa", "Portabel kolgrill i rostfritt stål – hopfällbar campinggrill med sidobord", 1014],
    ["friluftsliv-resa", "Barnresväska med ryggsäck, nackkudde och matväska – 5 delar - Bi", 107],
    // Beslagen före dörren, väskan före sadeln, ställen före dynan.
    ["dorrar-dorrbeslag", "Skjutdörrsbeslag 183 cm med golvstyrning – för rumsdörrar upp till 100 cm", 6343],
    ["dorrar-dorrbeslag", "Skjutdörr inomhus i frostat glas – 91,4 × 203,2 cm, svart stålram och skena", 4634],
    ["cyklar-cykeltillbehor", "Vattentät sadelväska i 600D TPU med vredlås – WEST BIKING", 3778],
    ["traning-gym", "Boxställ 140–205 cm med två speedballs och kickdyna, rött", 3297],
    // Runda S20 gav varor en ny underkategori, och de här fick en sämre nod än de
    // haft (mätt på flödet 2026-12-31, alla byten av gren genomlästa).
    ["takracken-lastbarare", "Motorcykeltoppbox 65 liter i aluminium med lås, svart", 5512],
    ["takracken-lastbarare", "Toppbox till motorcykel i aluminium, 55 liter med lås", 5512],
    ["takracken-lastbarare", "Sadelväskor för motorcykel, 2 st på 14 liter (28 liter), svarta, med axelrem", 5512],
    ["takracken-lastbarare", "Sidoväskor till motorcykel, 2 × 23 liter, med lås och reflex", 5512],
    ["takracken-lastbarare", "Bakväska för motorcykel av PVC med nättyg, 360 × 300 × 230 mm, svart", 5512],
    ["takracken-lastbarare", "Cykelväska för flyg med TSA-lås", 3558],
    ["takracken-lastbarare", "Motorcykelstativ fram och bak, 450 kg, svart", undefined],
    ["biltillbehor", "Baksätesväska för motorcykel 10 liter med regnskydd", 5512],
    ["biltillbehor", "Motorcykelväska för baksätet, 30 liter, Oxfordtyg, svart", 5512],
    ["biltillbehor", "Motorcykelskärm 7 tum med trådlös CarPlay och Android Auto", 505766],
    ["biltillbehor", "Trådlös CarPlay-adapter 4-i-1 – Android Auto, AirPlay och Miracast", 505766],
    ["biltillbehor", "Bilförstärkare 4 kanaler klass AB, 4 x 200 W, bryggbar", 891],
    ["biltillbehor", "Monoblock-bilförstärkare klass D, 800 W RMS, med basfjärrkontroll", 891],
    ["biltillbehor", "Subwoofer-baspaket med två 12-tums element, 490 W RMS, 12 V, med förstärkare", undefined],
    ["hogtryckstvattar-rengoring", "Våt- och torrdammsugare 1200W 3-i-1 med blåsfunktion, 20 L", 619],
    ["hogtryckstvattar-rengoring", "Högtryckstvätt 3000 PSI med tillbehör", undefined],
    ["hogtryckstvattar-rengoring", "Golvskurmaskin, 3 rondeller och 3 borstar, 1200 till 1900 varv", 543602],
    ["hogtryckstvattar-rengoring", "Vattenmatad stångsats 3,6 m för solpaneler och fönster, 20 m slang", 623],
    ["hobby-musik", "Duett pianobänk med förvaringsfack och vadderad sits", 505328],
    ["hobby-musik", "Digitalpiano 61 tangenter med stativ, pianobänk och sustainpedal", 76],
    ["vinstall-vinkylar", "Köksö på hjul med glasdörrar – fällbar bänkskiva, vinställ, vit", 6374],
    ["vinstall-vinkylar", "Vinställ på hjul i trä för 24 flaskor", 5578],
    ["barnmobler", "Bokhylla barn 3-i-1 med tidningsställ och nattduksbord i rosa", 465],
    ["barnmobler", "Nattduksbord för barn med två lådor", 462],
    ["forvaring-organisering", "Hopfällbar kundvagn med två korgar och svängbara framhjul, svart", 126],
    ["pool-spa", "Poolvärmepump 4160 W för ovanmarkspooler på 8 till 15 kubikmeter, 220 V", 5654],
    ["pool-spa", "Liten poolpump 180 W, 10 800 l/h, ovan mark", 500098],
    ["pool-spa", "Sandfilter för pool 406 mm, 110 l/min, med 7-vägsventil och filterkulor", undefined],
    ["vvs-vatten", "Varmvattencirkulationspump med mekanisk timer, 100 W, 38 liter per minut", 500101],
    ["kropp-valbefinnande", "Tröskelramp i aluminium – halkfri rullstolsramp med justerbar höjd", 520],
    ["kropp-valbefinnande", "Rullstolsramp hopfällbar i aluminium, 122 cm – halkskyddad yta", 520],
    ["kropp-valbefinnande", "Sheetmask med snigel & kollagen – ansiktsmask", undefined],
    ["tradgardsskotsel-bevattning", "Trädklätterspikar i legerat stål, orange, ett par, bärförmåga 145 kg", 1827],
    // Vagnen före svetsen, men "9-i-1" är själva svetsen.
    ["svetsning", "Svetsvagn 71 cm med tre hyllplan – två kedjor för gasflaskor", 499947],
    ["svetsning", "Svetsvagn med två nivåer, fyra lådor och kedjor för två gasflaskor", 499947],
    ["svetsning", "Svetsvagn 9-i-1, 200 A, MIG, TIG, elektrod och aluminium", 1238],
    ["el-installation", "Elcykelkit 1000 W framhjul 26 tum, 48 V med display och gasreglage", 500109],
    ["el-installation", "Vindturbin 500 W 12 V, tre blad, MPPT-regulator och anemometer", 1218],
    ["el-installation", "Handhållen anemometer 4-i-1 med separat vinghjul", 500058],
    ["traning-gym", "Cykelbord på hjul för cykeltrainer och löpband, höjd 800–1200 mm", 3868],
    ["friluftsliv-resa", "Hopfällbart cykelreparationsställ med magnetisk verktygsbricka", 3428],
    ["flakboxar-pickuptillbehor", "Förvaringslåda för pickupflak Tundra, svängbar och låsbar, svart", 8378],
    ["flakboxar-pickuptillbehor", "Laststång för pickupflak med spärr, justerbar 150 till 180 cm", undefined],
    ["vvs-vatten", "Avfallskvarn för diskbänk, likströmsmotor, 3820 varv per minut", 610],
    ["tvatt-stad", "Avfallskvarn 3/4 hk, 3930 varv/min, kontinuerlig matning", 610],
    // Leggings stannar utanför klädnoderna.
    ["traning-gym", "Utsvängda leggings med rynkad bakdel", undefined],
    // Varor utan kategori i Wix: halloweenfigurerna får säsongsnoden.
    ["utan-kategori", "Animerad bordshäxa 47 cm som rör om i kitteln", 596],
    ["utan-kategori", "Stapelbara Halloween-clowner med rörelse", 596],
    ["utan-kategori", "Kontorsstol i mesh", undefined],
  ];
  for (const [slug, titel, id] of fall) {
    it(`${slug}: ${titel.slice(0, 60)}`, () => {
      assert.equal(djupareKategori(slug, titel), id);
    });
  }

  it("en underkategori utan regler, eller ingen alls, ger inget", () => {
    assert.equal(djupareKategori("okand-kategori", "Gungstol i ek"), undefined);
    assert.equal(djupareKategori(undefined, "Gungstol i ek"), undefined);
    // Objektets egna egenskaper räknas inte som underkategorier.
    assert.equal(djupareKategori("constructor", "Gungstol i ek"), undefined);
    assert.equal(djupareKategori("toString", "Gungstol i ek"), undefined);
  });

  it("underkategorins standardnod gäller också utan namn", () => {
    assert.equal(djupareKategori("klostrad", ""), 4997);
    assert.equal(djupareKategori("fatoljer", undefined), 6499);
  });
});

// 2027-01-01: 812 av 15 462 varor hade bara Googles översta nivå ("Home & Garden", "Hardware").
// Google avråder från det i hjälpen om google_product_category, och vår nod går före deras egen.
// Ett riktigt varunamn per regel. Hela butiken är räknad före och efter: 789 varor fick en djupare
// nod, 23 står kvar (kläder, vapentillbehör, guldvaskning) och en vara utanför dem bytte.
describe("varorna som bara hade Googles översta nivå", () => {
  const fall: Record<string, [string, number][]> = {
    "grill-utekok": [
      ["Rökfri eldkorg Ø38 cm med gnistskydd", 2918],
      ["Grillöverdrag 1470 mm, 600D polyester, svart", 3855],
      ["Servicelucka vit i stålplåt, sju storlekar", 2030],
      ["Grillgaller för eldstad 810 x 380 mm med handtag, svart", 3382],
      ["Smaksättningsstänger 44 cm, 5-pack till Weber Genesis II", 505667],
      ["Dubbla utekökslådor i rostfritt stål med glidskenor", 3684],
      ["Stekplatta i rostfritt stål, 809 x 370 mm, med handtag", 658],
      ["Vedeldat raketkök i rostfritt stål med bärväska", 1015],
    ],
    "butik-evenemang-trafik": [
      ["Trafikkoner 6-pack, 715 mm med reflexkragar", 8278],
      ["Avspärrningsrep i röd sammet 1,5 m, 2-pack", 499958],
      ["Snöpinnar med reflex, 100 stycken, 183 cm glasfiber med borr", 5362],
      ["Bärbar skyltstolpe med gjutjärnsbas, 1,2 m, svart", 5899],
      ["LED-skylt programmerbar i fullfärg, 990 x 350 mm", 4131],
      ["Justerbart bakgrundsstativ med grön duk, 154 x 198 cm, och bärväska", 1611],
      ["Bakgrundsstativ 298 x 300 cm med klämmor och sandsäckar", 5865],
      ["Broschyrställ med 10 fack för A4, golvstående", 6539],
      ["Digital plattformsvåg 290 kg med priskalkylator, tara och hopfällbar design", 1698],
      ["Automatisk tejpdispenser 220 V, klipper 5 till 999 mm", 503746],
      ["Flaggstänger för beachflagga 4,3 m med markspett, 10 till 30 set", 7421],
      ["Kallgnistmaskin 750 W för scen och bröllop, 4 pack med väska", 408],
      ["Lottrumma i akryl med lås för 5000 lotter", 7160],
      ["Läsarpulpet i akryl 1265 mm med förvaring och kantstopp", 970],
      ["Sedelräknare 1 200 sedlar i minuten med extern skärm", 4151],
      ["Rutväggar på hjul i svart kolstål, set om 3 med 30 krokar", 4244],
      ["Stolsöverdrag i stretch för fest och bröllop", 599],
      ["Vita bordsdukar 1778 x 3048 mm i polyester, 6-pack", 4143],
      ["Serveringsfönster i aluminium för food truck 1143 x 762 mm", 124],
      ["Stolvagn för 12 hopfällbara stolar med fyra hjul, svart järn", 126],
      ["Kontorsavdelare 2 st med frostade akrylfönster och PET-tygpaneler", 4163],
      ["Sammankopplande däckplattor i PP, 54 st, 30 x 30 cm, mörkgrå", 2826],
      ["Linjemålningsstav med hjul för sprayfärg, justerbar linjebredd", 2077],
      ["Skyddskupol i transparent akryl till sockervaddsmaskin, skål 381 mm", 2901],
      ["Blomställ i klar akryl 80 cm, 2-pack", 96],
      ["Rullkorgar för butik 39 liter, 6-pack, blå", 138],
    ],
    "byggmaterial-byggverktyg": [
      ["Takplattor PVC vita 605 x 605 mm 12 pack", 7136],
      ["Betongglättare bensin 7 hk med skiva 950 mm", 4132],
      ["Betongflottsats med manganstålblad, justerbart fäste och tre handtag", 2337],
      ["Rätskiva för betong 243 cm i aluminium", 1193],
      ["Reflekterande isoleringsrulle 1,22 x 76,2 m, 3 mm", 122],
      ["Bottentätning för garageport i svart gummi", 505300],
      ["Gipsskimningsset med 5 blad, teleskophandtag och förvaringslåda", 1202],
      ["Vertikal gipslyft på hjul för skivor upp till 68 kg", 131],
      ["Gipsnättejp i glasfiber, 12 rullar på 150 mm × 30 m, självhäftande", 505802],
      ["Gipsslip 850 W med fem hastigheter, LED-ringlampa och dammslang", 1188],
      ["Diamantkärnborrmaskin 3000 W med stativ och 12 borrkronor", 1217],
      ["Gipsstyltor i aluminium, justerbara från 18 till 30 tum", 130],
      ["Vindstege i stål med 13 steg för takhöjd upp till 3,35 m", 6928],
      ["Grävmaskinstumme i stål, 36 tum, med svetsplatta och tre monteringshål", 1795],
      ["Hyllskenor 20-pack med skruvar, 1846 mm, silver", 7092],
      ["Hörnskydd i rostfritt stål, 10 st, 50 x 50 x 1217 mm", 7112],
      ["Inspektionslucka för gipsvägg, 769 × 387 mm, galvaniserat stål, vit, med mall", 2030],
      ["Jordankare av galvaniserat stål, 609,6 mm, 20-pack", 8112],
      ["Stödstänger för gips och skåp, 2-pack, teleskopiska", 505320],
      ["Rännskydd i aluminium med mikronät i rostfritt stål, 14,63 m", 4544],
      ["Rörmanschett för tak, passar rör på 254–483 mm, flexibel med aluminiumbas", 2008],
      ["Takduk i EPDM-gummi 1,14 mm, svart, sju storlekar", 123],
      ["Tomma sandsäckar av vävd polypropen med band, 40 x 66 cm", 1679],
      ["Akrylskiva klar 914 x 1219 mm, 6 mm tjock", 115],
      ["Rostfri stålvajer 316, 4,8 mm, 152 m, konstruktion 1x19", 502977],
      ["Rakbladstråd 75 m i 5 rullar med skyddshandskar", 502983],
      ["Golvunderlag 3 mm med ångspärr, 18,6 kvm per rulle", 2826],
      ["Vibrerande stamp (jumping jack) med 6,5 hk motor på 196 cc", 4325],
      ["Hörnstolpe för vajerräcke i rostfritt stål, svart, 914,4 mm", 499949],
    ],
    "kontorstillbehor": [
      ["Etikettejp 12 mm till Brother, svart på vitt, 4 st", 5502],
      ["Etikettskrivare 300 dpi med Bluetooth och USB, 4x6", 952],
      ["Kambindningsmaskin med 21 hål för 450 ark, A4, A5 och Letter", 7080],
      ["Papperspress och bokbindningspress i stål, 1500 kg tryck, A4", 4312],
      ["Dokumentsorterare med 36 fack i vitt", 6962],
      ["Skrivbordsorganisatör i svart med fyra fack och sidofack för pärmar", 939],
      ["Broschyrställ i akryl med fyra till åtta fickor", 6539],
      ["Stolsfickor för klassrum, 24-pack i sex färger", 3561],
      ["Kontorsstolshjul 5-pack, 76,2 mm polyuretanhjul med kullager", 7559],
      ["Låsbar skrivbordslåda i stål med två lådor, 365 x 335 x 250 mm", 503766],
      ["Kallaminator manuell 1000 mm för vinyl och foto", 1625],
      ["Pappersgiljotin för A4, skärbredd 30 cm, 300 ark, med säkerhetslås", 504642],
      ["Plotterpapper 24 tum × 45,7 m, 80 g/m², 4 rullar", 962],
      ["Skrivbordsbokhylla med fem fack och plats för bildskärm, 94 cm", 465],
      ["Tangentbordshållare under skrivbord med glidskena, vridbar 180 grader", 6979],
      ["Transparent packtejp, 6 rullar på 65 yards, med 6 dispensrar", 975],
      ["Bokvagn vit med tre hyllor, 150 kg, 97 cm bred", 6182],
      ["Skrivarställ 55 cm i tre plan med justerbara fötter", 5459],
      ["Ritningsställ på hjul med 6 klämmor, vit stålram", 923],
      ["Förvaringsskåp i stål med 9 låsbara fack, grå med ljusa dörrar", 5938],
    ],
    "garageinredning": [
      ["Bordsskiva i massivt trä, 1200 × 750 × 38 mm", 6910],
      ["Garageportöppnare 1000 N med fjärrkontroll", 609],
      ["Torsionsfjädrar till garageport, par, 787 mm", 4468],
      ["Garagegolvplattor 8 pack PVC grafitgrå 513 mm", 2826],
      ["Garagematta i gummi med durkmönster 1,2 x 3 m, 3 mm", 8522],
      ["Gummikantramp 1220 × 408,9 × 65 mm med reflexremsor, 15 ton, svart och gul", 8147],
      ["Rullvagn med 16 förvaringslådor, 5 våningar, stål", 3974],
      ["Ribbvägg i PVC för garage och verkstad, 1230 × 1235 mm", 3974],
      ["Hopfällbart arbetsställ med 6 ben i aluminiumlegering och förvaringsväska", 1201],
      ["Målningsställ för bildelar på hjul, 8 krokar, justerbar höjd och längd, 30 kg", 8236],
      ["Parkeringsstopp i gummi med gula reflexremsor, 1840 mm", 8506],
      ["Vattenkannahållare i svart stål med 3 nivåer och 4 rader för 8 kannor", 7118],
      ["Väggmonterat surfbrädeställ i svart stål med 5 nivåer och svampmatta", 2446],
      ["Golvställ i rostfritt stål, 2-pack", 503011],
    ],
    "hemelektronik-tillbehor": [
      ["Racklåda 19 tum med lås, 2U, 3U eller 4U", 293],
      ["Tält för 3D-skrivare med ventilation och LED, grått", 499682],
      ["AIO-vattenkylare med två 120 mm-fläktar och temperaturskärm", 295],
      ["PC-chassi mid-tower med glassida och tre ARGB-fläktar på 120 mm", 296],
      ["Hopfällbart rattstativ i kolstål för racingspel", 8008],
      ["Takhögtalare 8 tum 100 W, 4-pack infällda för tak och vägg", 249],
      ["Projektorstativ på hjul med 2 fack, höjd 1160–1360 mm, 5 kg per fack", 5257],
      ["Projektorduk 60 tum med stativ, 16:9, 4K HD, höjdjusterbar", 395],
      ["Väska för studioutrustning med hjul, 90 liter, 100 × 38 × 32 cm", 6308],
      ["Väderstation med soldriven utegivare och 7,5 tums skärm", 1374],
      ["Hopfällbart DJ-bord, bordsskiva 820–1095 mm, höjd 460–850 mm, bär 81,6 kg", 4921],
      ["Motordriven TV-lyft för 26 till 60 tum, 800 mm slaglängd", 4458],
      ["Nedspänningsomvandlare 3000 VA, 220 V till 110 V", 505318],
      ["Kombinationsbox för solceller, 6 strängar, DC 500 V", 6807],
    ],
    "tradgardsskotsel-bevattning": [
      ["Kedjeharv för ATV och traktor, 1520 × 1240 mm", 5867],
      ["Manuell bladtrimmer 33 cm med vev, kupa och tre knivar", 3173],
      ["Gräsmatteutjämnare med rulle och vridbart skaft", 3388],
      ["Trädgårdsgaffel i stål med fem pinnar, total längd 1050 mm", 3071],
      ["Levande djurfälla 610 x 203 x 203 mm av galvaniserad järntråd", 2631],
      ["Manuell stångsåg av glasfiber med sax, 7,3 till 27 fot", 6967],
      ["Planteringsbord med skåp, hyllor och krokar i trä, 146 cm", 7184],
      ["Redskapshållare på hjul i stål för krattor, spadar och kvastar, 1050 mm bred", 3974],
      ["Rullande trädgårdsscooter med sits och förvaringslåda", 503756],
      ["Rännborste 40-pack, 36,6 meter lövskydd för hängrännor, 110 mm", 4544],
      ["Snökäppar glasfiber 30-pack, 121 cm – reflekterande plogkäppar för infart", 5362],
      ["Sopmaskin manuell med tre borstar och 68 cm sopbredd", 623],
      ["Trädgårdssäckar 2-pack, 160 liter – pop-up, vattenavvisande tyg med handtag", 5632],
      ["Väderstation 7-i-1 med Wi-Fi, soldriven sensor, 7 tum", 1374],
      ["Honungsslunga manuell för 2 och 4 ramar i rostfritt stål", 6991],
      ["Trädgårdsstöd i trä, 25 st, 1219,2 mm långa med vass spets", 499894],
      ["Planteringsborr för borrmaskin i flera storlekar, svart eller grön", 7537],
      ["Vattenpost för trädgården med spakhandtag, 1280 mm", 4718],
    ],
    "vard-labb": [
      ["Trinokulärt mikroskop med okularkamera, 40 till 5000 gånger", 158],
      ["Minicentrifug 7000 varv/min, 3013 xg med 2-i-1-rotor", 4336],
      ["Anatomimodeller, fyra delar med skelett, överkropp, hjärta och hjärna", 6490],
      ["Destillationssats i labbglas 32 delar – borosilikat med 24/40-slipningar", 4255],
      ["Behållare för flytande kväve, 20 liter", 4335],
      ["Labbvagn med två plan, två lådor och fyra hjul, vit PP-plast", 5171],
      ["Precisionsvåg för laboratorium, 5000 g, avläsning 0,01 g, 13 enheter", 1698],
      ["Sterilisator för nagelverktyg 2 liter, 300 W, upp till 220 °C med timer", 2975],
      ["Undersökningsbordspapper, 12 rullar, 45 cm x 61,5 m, vitt", 2907],
      ["Ögondusch för väggmontering i rostfritt stål, 12–18 l/min, 410 × 330 × 240 mm", 4527],
      ["Plastpallar 6-pack 500 x 305 x 100 mm, stapelbara i svart HDPE", 503011],
    ],
    "forvaring-organisering": [
      ["Rutnätspaneler för vägg, 3 st, 610 × 1828 mm, svart kolstål", 4244],
      ["Badrumspelare 170 cm med bambudörrar – 32 cm bred", 5938],
      ["Bokvagn på hjul 69,5 cm, tre justerbara hyllplan", 6182],
      ["Brandtålig dokumentlåda i silikonfiberglas, hopfällbar, 340 × 397 × 260 mm", 925],
      ["Förvaring under sängen på hjul, 2-pack, svart", 5631],
      ["Förvaringsställ på hjul för 3D-skrivare och 16 filamentspolar, kolstål och MDF", 499682],
      ["Förvaringstorn med lådor i plast, 2-pack", 7255],
      ["Hyllskenor i stål 923 mm, 6-pack, ljust silver", 7092],
      ["Rullande förvaringsställ med 22 behållare och sju nivåer, 355 x 900 x 1490 mm", 3974],
      ["Stolsfickor för klassrum, 24 st, med namnficka och tre fickor", 3561],
      ["Vattenkannahållare med fyra nivåer och hjul, 30 × 30 × 91 cm", 7118],
    ],
    "golv-golvverktyg": [
      ["Betonglättare, bensindriven, glättplatta 610 mm, 4 blad, 7 hk motor", 4132],
      ["Knäbrädor för betong i rostfritt stål, 70 x 20 cm, par", 1193],
      ["Knäskydd för arbete med gelkudde och förlängt skal, 1 par, svart/gul", 499961],
      ["Manuell kakelskärare i kolstål med två skärhjul", 2726],
      ["Vakuumsugkopp 203 mm, 2-pack, lyftkapacitet 180 kg", 503770],
      ["Golvunderlägg 3 mm med PE-film, 37,2 kvm, 2 rullar, blå", 2826],
      ["Mattskydd för husdjur i genomskinlig PVC, fyra storlekar", 3307],
      ["Tätskiktsband för skarvar och hörn, 128 mm x 30,02 m", 503744],
      ["Vägglister 3 set 58 x 143 och 58 x 58 cm vita", 7112],
      ["Duschkantsats med duschkar 1219 × 1219 mm", 4728],
    ],
    "solskydd-paviljonger": [
      ["Dörrtak 610 x 600 mm i rökgrå polykarbonat med vattenränna", 499907],
      ["Takduk till carport 3 x 6 m, grå", 720],
      ["Kupoltält 350 × 350 cm med öppna sidor", 716],
      ["Pop-up-tält med klara väggar för 2 till 4 personer, 183 cm", 1022],
      ["Presenning 6 × 4 m i grön PE med vattentät beläggning och 20 förstärkta öljetter", 4988],
      ["Solskyddsduk 90 % av HDPE med rostfria öljetter", 719],
    ],
    "cyklar-cykeltillbehor": [
      ["Cykelhandskar halvfinger – stötdämpad handflata, andas – WEST BIKING", 3246],
      ["Damcykel 26 tum rosa med 7 växlar och korg", 1026],
      ["Cykelglasögon med UV400 och polariserade linser – WEST BIKING", 3982],
      ["Cykelmekstativ i aluminium, 36 kg", 3428],
      ["Cykelväska med hårt skal, TSA-lås och hjul för 700C racercykel", 3558],
      ["Sparkcykel för ungdomar och vuxna med justerbart styre, fjädring och broms", 5879],
    ],
    "leksaker-spel": [
      ["Aktivitetsvägg hund med 12 lekar, barn 3 till 12 år", 4352],
      ["Barnlekstält med PVC-ram, blått rymdmotiv, 1200 × 1050 × 1270 mm", 6397],
      ["Mjuk lekplats med bollhav och 200 bollar, 15 delar, 3 till 6 år", 3207],
      ["Musikinstrument för barn i trä, åtta instrument, från 3 år", 3252],
      ["Sensoriskt bord för barn 3–6 år i trä, hopfällbart, med förvaringslådor", 7198],
      ["Vattenbana för barn med 39 delar, från 3 år", 6464],
      ["Babysitter med leksaksbåge, hopfällbar, 0 till 9 månader", 555],
      ["Klomaskin med gripare, ljuspanel och ljud, svart och lila", 3356],
    ],
    "vaxthus-odling": [
      ["Blomtrappa i trä med tre plan – 71 × 61 cm, A-formad ram", 6428],
      ["Rankbåge med nät för klätterväxter och grönsaker, grön, 182 × 183 cm", 703],
      ["Rankhjälp med odlingssäck, 2-pack, grönt stål, 180 cm", 499894],
      ["Odlingsskåp i trä 120 cm med tre uttagbara hyllplan", 693],
      ["Planteringsbord i granträ med hylla och skyddskanter – 80 × 40 × 84 cm", 7184],
      ["Upphöjt odlingsbord i tre nivåer, 120 × 120 cm", 721],
      ["Växttrimmer 370 mm för knoppar, elektrisk och manuell med skål", 3173],
      ["Stor presenning 609,6 x 914,4 cm, silver och brun, vattentät", 4988],
      ["Honungsslunga manuell 6 ramar rostfri", 6991],
    ],
    "tradgardsdekor-belysning": [
      ["Flaggstång 9,14 m i aluminium med markhylsa, svart", 7421],
      ["Herdekrokar med dubbla krokar i stål, 8-pack, 152,4, 193,0 eller 233,7 cm", 5632],
      ["Konstgjord murgrönsvägg på nät, 990 x 2490 mm", 6265],
      ["Konstgjord sten som döljer brunn och rör, grå", 6547],
      ["Utdragbart saxgaller i aluminium – 103,5 cm högt, för trädgård och balkong", 1788],
      ["Trästaket 2 paneler för att dölja utedel och soptunna", 502973],
      ["Utelampa för stolpe med skymningssensor, sockel E27, svart, fyra modeller", 7400],
      ["Vägglampa utomhus i retro-stil – E27, IP45, svart", 6073],
      ["Bubbelrörslampa 1200 mm med 16 färger, fiskar och fjärrkontroll", 4636],
      ["Handpump för brunn i gjutjärn, 6 m lyfthöjd", 500100],
      ["Trallplattor i akacia 10-pack – 31 × 31 cm, täcker 0,91 m²", 2826],
    ],
    "baby-smabarn": [
      ["Vespa GTS elscooter för barn 6 V — 18–36 månader", 2753],
      ["Gungsvan i plysch 57 cm med melodi", 3441],
      ["Bröstpumpsväska med kylpåse och vattentät matta, grå", 505366],
      ["Musikbord för baby med piano, DJ-skivspelare och 133 ljud – blått", 7198],
      ["Dragvagn för 4 barn med sele och sufflett, hopfällbar", 6379],
      ["Juniorsäng 140x70 med furuben – skyddsribbor, bär 80 kg", 6394],
      ["Sparkfyrhjuling för barn 18–36 månader – LED-ljus, musik och sitthöjd 29 cm", 2724],
      ["Uppblåsbara sängskydd för småbarn, 132 cm, 2-pack", 544],
      ["Stegpall barn med 2 steg – pall i trä för badrum och kök, från 3 år", 635],
      ["IMILAB Babyvakt & övervakningskamera – AI-detektering & mörkerseende", 541],
    ],
    "friluftsliv-resa": [
      ["Bärbar toalett med spolning och avtagbar avfallstank, 7,9 gallon", 503009],
      ["Hopfällbar bänk för 6 personer i 600D oxfordtyg, blå, 2400 x 450 x 820 mm", 1014],
      ["Metallsökare med vattentät sökspole, hörlurar och spade, 102 till 130 cm", 361],
      ["Rullande dansväska med klädställ, hjul och USB-uttag", 105],
      ["Vattentät utrustningsväska IP67 – 10/31/49 L med skumfoder", 502974],
      ["Hopfällbar transportvagn för festival och camping, 80 liter, svart", 126],
      ["Paracord 4 mm, 305 m svart nylonlina med 272 kg brottstyrka", 3053],
      ["Bilmarkis 270 grader med LED-belysning, 12 V eller USB", 499907],
    ],
    "hudvard-ansikte": [
      ["Sheetmask med snigel & kollagen – ansiktsmask 20-pack", 6262],
      ["Sminkborsteset med 34 borstar och förvaringsbox", 3025],
      ["Sminkkoffert med lås – professionell sminkförvaring i 4 lager", 6553],
      ["LED-ljusterapi för ansikte – PDT-lampa med 7 färger för hudvård", 2958],
      ["Minikyl 4 liter som kyler och värmer – handtag i konstläder", 686],
      ["Återfuktande hudvårdsset 5 delar – rengöring, toner, serum, ögonkräm och kräm", 567],
    ],
    "kropp-valbefinnande": [
      ["Bärbar stencilskrivare för tatuering med Bluetooth och batteri", 4326],
      ["Duschpall rund Ø32,5 cm – 8 höjdlägen från 34,8 cm", 7243],
      ["Ergonomisk sittdyna i memoryskum – urtag för svanskotan, 44 × 39 × 13 cm", 4453],
      ["Ljusterapilampa 10 000 lux med 3 färgtemperaturer, 5 ljusstyrkor och timer", 500087],
      ["Nagelfräs uppladdningsbar 40 000 varv/min, 2600 mAh, LCD och 6 bits", 7490],
      ["Rollator med fjädring och sits – hopfällbar, 4 hjul, 136 kg", 5166],
    ],
    "badrum-hemtextil": [
      ["Duschpall 39,5–56,5 cm i aluminium – 135 kg", 7243],
      ["Nischvagn badrum 16 cm på hjul", 6986],
      ["Toalettförhöjning med armstöd – höjer sitthöjden 9 cm, för rund toalett", 1865],
      ["Toalettpall i bambu, hopfällbar – U-formad ovansida, halkfria spår, bär 130 kg", 2691],
      ["Tyngdtäcke 11,5 kg i bomull, 2032 x 2210 mm, grått", 1985],
      ["Vita rektangulära dukar i polyester, 6 st, 1524 x 2591 mm", 4143],
      ["Kommersiell handtork i rostfritt stål, 1800 W, varmluft och infraröd sensor", 5141],
      ["Tvättkorg i bambu med lock och uttagbar tvättpåse – luftiga ribbor, 60 cm hög", 634],
    ],
    "har-rakning": [
      ["Frisörväska med lås – stor verktygslåda för barberare, svart", 6553],
      ["IPL hårborttagning för hemmabruk, 999 000 blixtar för ansikte och kropp", 7199],
      ["Sminkväska aluminium med lås och spegel – 3 nivåer, svart", 108],
      ["Torkhuv på stativ – 1180 W, timer 60 min och höjd 115–165 cm", 490],
    ],
    "palsvard-skotsel": [
      ["Kliborste för nötkreatur och hästar, 43 cm, grön och blå", 6991],
    ],
    "sangar-sovrum": [
      ["Boxspringbas i stål för queen size madrass, 2010 x 1510 x 102 mm", 2720],
    ],
  };
  for (const [slug, varor] of Object.entries(fall)) {
    it(slug, () => {
      for (const [namn, id] of varor) assert.equal(djupareKategori(slug, namn), id, namn);
    });
  }

  it("grannarna behåller sin nod", () => {
    // Sortsidans egen nod gäller: reglerna får inte hinna före den.
    assert.equal(djupareKategori("butik-evenemang-trafik", "Kabelramp och farthinder i gummi, två delar, 1000 mm"), undefined);
    assert.equal(djupareKategori("kontorstillbehor", "Arkivskåp i stål med fyra lådor och lås, hängmappar i A4"), undefined);
    // En grill med galler är en grill. Ett galler för sig är ett tillbehör.
    assert.equal(djupareKategori("grill-utekok", "Kolgrill på vagn med två grillgaller och sidohylla i furu – 99,5 × 58 × 82 cm"), 2985);
    // Cykelkläderna stannar utanför klädnoderna, men handsken har en egen nod under cykling.
    assert.equal(djupareKategori("cyklar-cykeltillbehor", "Cykeltröja med fickor"), undefined);
  });
});

describe("DJUPARE_KATEGORIER: reglerna går att lita på", () => {
  it("en standardnod (utan ord) står sist i sin lista", () => {
    for (const [slug, regler] of Object.entries(DJUPARE_KATEGORIER)) {
      regler.forEach((r, i) => {
        if (r.ord === null) assert.equal(i, regler.length - 1, `${slug}: standardnoden står inte sist`);
      });
    }
  });

  it("samma id har alltid samma namn i taxonomin", () => {
    const namn = new Map<number, string>();
    for (const [slug, regler] of Object.entries(DJUPARE_KATEGORIER)) {
      for (const r of regler) {
        if (r.id === null) continue;
        const forut = namn.get(r.id);
        if (forut) assert.equal(r.namn, forut, `${slug}: id ${r.id}`);
        else namn.set(r.id, r.namn);
      }
    }
  });

  it("varje nod är minst tre nivåer djup, utom de få löv som är grundare", () => {
    // Googles taxonomi har inget djupare under de här: Sofas, Futons,
    // Ottomans, Room Dividers, Outdoor Play Equipment, Suitcases, Backpacks,
    // Janitorial Carts & Caddies, Forestry & Logging, Garment Bags, Cosmetic &
    // Toiletry Bags, Train Cases och Dry Boxes.
    const grundaLov = new Set([460, 450, 458, 4163, 1249, 107, 100, 500086, 1827, 105, 108, 6553, 502974]);
    // Rätt gren men ingen djupare nod som stämmer för varan: kundkorgar (Retail),
    // aluminiumprofiler (Building Materials), ritningsställ (Filing & Organization),
    // sandsäckar (Flood, Fire & Gas Safety), grävmaskinstummar (Heavy Machinery)
    // och klomaskiner (Arcade Equipment). Utan dem stod varorna på översta nivån.
    for (const id of [138, 115, 923, 1679, 1795, 3356]) grundaLov.add(id);
    for (const [slug, regler] of Object.entries(DJUPARE_KATEGORIER)) {
      for (const r of regler) {
        if (r.id === null) continue;
        const djup = r.namn.split(" > ").length;
        if (!grundaLov.has(r.id)) assert.ok(djup >= 3, `${slug}: ${r.id} ${r.namn} har ${djup} nivåer`);
      }
    }
  });
});
