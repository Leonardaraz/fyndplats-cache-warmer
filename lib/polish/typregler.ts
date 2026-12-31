// Vilken SORTSSIDA en vara hör till, ur varans namn (runda S20, 2026-12-30).
//
// Butiken har tre nivåer: avdelning › samling › sort. "Möbler › Skrivbord › Höj- &
// sänkbara skrivbord". Sorten är en vanlig underkategori i Wix, och samlingen
// ligger bredvid den (headless-site lib/typsidor.ts). De 88 sidorna fylldes med
// samma regler som står här, räknade på alla 15 354 varor.
//
// ☠️ VARFÖR REGLERNA BOR I MOTORN. En vara som publiceras efter rundan hamnar bara
// på sin sortssida om någon kommer ihåg att koppla den, och en regel man måste
// komma ihåg glöms bort. Kategoristeget i poleringen (lib/polish/typkategori.ts)
// stoppar därför planen när sorten saknas. Passar regeln inte en enskild vara
// skrivs den i kategori-undantag.tsv med ett skäl.
//
// REGELN. `ord` prövas mot namnets huvudfras (det som står före den första
// prepositionen, tankstrecket eller kommat), `inte` mot hela namnet, och `hela` är
// de få sorter som står längre bak i namnet. `samling` är sidan som minst 85 % av
// sortens varor också ligger i. Den krävs med, för brödsmulan visar samlingen bara
// när varan ligger där, och samlingens sida behåller då sina länkar.
//
// En ny sortssida får en rad här, en rad i butikens lib/typsidor.ts och en plan i
// tools/polish-assets/<runda>/ (docs/claude/51-kategoristrukturen.md).

export interface Typregel {
  kategori: string;
  avdelning: string;
  samling?: string;
  ord: RegExp;
  inte?: RegExp;
  hela?: RegExp;
}

export const TYPREGLER: readonly Typregel[] = [
  // Möbler
  { kategori: "Barstolar", avdelning: "Möbler", samling: "Matbord & stolar", ord: /barstol|barpall/, inte: /bardisk|matgrupp|barbord|barnsto/ },
  { kategori: "Matstolar & köksstolar", avdelning: "Möbler", samling: "Matbord & stolar", ord: /matstol|köksstol|matsalsstol|friswingstol|karmstol|(?<![a-zåäöéü0-9])stolar(?![a-zåäöéü0-9])|trästol/, inte: /barn|kontor|utomhus|trädgård|camping|bankett|överdrag|altan|uteplats|barstol|strand|sol/ },
  { kategori: "Bäddsoffor", avdelning: "Möbler", samling: "Soffor & bäddsoffor", ord: /bäddsoff|sofabädd|hörnbädds/, inte: /barn/, hela: /^hörnsoffa .*bäddfunktion|^u-soffa med bäddfunktion/ },
  { kategori: "Hörnsoffor", avdelning: "Möbler", samling: "Soffor & bäddsoffor", ord: /hörnsoffa|u-soffa|hörnbäddsoffa|divansoff/, inte: /barn|trädgård|utomhus/ },
  { kategori: "Sittbänkar & förvaringsbänkar", avdelning: "Möbler", ord: /sittbänk|förvaringsbänk|sängbänk|hallbänk|ottomanbänk|manchesterbänk|bäddbänk|matbänk|klädd bänk|förvaringskista/, inte: /utomhus|trädgård|altan|barn|pe-rotting|uteplats|balkong|skor / },
  { kategori: "Höj- & sänkbara skrivbord", avdelning: "Möbler", samling: "Skrivbord", ord: /ståbord|skrivbordsram|skrivbordsstativ|stående skrivbord|laptopbord|elskrivbord|höj- och sänkbart skrivbord|höj- och sänkbar skrivbords|höj och sänkbart skrivbords/, inte: /barn/, hela: /höj- och sänkbart (el|hörn)?skrivbord|elektriskt skrivbord|skrivbord.*höj- och sänkbart 7|sitt- och ståbord/ },
  { kategori: "Skohyllor & skoställ", avdelning: "Möbler", samling: "Skoskåp & skobänkar", ord: /skohyll|skoställ|skoboxar|skolådor|skoförvaring/ },
  { kategori: "Bordsben", avdelning: "Möbler", ord: /bordsben|hårnålsben|skrivbordsben/ },
  { kategori: "Hurtsar & arkivskåp", avdelning: "Möbler", samling: "Kontorstillbehör", ord: /hurts|arkivskåp|arkivlåda|rullcontainer/, inte: /barn/ },
  { kategori: "Arbetsstolar & sadelstolar", avdelning: "Möbler", ord: /sadelstol|sadelpall|ritstol|arbetspall|arbetsstol|rullpall|pendelpall|salongspall|ståpall|frisörpall|verkstadspall/ },
  // Hem & Inredning
  { kategori: "Taklampor", avdelning: "Hem & Inredning", samling: "Belysning", ord: /taklamp|pendellamp|hänglamp|led-pendel/ },
  { kategori: "Bordslampor", avdelning: "Hem & Inredning", samling: "Belysning", ord: /bordslamp/ },
  { kategori: "Takfläktar", avdelning: "Hem & Inredning", ord: /takfläkt/, inte: /husbil|solcells/ },
  { kategori: "Förvaringslådor", avdelning: "Hem & Inredning", ord: /förvaringslåd|förvaringskorg|förvaringskärl|förvaringsbackar/, inte: /pool|graderade|uteplats|underrede|baksätet|spaljé|utomhusförvaring|990 x 330|foder|hundmat/ },
  { kategori: "Smyckeskrin & smyckesskåp", avdelning: "Hem & Inredning", ord: /smyckeskrin|smyckesskåp|klocklåda|klockuppdragare/ },
  { kategori: "Medicinskåp", avdelning: "Hem & Inredning", samling: "Badrumsskåp", ord: /medicinskåp|förbandsskåp/ },
  { kategori: "Shoppingvagnar", avdelning: "Hem & Inredning", ord: /kundvagn|shoppingvagn/, inte: /barn|leksak/, hela: /trappklättrande shoppingvagn/ },
  { kategori: "Torkställningar", avdelning: "Hem & Inredning", samling: "Tvätt & städ", ord: /torkställ|torkvagn|torktorn|vingtorkst/ },
  { kategori: "Gardinstänger & gardinskenor", avdelning: "Hem & Inredning", samling: "Badrum & Hemtextil", ord: /gardinstång|gardinskena|panelgardin/, inte: /rumsavdelare/ },
  // Kök & Husgeråd
  { kategori: "Pizzaugnar", avdelning: "Kök & Husgeråd", ord: /pizzaugn/ },
  { kategori: "Köksskåp & skafferiskåp", avdelning: "Kök & Husgeråd", ord: /köksskåp|skafferiskåp|mikrovågsskåp|mikrovågsugnsskåp|köksbuff|köksskänk/, inte: /papperskorg/ },
  { kategori: "Vattenfilter", avdelning: "Kök & Husgeråd", ord: /vattenfilter|gravitationsfilter|vattendestillator|reservfilter|filterpatron|sedimentfilterpatron|uv-vattenrenare|kalkfilter|ersättningsfilter/, inte: /pool|dammsug|luft|akvari|fritös|ozon|strumpa|kanalfläkt/ },
  { kategori: "Slushmaskiner", avdelning: "Kök & Husgeråd", samling: "Glass-, is- & dessertmaskiner", ord: /slush/ },
  // Trädgård & Utemöbler
  { kategori: "Balkongmöbler", avdelning: "Trädgård & Utemöbler", samling: "Utemöbler", ord: /balkong(set|bord|grupp|möbl)|bistro(set|bord)|cafégrupp|cafébord|caféset/, inte: /barn|växt|odling/ },
  { kategori: "Utesoffor & loungegrupper", avdelning: "Trädgård & Utemöbler", samling: "Utemöbler", ord: /lounge(grupp|set|soff)|hörnlounge|utesoff|trädgårdssoff|soffgrupp|hörnsoffgrupp|sittgrupp i (svart stål|polyrotting)|utegrupp i (förzinkat|metall)/, inte: /barn|matbord/ },
  { kategori: "Trädgårdsbänkar", avdelning: "Trädgård & Utemöbler", samling: "Utemöbler", ord: /trädgårdsbänk|parkbänk|utomhusbänk|metallbänk|glidbänk/, inte: /läktar|barn/ },
  { kategori: "Dynboxar & förvaringsboxar", avdelning: "Trädgård & Utemöbler", ord: /dynbox|förvaringsbox|trädgårdsbox|utomhusförvaringslåda|förvaringslåda för uteplatsen|förvaringsbänk för utomhus/, inte: /barn|bil|flak/, hela: /^förvaringsbänk.*(utomhus|pe-rotting|uteplats)/ },
  { kategori: "Kolgrillar", avdelning: "Trädgård & Utemöbler", samling: "Grill & Utekök", ord: /kolgrill|klotgrill|kamadogrill|kolrök|kombigrill|rotisseri|lägereldsgrill/, inte: /överdrag|sats|elektrisk rotisserigrill/ },
  { kategori: "Markduk & ogräsduk", avdelning: "Trädgård & Utemöbler", samling: "Trädgårdsanläggning & konstgräs", ord: /ogräs(duk|barriär|spärr)|markduk|geotextil/ },
  { kategori: "Rabattkanter", avdelning: "Trädgård & Utemöbler", samling: "Trädgårdsanläggning & konstgräs", ord: /rabattkant|kantlist|landskapskant|trädgårdskant|gräskant|stålkantlist/, inte: /garage/ },
  { kategori: "Blomlådor & balkonglådor", avdelning: "Trädgård & Utemöbler", ord: /blomlåd|balkonglåd|planteringslåd|blomkruk|växtkruk|urnkruk|planteringskärl|(?<![a-zåäöéü0-9])urnor/ },
  { kategori: "Slangvindor", avdelning: "Trädgård & Utemöbler", samling: "Trädgårdsskötsel & Bevattning", ord: /slangvind|slangvagn|slangupprull/, inte: /bränsle|diesel|tryckluft|luftslang|högtryck|psi/ },
  { kategori: "Komposter", avdelning: "Trädgård & Utemöbler", samling: "Trädgårdsskötsel & Bevattning", ord: /kompost(?!gaffel|sprid|kvarn)|rullkompost|maskkompost/ },
  { kategori: "Poolpumpar & poolfilter", avdelning: "Trädgård & Utemöbler", samling: "Pool & spa", ord: /poolpump|sandfilter|patronfilter|poolfilter|filterbollar|poolvärmepump/ },
  { kategori: "Bastu & bastuaggregat", avdelning: "Trädgård & Utemöbler", samling: "Pool & spa", ord: /bastu/, inte: /vedspis|ånggenerator/ },
  { kategori: "Fågelmatare & fladdermusholkar", avdelning: "Trädgård & Utemöbler", ord: /fågelmat|fågelholk|fladdermus|fågelbad|fågelbord/ },
  { kategori: "Hönsnät & stängsel", avdelning: "Trädgård & Utemöbler", samling: "Staket & grindar", ord: /hönsnät|trådnät|stängsel|metallnät|kedjelänk|plastnät|nätstaket|elband/, inte: /murgrön|silt|insynsskydd/ },
  { kategori: "Solcellslampor", avdelning: "Trädgård & Utemöbler", samling: "Trädgårdsdekor & Belysning", ord: /solcells(lamp|lykt|gat)|gatubelysning|solcellslyktor/ },
  { kategori: "Växtlampor & inomhusodling", avdelning: "Trädgård & Utemöbler", samling: "Växthus & Odling", ord: /växtlamp|odlingstält|odlingslampa|hydropon/, hela: /växthylla med odlingslamp|inomhusväxthus med (växt|odlings)lamp/ },
  // Bygg & Renovering
  { kategori: "Ledstänger & trappräcken", avdelning: "Bygg & Renovering", samling: "Trall & räcken", ord: /ledst[åä]ng|trappräcke|trappledst|smidesjärnsräcke/, inte: /spa och badtunna|pool/ },
  { kategori: "Handfat & tvättställ", avdelning: "Bygg & Renovering", ord: /handfat/, inte: /blandare|handfatskran|skåp|mobilt/ },
  { kategori: "Blandare & kranar", avdelning: "Bygg & Renovering", ord: /blandare|handfatskran|sensorkran|duschkranventil|förspolningskran/, inte: /köttbland|degbland|storköksbland|cement|betong/ },
  { kategori: "Duschset & takduschar", avdelning: "Bygg & Renovering", samling: "Badrumsrenovering", ord: /duschset|duschpanel|takdusch|duschsystem/ },
  { kategori: "Duschväggar & duschdörrar", avdelning: "Bygg & Renovering", samling: "Badrumsrenovering", ord: /duschdörr|duschvägg|badkarsvägg|badkarsdörr/, hela: /skjutdörr till badkar/ },
  { kategori: "Skjutdörrar & skjutdörrsbeslag", avdelning: "Bygg & Renovering", samling: "Dörrar & dörrbeslag", ord: /skjutdörr|bypass|fickdörr/, inte: /grind|badkar|dusch|lucka|badrumsskåp|sideboard|skänk|garderob/, hela: /^beslagsats för .*skjutdörr|^skena för skjutdörr/ },
  { kategori: "Kodlås & dörrlås", avdelning: "Bygg & Renovering", samling: "Dörrar & dörrbeslag", ord: /kodlås|dörrlås|cylinderlås/ },
  // Barn & Familj
  { kategori: "Barngrindar", avdelning: "Barn & Familj", samling: "Baby & Småbarn", ord: /barngrind|babygrind|trappgrind/, inte: /nätfyllning och självstängande/ },
  { kategori: "Barnbord & barnskrivbord", avdelning: "Barn & Familj", samling: "Barnmöbler", ord: /barnbord|barnskrivbord(?!sstol)|barnsittgrupp|montessoribord|pysselbord/, hela: /^skrivbord för (skol)?barn/ },
  { kategori: "Barnfåtöljer & barnsoffor", avdelning: "Barn & Familj", samling: "Barnmöbler", ord: /barnfåtölj|barnsoff|leksoff/ },
  { kategori: "Leksaksförvaring & barnbokhyllor", avdelning: "Barn & Familj", samling: "Barnmöbler", ord: /leksaks(hyll|förvar|låda|kista)|barnbokhyll|montessori(hyll|bokhyll|skåp)|barnhyll|barnförvar/, hela: /^bokhylla.*barn|^hörnhylla för barn|^kubhylla för barn|^bokhylla i (hus|björn)form/ },
  { kategori: "Balanscyklar & trehjulingar", avdelning: "Barn & Familj", samling: "Baby & Småbarn", ord: /balanscyk|springcyk|trehjuling|barntrehjul/, inte: /eldriven/ },
  { kategori: "Klätterställningar", avdelning: "Barn & Familj", ord: /klätter(ställ|kupol|set|gym|båge|block)|ribbstol|pikler/, inte: /katt|växt/ },
  { kategori: "Lekstugor & lektält", avdelning: "Barn & Familj", ord: /lekstug|lekhus|lektält|tipi/, inte: /katt|hund/ },
  { kategori: "Hoppborgar", avdelning: "Barn & Familj", samling: "Utelek & Spel", ord: /hoppborg/ },
  // Husdjur
  { kategori: "Fågelburar", avdelning: "Husdjur", ord: /fågelbur|fågelställ/, hela: /lekställning för papegojor/ },
  { kategori: "Kattluckor & hundluckor", avdelning: "Husdjur", samling: "Lek & Tillbehör för husdjur", ord: /hundluck|kattluck|husdjursluck/, inte: /höns/ },
  // Sport & Fritid
  { kategori: "Viktvästar", avdelning: "Sport & Fritid", samling: "Träning & Gym", ord: /viktväst/ },
  { kategori: "Hemmagym & kraftstationer", avdelning: "Sport & Fritid", samling: "Träning & Gym", ord: /kraftstation|hemmagym|multigym|gymstation|power (cage|rack|tower)|smithmaskin|kabelmaskin|kabelcross|latsdrag|pulldown|squatställ|squat-maskin|knäböj|chinsställ|dipställ|dipsställ|benpress|benträningsmaskin|bröst(flyg|press)smaskin|fly-maskin|curlmaskin|vadmaskin/ },
  { kategori: "Roddmaskiner", avdelning: "Sport & Fritid", samling: "Träning & Gym", ord: /rodd/ },
  { kategori: "Pilates & yoga", avdelning: "Sport & Fritid", samling: "Träning & Gym", ord: /pilates|yoga/, inte: /byxor|linne|legging/ },
  { kategori: "Träningsmattor & gymgolv", avdelning: "Sport & Fritid", samling: "Träning & Gym", ord: /gymnastikmatt|träningsmatt|gymmatt|gymgolv|pusselträningsmatt|pusselmatt|brottningsmatt|yogamatt/ },
  { kategori: "Darttavlor", avdelning: "Sport & Fritid", samling: "Spel & bordsspel", ord: /darttavl/, inte: /fotboll/ },
  { kategori: "Biljardbord & spelbord", avdelning: "Sport & Fritid", samling: "Spel & bordsspel", ord: /biljard|snooker|pingisbord|bordtennis|airhockey|fotbollsbord|bordsfotboll|spelbord|shuffleboard|bordshockey|pokerbord|mahjong/ },
  { kategori: "Cykelvagnar & cykelkärror", avdelning: "Sport & Fritid", samling: "Cyklar & cykeltillbehör", ord: /cykelkärr|cykelvagn/, inte: /hund|husdjur/ },
  { kategori: "Cykelställ", avdelning: "Sport & Fritid", samling: "Cyklar & cykeltillbehör", ord: /(?<!motor)cykelställ|(?<!motor)cykelhåll|(?<!motor)cykellyft|golvställ för cykel/, inte: /motorcykel/ },
  { kategori: "Kylboxar & bilkylskåp", avdelning: "Sport & Fritid", samling: "Camping & kylboxar", ord: /kylbox|bilkyl|kompressorkyl|kylryggsäck|kylväska|islåda|kylvagn/ },
  { kategori: "Campingstolar & campingbord", avdelning: "Sport & Fritid", samling: "Camping & kylboxar", ord: /camping(stol|bord|köksbord)|picknickbord/, inte: /barn|ölpong/ },
  { kategori: "Basketkorgar", avdelning: "Sport & Fritid", samling: "Bollsport", ord: /basket(korg|ställ)/ },
  { kategori: "Musikinstrument", avdelning: "Sport & Fritid", samling: "Hobby & musik", ord: /piano(?!bänk|pall)|gitarr|klockspel|handpan|cajon|cymbal|ståltungtrumma|xylofon|trumset|keyboard|saxofon|violin|virveltrumma|cello|trumväsk/, inte: /barn|stentrumla|småbarn/ },
  // Verktyg & Maskiner
  { kategori: "Hylsnyckelsatser & verktygssatser", avdelning: "Verktyg & Maskiner", samling: "Handverktyg", ord: /hylsnyckel|krafthyls|slaghyls|spärrnyckel|verktygssats|hylssats|insexbits|kombinationsnyckel|mutterdragarsats|kråkfot|crowfoot|u-ringnycklar/, inte: /spännhyls|lager|däck|nitmutter|svarv|öljett|servopump|hjulnav|bromsrör|läder|spindelmutter/ },
  { kategori: "Momentnycklar", avdelning: "Verktyg & Maskiner", samling: "Handverktyg", ord: /moment(nyckel|skruv|multipl)/ },
  { kategori: "Vattenpass & lasrar", avdelning: "Verktyg & Maskiner", samling: "Handverktyg", ord: /rotationslaser|lasernivå|krysslaser|korslinje|punktlaser|vattenpass|laserstativ/ },
  { kategori: "Skruvstäd & städ", avdelning: "Verktyg & Maskiner", samling: "Handverktyg", ord: /skruvstäd|skruvstycke|(?<![a-zåäöéü0-9])städ(?![a-zåäöéü0-9])|enkelhornsstäd|hornstäd|smedsstäd|stålstäd/, inte: /för rör|rörskruv|rör på/ },
  { kategori: "Säckkärror & transportvagnar", avdelning: "Verktyg & Maskiner", samling: "Lyft & transport", ord: /säckkärr|sackkärr|säckvagn|plattformsvagn|trappvagn|skjutvagn|handkärr|handtruck|gipsvagn|panelvagn|möbeldolly|möbelvagn|transportvagn/, inte: /barn|trädgård|festival|nätsidor|shoppingvagn/ },
  { kategori: "Telfrar & lyftblock", avdelning: "Verktyg & Maskiner", samling: "Lyft & transport", ord: /telfer|lyftblock|talja|lyftanordning|balkvagn|spaklyft/, hela: /elektrisk lyftvinsch|^(bärbar )?elvinsch (230 v|250 kg|499 kg|1000 kg)|^löpvagn för lyftblock/ },
  { kategori: "Lyftbord & pallyftare", avdelning: "Verktyg & Maskiner", samling: "Lyft & transport", ord: /lyftbord|palltruck|pallstaplare|staplare/, inte: /motorcykel/ },
  { kategori: "Inspektionskameror & endoskop", avdelning: "Verktyg & Maskiner", ord: /endoskop|inspektionskamera|avloppskamera|rörinspektion/ },
  // Bil & Garage
  { kategori: "Spännband & lastsäkring", avdelning: "Bil & Garage", samling: "Bil & släp", ord: /spännband|spärrband|spärr?rem|surrning|kedjebindare|kedjespänn|spärrspänn|e-spår|e-track|transportkedja|transportkätting/, inte: /motorcykellyft/ },
  { kategori: "Bensindunkar & bränsletankar", avdelning: "Bil & Garage", ord: /bensindunk|bränsle(tank|dunk|vagn|behåll)|dieseltank|säkerhetsdunk|dieselvagn|dieselcaddy|bensintank|båtbränsletank/ },
  { kategori: "Elbilsladdare & laddkablar", avdelning: "Bil & Garage", samling: "Elbilsladdning & solenergi", ord: /elbilsladd|laddbox|laddstation|laddkabel/, inte: /elstängsel|solcell/, hela: /typ 2.*(kw|elbil|16 a|32 a)/ },
  { kategori: "Bilstereo & subwoofers", avdelning: "Bil & Garage", samling: "Biltillbehör", ord: /subwoofer|bilförstärk|carplay/, hela: /carplay/ },
  { kategori: "MC-lyftar & mc-tillbehör", avdelning: "Bil & Garage", ord: /motorcykel(lyft|ställ|stöd|stativ|toppbox|väska|domkraft|chock|skärm|skydd)|mc-lyft|sadelväsk|paddockstöd|depåstöd/, inte: /barn|leksak|byggsats|cykel wild|dubbel cykel/, hela: /lyftbord för motorcykel|toppbox.*motorcykel|baksätesväska för motorcykel|bakväska.*motorcykel|sidoväskor.*motorcykel/ },
  { kategori: "Lagerhyllor & garagehyllor", avdelning: "Bil & Garage", samling: "Garageinredning", ord: /garagehyll|lagerhyll|förvaringshyll/, inte: /badrum|barn|kök|tvättmaskin|skafferi|dörr|ved/ },
  { kategori: "Arbetsbänkar", avdelning: "Bil & Garage", samling: "Garageinredning", ord: /arbetsbänk|verkstadsbänk/, inte: /barn|rostfri/, hela: /^höj- och sänkbar arbetsbänk/ },
  // Sport & Fritid
  { kategori: "Kajak & SUP", avdelning: "Sport & Fritid", samling: "Båt & vattensport", ord: /kajak|paddleboard|paddelbräda|stand up/, inte: /lastbilsställ|bogser/, hela: /kajakställ/ },
  // Bygg & Renovering
  { kategori: "Akustikpaneler & väggpaneler", avdelning: "Bygg & Renovering", samling: "Byggmaterial & byggverktyg", ord: /väggpanel|akustikpanel|akustiska|lamellpanel|skumpanel/, inte: /garage|spegel|lådor|skrivbordsskärm|förvaringssystem|entréset/ },
  // Möbler
  { kategori: "Whiteboards & anslagstavlor", avdelning: "Möbler", samling: "Kontorstillbehör", ord: /whiteboard|anslagstavla|griffeltavla|korktavla|kombinationstavla|glastavla/, inte: /barn|lekstuga|staffli|montessori|rutsch|lekbord/ },
  // Företag & Proffs
  { kategori: "Kabelskydd", avdelning: "Företag & Proffs", samling: "Butik, evenemang & trafik", ord: /kabelskydd|kabelramp|kabelbro/ },
]

/**
 * Kategorier som runda S20 löste upp, och vart varorna ska i stället. Wix behåller
 * dem som dolda, så namnet går att slå upp, men ingen kund ser sidan.
 */
export const UPPLOSTA: Readonly<Record<string, string>> = {
  "Verktyg & Hemmafix": "välj varans egen sida, till exempel Handverktyg, Elverktyg eller Verktygstillbehör",
  "Bil & Cykel": "välj Cyklar & cykeltillbehör",
};

const SLUT =
  /(?<![\p{L}\p{N}_])(?:med|för|i|på|till|och|av|utan|från|under|över|mot|vid|som|samt|inklusive|inkl|per|eller|ur|åt|plus|om)(?![\p{L}\p{N}_])/iu;

/** Namnets huvudfras i gemener: "Barstol i sammet med ryggstöd" → "barstol". */
export function typfras(namn: string): string {
  const s = ` ${namn.trim()} `.replace(/[–—]| - /g, " | ").split(/[|,(:;+]/)[0];
  const m = SLUT.exec(s);
  return (m && m.index > 2 ? s.slice(0, m.index) : s).trim().toLowerCase();
}

/** Reglerna som träffar namnet, och ordet som gjorde det. */
export function typtraffar(namn: string): { regel: Typregel; ord: string }[] {
  const fras = typfras(namn);
  const hela = namn.toLowerCase();
  const ut: { regel: Typregel; ord: string }[] = [];
  for (const regel of TYPREGLER) {
    const m = regel.ord.exec(fras) ?? regel.hela?.exec(hela);
    if (m && !regel.inte?.test(hela)) ut.push({ regel, ord: m[0].trim() });
  }
  return ut;
}
