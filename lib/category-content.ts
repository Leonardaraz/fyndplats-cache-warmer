// lib/category-content.ts
// Redaktionellt innehåll (intro-text + FAQ) per KATEGORI, för att ge
// /kategori/<slug>-sidorna riktig brödtext och long-tail-SEO i stället för
// bara en produktlistning (audit 2026-06-24, "tunn kategoritext").
//
// UTÖKAD 2026-08-12: tidigare hade bara de 9 huvudkategorierna innehåll — de
// 27 underkategorierna renderade noll ord egen text och såg för Google ut som
// varianter av /alla-produkter. Nu har alla 36 live-kategorier innehåll, och
// gaten på `parentId === null` är borttagen i page.tsx: KARTAN är gaten, så en
// kategori får text exakt när den fått en post här.
//
// NYCKEL = exakt live-SLUG (verifierat mot www.fyndplats.se/sitemap.xml),
// INTE namn — slugs är stabila och unika, så ingen åäö-/"&"-matchning kan slå fel.
// REA/Populära och okända kategorier saknas medvetet → inget block (oförändrat).
// En kategori som ännu inte är live (t.ex. Mode efter Kina-utfasningen) renderar
// inget förrän den får ≥1 synlig produkt och sidan slutar redirecta — då dyker
// innehållet upp automatiskt (self-revive-vänligt).
//
// SANNINGSKRAV: texterna beskriver det sortiment som FAKTISKT ligger i kategorin
// (avstämt mot live-sidorna 2026-08-12). Skriv aldrig om produkttyper vi inte
// säljer — det ger besvikna besökare och studsar som Google mäter.
//
// Innehållet är medvetet UNIKT per kategori (egen P1/P2 + egna frågor) för att
// undvika duplicerad boilerplate; de gemensamma trygghets-/fraktfakta är
// omformulerade per kategori. Alla påståenden är sanna för Fyndplats: EU-lager
// med 3–6 arbetsdagars leverans, fri frakt över 499 kr, Klarna, 30 dagars öppet
// köp, svensk kundtjänst som svarar inom 24 h på vardagar.

export type CategoryContent = {
  intro: string[]; // stycken (~150–200 ord totalt)
  faq: { q: string; a: string }[]; // 3 frågor per kategori
};

export const CATEGORY_CONTENT: Record<string, CategoryContent> = {

  "hem-inredning": {
    intro: [
      "Hem & Inredning samlar det som ger hemmet ljus, ordning och värme. Avdelningen har sex grupper: Inredning, Belysning, Förvaring, Badrum & tvätt, Värme och Teknik i hemmet. Soffor, bord, sängar och andra möbler finns i avdelningen Möbler.",
      "Under Inredning finns Dekoration & prydnad med väggdekor och växtställ, Konstväxter i kruka för inne och ute, Speglar för hallen, sovrummet och vardagsrummet, Mattor för golvet och entrén och Gardinstänger & gardinskenor. Belysning samlar alla lampor, och Taklampor, Bordslampor, Golvlampor och Takfläktar har egna sidor. Under Förvaring finns Förvaring & organisering med skåp, hyllor och hurtsar, Förvaringslådor, Smyckeskrin & smyckesskåp, Kassaskåp och Shoppingvagnar.",
      "Badrum & tvätt består av Badrumsskåp, Medicinskåp, Badrumsspeglar, Badrum & hemtextil med duschpallar och handduksvärmare, Tvättkorgar, Torkställningar och Tvätt & städ med torktumlare, städvagnar och mopphinkar. Under Värme finns Elkaminer, Värmefläktar, Gnistskydd för den öppna spisen och Elementskydd som döljer elementet och ger en hylla ovanpå. Teknik i hemmet har Smart hem & säkerhet med hemlarm och övervakningskameror, Hemelektronik & tillbehör med TV-lyftar och rattställ, Projektordukar och Hushållsapparater som klädångare och fönsterputsrobotar.",
      "Mät platsen innan du beställer. En spegel eller ett badrumsskåp ska passa väggen, ett elementskydd elementet och ett gnistskydd spisens öppning. För lampor är sockeln och färgtemperaturen det som avgör ljuset. Mått, material och teknisk data står i varje produktbeskrivning.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Var hittar jag möblerna?",
        a: "Soffor, fåtöljer, bord, sängar, byråer och bokhyllor ligger i avdelningen Möbler, ordnade efter rum. Här i Hem & Inredning finns det som kompletterar dem, som lampor, speglar, förvaring, textilier och värme.",
      },
      {
        q: "Hur väljer jag rätt ljus?",
        a: "Titta på färgtemperaturen i kelvin: ett lägre tal ger varmt, gulaktigt ljus och ett högre ger kallt, vitt ljus. Flera lampor är dimbara eller går att ställa i olika ljusfärger med fjärrkontroll. Kontrollera också vilken sockel lampan har och om ljuskällan ingår.",
      },
      {
        q: "Hur väljer jag värmare till ett rum?",
        a: "En elkamin ger flameffekt och värme, och de flesta går att köra som ren flameffekt utan värme. En värmefläkt eller väggvärmare värmer snabbt och har ofta timer och oscillation. Titta på effekten i watt och om värmaren har termostat, så att den håller den temperatur du ställt in.",
      },
    ],
  },

  "kok-husgerad": {
    intro: [
      "Kök & Husgeråd är avdelningen för det som används i köket varje dag. I menyn är den delad i två grupper: Apparater, med det som ska in i ett eluttag, och Kök & servering, med det som lagar, förvarar, bär och sorterar.",
      "Under Apparater hittar du Köksmaskiner & Apparater med espressomaskiner, kapselmaskiner, köksmaskiner med degkrok och bordsdiskmaskiner, Vattenkokare & brödrostar där kokare och rost matchar varandra, Miniugnar & airfryers med bänkugnar och varmluftsfritöser och Pizzaugnar för köksbänken och uteplatsen. Kyl & frys har minifrysar, kylskåp, dryckeskylar och vinkylar, och Ismaskiner finns för hemmet och för restaurangen. Slushmaskiner har en egen sida, Glass-, is- & dessertmaskiner har mjukglassmaskiner och sockervaddsmaskiner, och Köttkvarnar & charkuteri har korvsprutor och skärmaskiner.",
      "Under Kök & servering finns Köksredskap & Tillbehör med kastrullset och chafingdishar, Köksöar & köksvagnar för mer arbetsyta och förvaring på hjul, Köksskåp & skafferiskåp, Matförvaring & köksorganisering med brödlådor, kryddhyllor och utdragbara hyllor, Serveringsvagnar & rullvagnar, Vinställ & vinkylar, Vattenfilter och Soptunnor med sensor, pedal eller flera fack för sortering. Mått, effekt och volym står i varje produktbeskrivning, så jämför dem med bänken, skåpet eller nischen innan du väljer.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Var hittar jag vinkylar?",
        a: "Vinkylarna finns både under Kyl & frys och under Vinställ & vinkylar, där de står tillsammans med vinställ och vinhyllor. Välj efter hur många flaskor du vill ha kalla och om kylen ska stå fritt eller under bänken.",
      },
      {
        q: "Vad är skillnaden mellan en miniugn och en airfryer?",
        a: "En miniugn är en liten elektrisk bänkugn, ofta med timer, galler och plåt. Flera modeller under Miniugnar & airfryers har också varmluft och fungerar som varmluftsfritös i samma låda. Jämför volym i liter och effekt i watt, så vet du hur mycket som får plats och hur snabbt den blir varm.",
      },
      {
        q: "Hur väljer jag soptunna?",
        a: "Under Soptunnor finns tunnor som öppnas med sensor eller pedal och modeller med två eller tre fack för sopsortering. Mät platsen där tunnan ska stå, och räkna med att locket behöver fritt utrymme ovanför för att kunna öppnas.",
      },
    ],
  },

  "barn-familj": {
    intro: [
      "Barn & Familj samlar det barnen leker med, åker på och sitter i, från de första månaderna till skolåldern. I menyn är avdelningen delad i fyra grupper: Leksaker, Åkfordon, Barnrum och Utelek.",
      "Under Leksaker finns Leksaker & Spel med byggklossar, rittavlor och gåbilar, Leksakskök med lekkök och diskmaskiner i trä, MDF och plast, Gunghästar & gungdjur i plysch och trä och Baby & Småbarn med babybadkar, babygungor och lekmattor. Åkfordon har Elbilar för barn, som bilar, traktorer och fyrhjulingar med fjärrkontroll, Motorcyklar för barn med stödhjul, Sparkcyklar för barn med luftdäck och bromsar och Balanscyklar & trehjulingar för de minsta.",
      "Barnrum har Barnmöbler med barnsängar och skötbord, Barnbord & barnskrivbord, Barnfåtöljer & barnsoffor, Leksaksförvaring & barnbokhyllor och Barngrindar. Under Utelek finns Utelek & Spel med trampbilar och dragvagnar, Studsmattor med skyddsnät, Klätterställningar, Gungställningar, Rutschkanor för inne och ute, Lekstugor & lektält, Hoppborgar och Sandlådor med tak eller lekkök. Rekommenderad ålder och maxvikt står i varje produktbeskrivning, och det är dem du ska gå efter snarare än barnets längd eller hur stort det verkar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur vet jag vilken ålder en leksak passar för?",
        a: "Åldern står i produktnamnet eller i beskrivningen, till exempel för gunghästar, elbilar och lekkök. Följ den, särskilt för de minsta, eftersom leksaker för äldre barn kan ha smådelar. För åkfordon och studsmattor står också en maxvikt som ska hållas.",
      },
      {
        q: "Var hittar jag studsmattor och gungor?",
        a: "De har egna sidor i gruppen Utelek, Studsmattor och Gungställningar. Där finns också klätterställningar, hoppborgar, lekstugor, rutschkanor och sandlådor. Basketkorgarna finns i avdelningen Sport & Fritid.",
      },
      {
        q: "Vilket åkfordon passar mitt barn?",
        a: "De yngsta börjar ofta med en gåbil eller en elmotorcykel med tre hjul, och större barn klarar en sparkcykel med handbroms eller en elbil med högre hastighet. Många elbilar har fjärrkontroll, så att en vuxen kan styra tills barnet kör själv. Jämför ålder, hastighet och maxvikt i beskrivningen.",
      },
    ],
  },

  "skonhet-halsa": {
    intro: [
      "Skönhet & Hälsa samlar det som hör till hud, hår, massage och vardagens välmående. Avdelningen har fem underkategorier: Hudvård & Ansikte, Hår & Rakning, Massage & Återhämtning, Massagebänkar och Kropp & Välbefinnande.",
      "Hudvård & Ansikte har ett återfuktande hudvårdsset, en LED-lampa för ansiktet och små kylar för hudvård och kosmetika. Hår & Rakning har arbetsstolar och en sadelpall för salongen, en torkhuv på stativ, en frisörväska och en sminkväska med lås, och en IPL-apparat för hårborttagning hemma. Massage & Återhämtning har massagefåtöljer, uppresningsfåtöljer med massage och värme, benmassage med luftkompression och en muskelmassageapparat, och Massagebänkar har hopfällbara bänkar i trä och aluminium för hemmet och behandlingsrummet.",
      "Kropp & Välbefinnande har hjälpmedel för vardagen: rollatorer med sits, duschpallar och en duschstol, en toalettförhöjning, en ergonomisk sittdyna och en ljusterapilampa. Maxvikt, höjdintervall och mått står i varje produktbeskrivning, och det är dem du ska jämföra när stolen, pallen eller bänken ska passa en viss person.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad ska jag tänka på när jag väljer massagebänk?",
        a: "Titta på liggytans längd och bredd, på hur mycket bänken bär och på om höjden går att ställa. Hopfällbara bänkar med bärväska går att ta med hem till kunden. Om armstöd, nackkudde och väska ingår står i beskrivningen.",
      },
      {
        q: "Passar salongsutrustningen för hemmabruk?",
        a: "Ja. Arbetsstolarna och torkhuven på stativ fungerar lika bra för den som klipper hemma, och IPL-apparaten är gjord för hemmabruk. Jämför stolens höjdintervall med den som ska arbeta i den.",
      },
      {
        q: "Vilka hjälpmedel finns för badrummet?",
        a: "Under Kropp & Välbefinnande finns duschpallar som går att höja och sänka, en duschstol med rygg- och armstöd och en toalettförhöjning med armstöd. Jämför maxvikt och sitthöjd i beskrivningen innan du väljer.",
      },
    ],
  },

  husdjur: {
    intro: [
      "Husdjur är ordnad efter djuret. I menyn finns fyra grupper, Hund, Katt, Smådjur, fåglar & reptiler och För alla djur, så att du hittar det som gäller ditt djur utan att leta bland allt annat.",
      "Under Hund finns Hundbäddar & hundsoffor, Hundburar, Hundkojor i trä och plast, Hundgrindar för dörrar och trappor, Valphagar & hundhagar, Hundvagnar, Hundtrappor & hundramper och Selar, Koppel & Transport, där hundgaller till bilen och hundryggsäckar ligger. Under Katt finns Klösträd och klöstunnor, Kattlådor med tak eller som dolda kattlådsmöbler, och Katthus för både inomhus och balkong.",
      "Smådjur, fåglar & reptiler har Kaninburar & marsvinsburar, Hamsterburar & gnagarburar, Hönshus & hönsgårdar, Fågelburar och Terrarier. För alla djur samlar Mat- och vattenskålar, med matskåp, foderautomater och vattenfontäner, Lek & tillbehör för husdjur, med agilityset, katthjul och kattgrottor, Kattluckor & hundluckor och Pälsvård & skötsel med trimbord för hund. Mät djuret och platsen innan du väljer: längd och vikt för bädden, buren och vagnen, golvytan för hagen och öppningen för grinden.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur väljer jag storlek på bur eller hage?",
        a: "Utgå från djurets längd och vikt och från golvytan där buren eller hagen ska stå. Djuret ska kunna stå, vända sig och ligga utsträckt. Mått, invändig höjd och maxvikt står i varje produktbeskrivning.",
      },
      {
        q: "Finns det tillbehör som passar både hund och katt?",
        a: "Ja, under För alla djur finns skålar, foderautomater, vattenfontäner, trappor och ramper som passar flera djur. Några hundgrindar har en kattlucka, och en del hundvagnar och hagar är gjorda för både hund och katt, vilket står i produktnamnet.",
      },
      {
        q: "Kan hönshuset och kaninburen stå ute?",
        a: "Många hönshus, hönsgårdar och kaninhus är gjorda för utomhus, med tak, rastgård och galvaniserat nät eller trä. Andra burar är för inomhus och har hjul eller utdragbar botten för städning. Beskrivningen säger vilket som gäller.",
      },
    ],
  },

  "sport-fritid": {
    intro: [
      "Sport & Fritid samlar det du tränar med hemma och det du tar med dig ut. I menyn är avdelningen delad i fem grupper: Träning, Spel & bollsport, Fritid, Cykel och Hobby. Bilprodukterna ligger i avdelningen Bil & Garage.",
      "Under Träning finns Träning & Gym med stepbrädor, vibrationsplattor och balansbrädor, Hemmagym & kraftstationer, Hantlar & hantelset med hexhantlar, skivstänger och hantelställ, och Träningsbänkar som fälls ihop eller ställs i flera ryggvinklar. Motionscyklar har också pedaltränare för armar och ben, och bredvid dem står Roddmaskiner. Boxningssäckar har boxställ och punchingbollar, Pilates & yoga har pilatesreformer, och Viktvästar, Träningsmattor & gymgolv och Träningskläder har egna sidor.",
      "Gruppen Spel & bollsport har Spel & bordsspel med pokerset, pusselbord och lyckohjul, Biljardbord & spelbord, Darttavlor, Bollsport med rebounders och volleybollnät, Basketkorgar för väggen eller på stativ och Fotbollsmål för trädgården. Under Fritid finns Tält för camping, vandring och bil, Taktält, Camping & kylboxar med campingkök, Kylboxar & bilkylskåp, Campingstolar & campingbord, Friluftsliv & Resa med sovsäckar och resväskor, Båt & vattensport, Kajak & SUP och Jakt & fiske. Cykel har Cyklar & cykeltillbehör, Cykelvagnar & cykelkärror och Cykelställ, och Hobby har Hobby & musik med staffli, teleskop och metalldetektorer, Musikinstrument och Hantverk & sömnad med drejskivor, värmepressar och sybord.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Var hittar jag biltillbehören?",
        a: "I avdelningen Bil & Garage. Där har bland annat Domkrafter & billyftar, Takräcken & lastbärare, Vinschar, Dieselvärmare och Elbilsladdning & solenergi egna sidor. Cykeln har en egen grupp här i Sport & Fritid.",
      },
      {
        q: "Hur väljer jag träningsbänk och hantlar?",
        a: "Titta på maxvikten för bänken och på hur många ryggvinklar den har, så att du kan köra både plan press och lutande övningar. Justerbara hantlar och hantelset med ställ tar mindre plats än lösa par. Vikter och mått står i varje produktbeskrivning.",
      },
      {
        q: "Vad finns under Spel & bollsport?",
        a: "Biljardbord & spelbord har pingisbord och biljardbord som fälls ihop, Spel & bordsspel har pokerset i väska och pusselbord, och Darttavlor har elektroniska tavlor. Bollsport har nät för volleyboll och rebounders, och Basketkorgar och Fotbollsmål har egna sidor.",
      },
    ],
  },

  "tradgard-utemobler": {
    intro: [
      "Trädgård & Utemöbler samlar det som hör till gräsmattan, altanen och balkongen. I menyn är avdelningen delad i sju grupper: Utemöbler, Grill, värme & bad, Sol & skugga, Odling, Trädgårdsarbete, Förråd och Dekor. Det barnen leker med ute ligger under Barn & Familj.",
      "Under Utemöbler finns trädgårdsbord, stolar och dynor, Utesoffor & loungegrupper, Balkongmöbler, Trädgårdsbänkar, Solsängar & solstolar, Hammockar, Hängmattor & hängstolar och Dynboxar & förvaringsboxar. Grill, värme & bad har Grill & Utekök med gasolgrillar och grillvagnar, Kolgrillar, Eldkorgar & eldstäder, Terrassvärmare & infravärmare för vägg eller stativ, Pool & spa med poolstegar och pooldukar, Poolpumpar & poolfilter och Bastu & bastuaggregat. Sol & skugga har Parasoller, Markiser, Pergolor, Paviljonger, Partytält och Insynsskydd, Solskydd & Paviljonger med strandtält och skärmtält, och Skärmtak & entrétak i polykarbonat eller glas för dörr och fönster.",
      "Odling har Växthus med miniväxthus, väggväxthus och växthus i aluminium, Tunnelväxthus med foliehus och odlingstunnlar, Växthus & Odling med drivbänkar, växthusplast och spaljéer, Växtlampor & inomhusodling, Odlingslådor i metall, trä och komposit, Blomlådor & balkonglådor, Blomställ & växthyllor, Komposter, Slangvindor och Trädgårdsskötsel & bevattning med trädgårdsvagnar och snöskyfflar. Trädgårdsarbete har Trädgårdsmaskiner med jordfräsar och motorsågar, Trädgårdsanläggning & konstgräs med grusgaller, Rabattkanter, Markduk & ogräsduk, Staket & grindar och Hönsnät & stängsel. Förråd har Redskapsbodar & förråd, Garagetält och Vedställ & vedbodar, och Dekor har Trädgårdsdekor & belysning, Solcellslampor och Fågelmatare & fladdermusholkar. Mät ytan innan du väljer, och läs i beskrivningen om produkten ska stå ute året runt eller tas in över vintern.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Var hittar jag studsmattor och gungor?",
        a: "De ligger i gruppen Utelek under Barn & Familj, där också klätterställningar, hoppborgar, lekstugor och sandlådor har egna sidor. Basketkorgarna finns under Sport & Fritid.",
      },
      {
        q: "Vilket växthus passar en liten trädgård?",
        a: "Ett väggväxthus står mot husväggen och tar liten markyta, och drivbänkar och miniväxthus räcker för att förodla på altanen. De fristående växthusen i aluminium har skjutdörr och takfönster. Mät platsen och jämför med måtten i beskrivningen.",
      },
      {
        q: "Tål utemöblerna att stå ute på vintern?",
        a: "Det beror på materialet. Aluminium, galvaniserat stål och polyrotting klarar väder bättre än obehandlat trä, men dynor och tyg bör tas in eller täckas när säsongen är slut. Skötselråden står i produktbeskrivningen.",
      },
    ],
  },

  // Möbler skapades i Wix 2026-09-23 — se MAIN_GROUPS i category-groups.ts.
  // Texterna är skrivna mot de ~710 produkter som sorterades in samma kväll.
  mobler: {
    intro: [
      "Här samlar vi möblerna till hela hemmet, ordnade i sex grupper: Soffor & fåtöljer, Vardagsrum, Matplats, Sovrum, Hall och Kontor & gaming. Varje typ av möbel har sin egen sida, där du kan filtrera på mått, material, färg och pris och jämföra modellerna sida vid sida.",
      "Under Soffor & fåtöljer finns Soffor & bäddsoffor, med egna sidor för Bäddsoffor och Hörnsoffor, och Fåtöljer med Snurrfåtöljer, Öronlappsfåtöljer, Bäddfåtöljer, Uppresningsfåtöljer, Gungstolar och Massagestolar. Vardagsrum har Soffbord & småbord, Sidobord, TV-bänkar, Bokhyllor, Sideboards & vitrinskåp och Rumsavdelare, som skärmar av en del av rummet utan att du behöver bygga en vägg.",
      "Matplats samlar Matbord & stolar, Matgrupper, Klaffbord som fälls ihop när middagen är slut, Matstolar & köksstolar, Barstolar, Barbord, Pallar och Bordsben för dig som har en egen skiva. I Sovrum hittar du Sängar & sovrum, Nattduksbord, Sminkbord, Byråer, Garderober & klädställ, Klädställningar och Sittbänkar & förvaringsbänkar. Hallen har Skoskåp & skobänkar, Skohyllor & skoställ, Avlastningsbord & konsolbord och Klädhängare & hallmöbler. Under Kontor & gaming finns Kontorsstolar, Gamingstolar, Knästolar, Arbetsstolar & sadelstolar, Skrivbord, Höj- & sänkbara skrivbord, Hörnskrivbord, Hurtsar & arkivskåp, Whiteboards & anslagstavlor och Kontorstillbehör.",
      "Mät innan du beställer. Bredd och djup avgör om möbeln ryms, men mät också dörrar och trapphus som den ska bäras igenom. För stolar och fåtöljer är sitthöjd och maxvikt lika viktiga, och en fåtölj med fällbar rygg behöver fritt utrymme bakom sig. Måtten står i varje produktbeskrivning.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver möblerna monteras?",
        a: "De flesta möbler levereras omonterade i kartong, med beslag och monteringsanvisning. Stolar och fåtöljer är ofta klara när fot, rygg och armstöd skruvats fast, medan garderober, sängramar och större bord tar längre tid. Vad som ska monteras står i produktbeskrivningen.",
      },
      {
        q: "Hur vet jag att möbeln får plats?",
        a: "Mät golvytan där möbeln ska stå och jämför med måtten i beskrivningen. Räkna också med det som tar plats när möbeln används, till exempel en rygg som fälls bakåt, ett fotstöd som dras ut eller klaffar som fälls upp. Glöm inte att mäta dörröppningar och trappor på vägen in.",
      },
      {
        q: "Var hittar jag förvaring och utemöbler?",
        a: "Byråer, Bokhyllor, Garderober & klädställ, Sideboards & vitrinskåp och Sittbänkar & förvaringsbänkar ligger här under Möbler. Förvaringslådor, skåp och smyckesskåp finns under Förvaring i avdelningen Hem & Inredning. Utemöblerna har en egen grupp i avdelningen Trädgård & Utemöbler.",
      },
    ],
  },

  // ══ UNDERKATEGORIER (tillagda 2026-08-12) ═════════════════════════════════
  // Skrivna mot det faktiska sortimentet i respektive kategori. Tunna kategorier
  // (1–3 produkter) får kortare text som handlar om just de produkterna — hellre
  // ett stycke som stämmer än tre utfyllda som lovar ett sortiment vi inte har.

  "avlastningsbord-konsolbord": {
    intro: [
      "Ett avlastningsbord tar hand om nycklar, post och en lampa utan att stå i vägen. Här finns konsolbord till hallen i glas, marmorlook, rotting, akryl och metall, smala sidobord som ryms mellan soffan och väggen och bord med eluttag där mobilen laddas.",
      "Djupet är det viktigaste måttet. I en smal hall vill du ha ungefär 80 cm fritt att gå på när bordet står på plats, så mät från väggen till motsatta sidan först. Bredden får gärna följa något som redan finns där, till exempel en spegel eller ryggen på soffan.",
      "Fundera på vad bordet ska bära. Lådor gömmer det som annars blir liggande framme, öppna hyllplan passar korgar och böcker, och en glasskiva får ett litet rum att kännas luftigare. Ett högt och smalt bord ska fästas i väggen när ett tippskydd följer med.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan konsolbord och avlastningsbord?",
        a: "Ett konsolbord är högt, smalt och gjort för att stå mot en vägg. Avlastningsbord är ett vidare ord för små bord att ställa saker på, till exempel bredvid soffan. I hallen används orden ofta om samma bord, och ett hallbord är oftast just ett konsolbord.",
      },
      {
        q: "Hur högt ska ett konsolbord vara?",
        a: "Omkring 80 cm är vanligt, alltså lite högre än ett matbord. Ska bordet stå bakom soffan väljer du ett som når till ryggstödets överkant eller strax under, så att lampan lyser över axeln och inte i ögonen.",
      },
      {
        q: "Kan jag ställa bordet bakom soffan?",
        a: "Ja, ett smalt konsolbord är gjort för det. Mät soffryggens höjd och längd och dra fram soffan så mycket som bordet är djupt. Då får du plats för lampa, böcker och laddare utan ett sidobord. Ett bord med eluttag är praktiskt just där.",
      },
      {
        q: "Hur får jag bordet att stå stadigt?",
        a: "Justera fötterna så att bordet inte vickar, och fäst tippskyddet i en regel eller med en plugg som passar väggen. Ställ det tunga längst ner. Hoppa inte över väggfästet om det finns små barn hemma, för de drar sig gärna upp i kanten.",
      },
    ],
  },

  "arbetsstolar-sadelstolar": {
    intro: [
      "Den som arbetar nära en kund, en bil eller en hög bänk behöver en stol som följer med. Här finns sadelstolar, rullpallar, ritstolar med fotring och verkstadspallar med plats för verktyg. Höjden ställs med gaslyft, så att stolen passar både kroppen och arbetet.",
      "En sadelstol får dig att sitta bredbent med rak rygg, och höfterna blir mer öppna än på en vanlig stol. Den passar frisörer, terapeuter och den som lutar sig framåt mycket. En rund rullpall är lättare att snurra av och på.",
      "Arbetar du vid en hög bänk behövs en fotring, annars hänger benen och trycket hamnar under låren. Ryggstöd är skönt för den som sitter länge på samma plats. I verkstaden är breda hjul och en hylla för hylsor och skruv mer värt än mjuk stoppning.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur ställer jag in en sadelstol?",
        a: "Höj sitsen tills låren pekar snett nedåt och båda fötterna står platt på golvet. Då hamnar bäckenet rätt av sig självt. Känns det ovant i början är det normalt, öka tiden lite för varje dag.",
      },
      {
        q: "Går hjulen att använda på trägolv?",
        a: "Ja, men sand under hjulen repar. Håll golvet rent eller lägg ett golvskydd under stolen. På klinker och betong rullar hårda hjul lättast.",
      },
      {
        q: "Hur hög ska stolen vara till ett ståbord?",
        a: "Mät från golvet till bordets undersida och dra av ungefär tre decimeter. Gaslyften måste nå dit, och fotringen ska gå att flytta med.",
      },
    ],
  },

  arbetsbankar: {
    intro: [
      "En riktig arbetsbänk är skillnaden mellan att fixa något och att leta efter en yta. Här finns bänkar med skiva i ek, höj- och sänkbara modeller, hopfällbara bänkar för den som delar garage med bilen, och verkstadsbänkar med hålplatta, låda och eluttag.",
      "Höjden ska passa jobbet. För montering är armbågshöjd lagom, för sågning och hyvling vill du ha bänken lägre och för fint arbete högre. En ställbar bänk klarar alla tre. Mät djupet mot väggen och hur långt garagedörren går in.",
      "Tyngd ger stadga. En bänk som rör sig när du drar åt ett skruvstycke är värdelös, så skruva fast den eller lasta hyllan underst. Hjul med lås är praktiskt om bänken ibland ska stå i mitten av rummet.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur hög ska en arbetsbänk vara?",
        a: "Ungefär i höjd med handleden när armen hänger rakt ner, ofta runt 90 cm. Är du lång höjer du med klossar. Använder ni bänken båda två är en höj- och sänkbar modell värd priset.",
      },
      {
        q: "Vilken bänkskiva håller längst?",
        a: "Massivt trä tål slag och går att slipa om. Stål är lätt att torka av från olja men hårt mot verktyg. MDF är plan och billig men sväller av vatten, så lägg en utbytbar skiva ovanpå.",
      },
      {
        q: "Kan jag ha skruvstycke på en hopfällbar bänk?",
        a: "Ett litet går bra, men en lätt bänk välter när du tar i. Ställ en sandsäck på nedre hyllan eller fäst bänken i väggen medan du arbetar.",
      },
    ],
  },

  "akustikpaneler-vaggpaneler": {
    intro: [
      "Ett rum med hårda ytor låter mer än det behöver. En akustikpanel fångar upp ekot och gör att samtal, tv och musik hörs tydligare. Här finns akustikpaneler med trälameller på filt, självhäftande paneler i polyesterfiber och skum, och väggpaneler i 3D och WPC för den som mest är ute efter utseendet.",
      "Skilj på att dämpa och att isolera. Panelerna minskar ekot inne i rummet men stoppar inte ljudet från grannen. För märkbar skillnad räcker det ofta att täcka runt en femtedel av väggytan, gärna på väggen mitt emot ljudkällan eller bakom soffan.",
      "Lamellpaneler skruvas genom filten, som är mörk och döljer skruvarna. De går att såga till med fintandad såg. Självhäftande plattor sätts upp på en kvart men kräver en ren och slät vägg. I badrum ska du bara använda material som tål fukt, till exempel WPC.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Fungerar akustikpaneler på riktigt?",
        a: "Ja, mot eko och skrammel i samma rum. Filten och luften bakom suger upp ljudet i stället för att studsa det tillbaka. De tar mest av de ljusa ljuden, så basen från grannens högtalare hörs lika mycket som förut.",
      },
      {
        q: "Hur många paneler behöver jag?",
        a: "Räkna ut väggens yta och börja med en femtedel. I ett öppet kök och vardagsrum är det klokt att fördela panelerna på två väggar i stället för att täcka en enda. Lägg till en tiondel för spill när du sågar.",
      },
      {
        q: "Kan jag sätta akustikpaneler i taket?",
        a: "Ja, och där gör de stor nytta. Skruva i reglar, aldrig bara i gips, och räkna med att det behövs två personer. Självhäftande plattor kan lossna i tak när luften är fuktig, så komplettera med monteringslim.",
      },
    ],
  },

  "baby-smabarn": {
    intro: [
      "De första åren går fort, och prylarna ska hänga med. I Baby & Småbarn hittar du lekmattor i skum, gåvagnar i trä, babygungor, hopfällbara babybadkar, en lekhage med bollhavsbollar, juniorsängar och ett väggmonterat skötbord.",
      "Säkerhet och ålder går före allt annat när du handlar till småbarn. Kontrollera rekommenderad ålder och maxvikt i produktbeskrivningen, särskilt för sådant barnet sitter i, som babygungor med ryggstöd, säkerhetsbälte och bygel. En gåvagn i trä ger stöd när barnet tar sina första steg, och en lekmatta i XPE-skum dämpar när barnet ramlar.",
      "Babybadkaren viks ihop platt för förvaring och resa, och två av dem har inbyggd termometer som visar vattnets temperatur.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Från vilken ålder passar en gåvagn?",
        a: "Gåvagnarna i trä är gjorda för barn från 12 till 18 månader och ger stöd när barnet tar sina första steg. Låt barnet gå med vagnen under uppsikt på plant golv.",
      },
      {
        q: "Vad ska jag tänka på med en babygunga?",
        a: "Välj en gunga med ryggstöd, säkerhetsbälte och bygel framtill för de minsta. En av gungorna står på ett eget stativ och behöver ingen takmontering, och på en annan går ryggstöd och bygel att ta av när barnet växer.",
      },
      {
        q: "Tar ett babybadkar mycket plats?",
        a: "Nej, babybadkaren är hopfällbara och viks ihop platt för förvaring och resa. Ett av dem står på en hopfällbar ställning som lyfter badkaret till en bekväm höjd.",
      },
    ],
  },

  baddfatoljer: {
    intro: [
      "En bäddfåtölj är en fåtölj till vardags och en säng när någon sover över. Du fäller ut den, lägger ryggen plant och har en bädd som är lika lång som en vanlig säng, utan att gästrummet behöver en säng som står tom resten av året.",
      "De flesta bäddar är 180 till 193 cm långa, och tre låga fåtöljer som viks ut blir 203 eller 210 cm. Bredden är 57 till 102 cm. De smala fåtöljerna tar liten plats i ett litet rum, och de med 90 cm bred bädd ger gästen mer utrymme. Ryggen går att ställa i tre till sex lägen, så att du kan luta dig bakåt även när fåtöljen inte är bäddad.",
      "Klädseln är sammet, manchester, chenille eller tyg i linnelook, och flera har armstöd i gummiträ. Stommen är oftast av stål, och de flesta bär 120 kg. Till de flesta följer en kudde, och de flesta levereras omonterade med anvisning, medan fåtöljerna som viks i tre delar kommer färdiga.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur lång blir bädden?",
        a: "De flesta ger 183 till 190 cm, alltså en vanlig sänglängd. Tre låga fåtöljer som viks ut blir 203 eller 210 cm långa.",
      },
      {
        q: "Hur mycket bär en bäddfåtölj?",
        a: "De flesta bär 120 kg. En modell i manchester utan armstöd är byggd för 200 kg, och den trefaldiga golvmadrassen bär 240 kg.",
      },
      {
        q: "Går klädseln att tvätta?",
        a: "Kudden som följer med har avtagbart och tvättbart överdrag på flera modeller. Själva fåtöljen torkar du av, och skötselråden står i produktbeskrivningen.",
      },
    ],
  },

  baddsoffor: {
    intro: [
      "En bäddsoffa ger ett gästrum utan att ta ett rum i anspråk. Här finns tvåsitssoffor och tresitssoffor där bädden dras ut under sitsen, soffor där ryggen fälls bakåt tills den ligger plant och skumsoffor som viks ut direkt på golvet.",
      "Börja med bäddens mått, inte soffans. Är gästen lång är det längden som avgör, och för två behövs bredden. Mät sedan rummet med bädden utfälld, för en utdragbar bädd tar plats framåt och soffbordet måste kunna flyttas undan.",
      "Ska soffan användas varje kväll lönar det sig med fickfjädrar eller en fastare sits och ett tyg som tål slitage. Står den mest i väntan på gäster är det viktigare att den är lätt att fälla ut och att lakan och täcke får plats i förvaringen.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur lång ska bädden i en bäddsoffa vara?",
        a: "Räkna med ungefär 15 cm mer än den som ska sova är lång. Bäddmåttet står i beskrivningen, och det är nästan alltid mindre än soffans yttermått.",
      },
      {
        q: "Kan man sova i en bäddsoffa varje natt?",
        a: "Det går, men välj då en bädd utan skarv där du ligger och lägg på en bäddmadrass. En tunn madrass jämnar ut skillnaden mellan dynorna, skyddar tyget och gör soffan varmare att ligga på.",
      },
      {
        q: "Vad är skillnaden mellan bäddsoffa och dagbädd?",
        a: "En bäddsoffa fälls eller dras ut för att bli säng. En dagbädd är redan en säng i enkel bredd, med rygg eller gavlar som gör att den fungerar som soffa på dagen.",
      },
    ],
  },

  "balanscyklar-trehjulingar": {
    intro: [
      "Den som lärt sig hålla balansen på en springcykel hoppar ofta över stödhjulen. Här finns balanscyklar med justerbar sadel, små fyrhjuliga modeller för den som just lärt sig gå, och trehjulingar med skjutstång och sufflett som också duger som vagn.",
      "Mät innerbenet, inte åldern. Barnet ska kunna sitta på sadeln med båda fötterna platt i marken och lite böjda knän. Väg också cykeln i handen, för det är du som bär hem den från parken.",
      "En trehjuling med föräldrahandtag styr du bakifrån tills barnet orkar trampa själv. Hjul i skum får aldrig punktering, medan luftdäck rullar mjukare på grus. Hjälm ska på från första turen, även inne på gården.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "När kan barnet börja med balanscykel?",
        a: "Ofta runt två år, när gången är säker. Små modeller med fyra hjul går från ett år. Låt barnet leda och gå bredvid cykeln några dagar innan det sätter sig.",
      },
      {
        q: "Vad är bäst, balanscykel eller trehjuling?",
        a: "Balanscykeln tränar balansen och gör steget till vanlig cykel kort. Trehjulingen står stadigt, tränar trampandet och är skönare på långa promenader eftersom en vuxen kan skjuta på.",
      },
      {
        q: "Måste barn ha hjälm på balanscykel?",
        a: "Lagen kräver cykelhjälm för barn under 15 år på tvåhjulig cykel. En springcykel utan pedaler räknas som lekredskap, men farten blir hög, så sätt på hjälmen ändå. Ta av den på lekplatsen, där den kan fastna.",
      },
    ],
  },

  balkongmobler: {
    intro: [
      "En balkong på några kvadratmeter räcker till frukost i solen, om möblerna är rätt. Här finns caféset och bistroset med två stolar och ett litet bord, repstolar i acapulcostil, set i konstrotting och balkongbord som hängs på räcket.",
      "Mät balkongens djup innan du väljer. En stol behöver ungefär 60 cm bakom bordet för att kunna dras ut, och dörren ska gå att öppna. Är det riktigt smalt är två stolar sida vid sida med ett halvrunt bord mot väggen bättre än en grupp mitt på golvet.",
      "Hopfällbara möbler i stål tar knappt någon plats när vintern kommer. Konstrotting behöver bara torkas av och tål regn, medan dynorna vill ligga torrt. Glasskivor är lätta att hålla rena men ska tas in eller täckas vid frost och hård vind.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilka balkongmöbler tål att stå ute hela året?",
        a: "Pulverlackerat stål, aluminium och konstrotting tål regn, men de håller längre under ett överdrag. Dynor, trädetaljer och glas ska in på vintern. Lyft möblerna från golvet, så att de inte står i vatten som fryser.",
      },
      {
        q: "Hur fäster man ett balkongbord på räcket?",
        a: "Bordet hängs med krokar eller klämmor över räckets överkant och stöds mot spjälorna. Mät räckets bredd och kontrollera att fästet passar. Häng det alltid på insidan, så att inget kan falla ner.",
      },
      {
        q: "Får jag möblera balkongen hur jag vill?",
        a: "På insidan bestämmer du oftast själv, men föreningen eller värden kan ha regler för sådant som hängs utanför räcket eller skruvas i fasaden. Läs ordningsreglerna innan du borrar.",
      },
    ],
  },

  "barnbord-barnskrivbord": {
    intro: [
      "Ett bord i rätt höjd gör att teckningen blir klar. Här finns barnbord med två eller fyra stolar, montessoribord där höjden ställs om, bord med vändbar skiva för bygge och pyssel, och barnskrivbord med hyllor när skolan börjar.",
      "Barnet sitter rätt när fötterna står i golvet och armbågarna vilar på skivan utan att axlarna åker upp. Till en treåring blir det ett bord runt 45 cm högt, till en sjuåring runt 60. Ett bord som går att höja följer med i flera år.",
      "Rundade kanter, tippskydd och en yta som tål tusch och vatten är det som märks i längden. Förvaring under skivan samlar pennorna på samma ställe. Ska två syskon dela behövs plats för fyra armbågar, inte två.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "När behöver barnet ett riktigt skrivbord?",
        a: "Ofta först när läxorna börjar, runt sju eller åtta års ålder. Innan dess räcker ett lågt bord där det är nära till er. Placera skrivbordet med ljuset från sidan.",
      },
      {
        q: "Hur gör jag rent bordet från tusch?",
        a: "Vattenbaserad tusch går bort med en fuktig trasa. På lackad yta hjälper lite T-sprit på bomull. Prova på undersidan först, och låt bordet torka helt innan pappret läggs på.",
      },
      {
        q: "Tål stolarna att en vuxen sitter på dem?",
        a: "Räkna inte med det. Maxlasten är räknad för barn i den ålder som står i beskrivningen. Sätt dig på golvet eller en låg pall bredvid i stället.",
      },
    ],
  },

  "barnfatoljer-barnsoffor": {
    intro: [
      "En egen fåtölj blir snabbt barnets favoritplats. Här finns barnfåtöljer med fotpall och armstöd, små soffor för två, barnsoffor som viks ut till en bädd för tuppluren och skumdelar som byggs om till koja.",
      "Sitthöjden ska låta fötterna nå golvet, annars är det svårt att ta sig ner själv. En låg och bred modell tippar inte när barnet klättrar upp från sidan. Läs både åldern och maxvikten, för en femåring som hoppar sliter mer än en tvååring som läser.",
      "Konstläder torkas av efter saft och yoghurt. Plysch och manchester är mjukare och varmare men behöver dammsugas. Går klädseln att ta av och tvätta är det värt mycket under småbarnsåren.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Från vilken ålder passar en barnfåtölj?",
        a: "När barnet sitter stadigt och kan ta sig upp och ner själv, ofta runt ett och ett halvt till två år. Följ åldern i beskrivningen, och låt inte de små sitta ensamma i en fåtölj som gungar eller fälls.",
      },
      {
        q: "Kan barnsoffan användas som säng?",
        a: "En utfälld barnsoffa är bra för en tupplur eller en filmkväll men ersätter inte sängen varje natt. Skummet är tunnare än i en madrass och skarvarna känns.",
      },
      {
        q: "Hur tvättar jag barnfåtöljen?",
        a: "Dammsug först. Ta sedan fläcken med ljummet vatten och lite diskmedel på en ljus trasa och tryck i stället för att gnugga. Låt torka helt, gärna på högkant, innan någon sätter sig.",
      },
    ],
  },

  barngrindar: {
    intro: [
      "En barngrind köper dig tiden det tar att hälla av pastavattnet. Här finns grindar i stål som spänns fast eller skruvas i karmen, och infällbara barngrindar i nät som rullas in när ingen behöver dem och täcker breda öppningar.",
      "Mät öppningen på flera höjder, för lister gör ofta måttet mindre nertill. Överst i en trappa ska grinden alltid skruvas fast. En tryckmonterad grind kan släppa om barnet hänger i den, och den har en ribba längst ner som är lätt att snubbla på.",
      "Titta på hur grinden öppnas. Du kommer att göra det med ena handen och ett barn på den andra armen. Självstängande dörr är skönt i köket, medan nätgrinden inte har något som sticker ut i gången.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Från vilken ålder behövs barngrind?",
        a: "Sätt upp den innan barnet börjar krypa, ofta runt sex månader. Den används tills barnet kan öppna eller klättra över den, vanligen omkring två år. Följ åldern i anvisningen.",
      },
      {
        q: "Kan en barngrind sitta överst i trappan?",
        a: "Bara en som skruvas fast och öppnas in mot rummet, inte ut över trappan. Tryckmonterade grindar är till för dörröppningar och nedersta steget.",
      },
      {
        q: "Skadar grinden dörrkarmen?",
        a: "En tryckmonterad grind lämnar märken om den dras åt hårt, så lägg väggskydd under fötterna. Skruvhål från en fast grind lagas med spackel och färg när ni är klara.",
      },
    ],
  },

  barstolar: {
    intro: [
      "En barstol gör köksön till en plats där någon faktiskt sitter kvar. Här finns barstolar i par och i större set, med ben i trä eller metall, och höj- och sänkbara barpallar med snurrsits som passar när bänken har en ovanlig höjd.",
      "Mät från golvet till undersidan av skivan först. Sitsen ska hamna ungefär tre decimeter lägre, så att knäna får plats och armarna vilar naturligt. En vanlig köksö är omkring 90 cm hög och vill ha en sits runt 63 cm. Är bordet runt 105 cm högt behövs en sits på ungefär 75 cm.",
      "Ryggstöd gör störst skillnad för den som äter frukost vid ön varje dag, medan en låg barpall kan skjutas in helt under skivan. Ett fotstöd behövs alltid på den här höjden, annars hänger benen. Konstläder torkas av med en fuktig trasa, sammet och linnelook är mjukare att sitta på.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken sitthöjd ska barstolen ha?",
        a: "Utgå från skivan. Dra av ungefär tre decimeter från höjden på undersidan, så får du en sitthöjd som ger plats för låren. Har köksön en vanlig bänkhöjd runt 90 cm passar en sits kring 63 cm. Är du osäker är en höj- och sänkbar barstol det trygga valet.",
      },
      {
        q: "Hur många barstolar får plats vid köksön?",
        a: "Räkna med omkring 60 cm per person, mätt från mitten av den ena stolen till mitten av nästa. Har stolarna armstöd eller snurrsits behövs lite mer, så att ingen slår i grannen.",
      },
      {
        q: "Skadar barstolarna golvet?",
        a: "En pelarfot står på en bred platta och fördelar tyngden, men den kan repa när den dras över trägolv. Sätt möbeltassar under ben och fot, och lyft stolen i stället för att skjuta den.",
      },
    ],
  },

  basketkorgar: {
    intro: [
      "Med en korg på uppfarten blir det skott även när ingen vill följa med ut. Här finns basketkorgar på stativ med hjul, väggmonterade korgar med fjädrande ring och låga korgar för barn, i höjder som följer med när de växer.",
      "Rätt höjd för vuxna är 305 cm till ringen. Yngre barn behöver en lägre korg, ungefär två meter för en sexåring, annars kastar de med hela kroppen och lär sig fel. Ett stativ som går att ställa om räcker därför länge.",
      "Foten fylls med vatten eller sand. Sand är tyngre och fryser inte, medan vatten behöver frostskydd eller tömmas på hösten. En väggkorg tar ingen mark men måste skruvas i murverk eller en bärande bjälke.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur tung ska foten på en basketkorg vara?",
        a: "Fyll den helt, för en halvtom fot gör stativet ostadigt. Lägg gärna sandsäckar ovanpå om det blåser där ni bor. Ingen får hänga i ringen på ett flyttbart stativ, då kan hela ställningen välta.",
      },
      {
        q: "Vilken boll ska barnen ha?",
        a: "Storlek 5 passar från ungefär sju år, storlek 6 för tonåringar och damer och storlek 7 för herrar. En för stor boll gör att barnet skjuter från höften.",
      },
      {
        q: "Kan korgen stå ute på vintern?",
        a: "Ja, men lägg ner stativet eller sänk korgen vid storm och ta in nätet om det är av bomull. Töm vatten ur foten innan det fryser, annars spricker plasten. Smörj hjul och justering på våren.",
      },
    ],
  },

  "bastu-bastuaggregat": {
    intro: [
      "En egen bastu kräver mindre plats än du tror. Här finns elektriska bastuaggregat för den som bygger eller byter, infraröda bastukabiner i hemlock som ställs upp i ett rum, och bastufiltar som rullas ihop efteråt.",
      "Aggregatets effekt väljs efter rummets volym. En vanlig tumregel är ungefär 1 kW per kubikmeter, och mer om det finns glas, kakel eller sten i väggarna. Är effekten för låg blir bastun aldrig riktigt varm, är den för hög hinner inte stenarna med.",
      "En infraröd kabin värmer kroppen direkt i stället för luften. Temperaturen är lägre och den är klar på en kvart. Den vill ha ett torrt rum med plant golv och ett uttag nära. Vill du kasta bad är det ett aggregat med stenar som gäller.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Får jag installera ett bastuaggregat själv?",
        a: "Nej, ett aggregat som ansluts till trefas ska kopplas in av ett registrerat elinstallationsföretag. Följ säkerhetsavstånden till väggar och tak i anvisningen, för de skiljer sig mellan aggregat.",
      },
      {
        q: "Vad är skillnaden mellan vanlig bastu och infraröd?",
        a: "I en vanlig bastu värms luften och stenarna, och du kan hälla på vatten. I en infraröd bastu värmer panelerna huden direkt vid lägre temperatur, utan ånga. Den drar mindre ström och värms upp snabbare.",
      },
      {
        q: "Vem bör vara försiktig med bastu?",
        a: "Den som är gravid, har hjärtsjukdom, högt eller lågt blodtryck eller tar mediciner bör fråga vården först. Drick vatten, basta inte ensam om du är osäker och aldrig med alkohol i kroppen.",
      },
    ],
  },

  "bensindunkar-bransletankar": {
    intro: [
      "Rätt behållare gör att bensinen hamnar i tanken och inte på uppfarten. Här finns dunkar i metall och plast med pip, säkerhetsdunkar med flamskydd och självstängande lock, bränslevagnar på hjul med pump, dieseltankar för pickupens flak och tankar till utombordaren.",
      "Läs vad behållaren är gjord för. En dieseltank med elpump får inte användas till bensin om det inte uttryckligen står så, eftersom bensinångor antänds lätt. Räkna också på vikten: tjugo liter väger runt femton kilo, och en full vagn kräver plan mark.",
      "Ställ dunken på marken när du fyller på, aldrig i bagaget eller på flaket, för då kan statisk elektricitet bildas. Fyll inte ända upp, eftersom bränsle utvidgar sig i värme. Förvara det svalt, ventilerat och långt från pannan.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket bensin får man förvara hemma?",
        a: "Det finns gränser, och de är lägre i bostad och källare än i ett fristående förråd. Kontrollera vad som gäller hos räddningstjänsten i din kommun. Använd alltid en behållare som är gjord för bränsle.",
      },
      {
        q: "Hur länge håller bensin i en dunk?",
        a: "Ungefär ett halvår för vanlig bensin i en tät dunk. Alkylatbensin håller i flera år och är bättre för gräsklippare och motorsåg. Skriv datum på dunken när du fyller den.",
      },
      {
        q: "Får jag köra med en dieseltank på flaket?",
        a: "För privat bruk och små mängder är reglerna enkla, men tanken ska vara fastspänd, tät och hel. Används den i ett företag gäller regler för transport av farligt gods. Läs mer hos MSB innan du kör.",
      },
    ],
  },

  "biljardbord-spelbord": {
    intro: [
      "Ett spelbord drar folk från mobilen snabbare än något annat. Här finns hopfällbara biljardbord med köer och bollar, pingisbord för inomhusbruk, airhockey med elektronisk poängräkning, fotbollsspel, shuffleboard och bord som växlar mellan flera spel.",
      "Mät rummet efter spelet, inte bordet. Runt ett biljardbord behövs plats för kön, helst en och en halv meter på varje sida. Pingis vill ha mest yta bakom kortsidorna. Ett fotbollsspel kräver bara att någon kan stå på båda långsidorna och dra ut stängerna.",
      "Vikt är bra när bordet ska stå kvar, för ett tungt bord flyttar sig inte när det går hett till. Ska det undan efteråt är hjul och fällbara ben viktigare. Justerbara fötter gör stor skillnad på biljard, där en liten lutning styr varje stöt.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stort rum behövs för biljard hemma?",
        a: "Lägg till ungefär en och en halv meter runt hela spelytan. Är det trångt på en sida går det att använda en kortare kö. Ett minibord passar i ett vanligt sovrum.",
      },
      {
        q: "Vad är officiell storlek på ett pingisbord?",
        a: "274 × 152,5 cm och 76 cm högt. Mindre bord är roliga för barn och trånga rum, men bollen beter sig annorlunda. Inomhusbord ska inte stå ute, för skivan slår sig av fukt.",
      },
      {
        q: "Hur skyddar jag duken på biljardbordet?",
        a: "Borsta den åt ett håll efter spelet och täck bordet när det inte används. Ställ aldrig glas på kanten. Krita kön bredvid bordet, så hamnar inte dammet på duken.",
      },
    ],
  },

  "bilstereo-subwoofers": {
    intro: [
      "Basen är det som saknas i de flesta originalstereor. En aktiv subwoofer under sätet löser det utan att ta bagaget i anspråk. Här finns platta subwoofrar med inbyggd förstärkare, bilförstärkare med en till fem kanaler och färdiga baspaket med kablar.",
      "Jämför RMS, inte toppeffekt. RMS är vad förstärkaren orkar hela låten, medan toppeffekten bara gäller ett ögonblick. Högtalarens RMS ska ligga nära förstärkarens, och impedansen i ohm måste stämma så att den inte blir överhettad.",
      "Dra strömmen direkt från batteriet med en säkring nära polen, och jorda i ren plåt med kort kabel. Lägg signalkabeln på andra sidan bilen, annars hörs motorn i högtalarna. Mät höjden under sätet innan du beställer, också med sätet i sitt nedersta läge.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver man byta stereo för att sätta in subwoofer?",
        a: "Nej. En förstärkare med högnivåingång kopplas på bilens vanliga högtalarkablar. Har stereon lågnivåutgång blir ljudet renare.",
      },
      {
        q: "Vad är skillnaden mellan klass D och klass AB?",
        a: "Klass D är effektiv, blir mindre varm och passar bas och trånga platser. Klass AB är större och varmare men anses låta mjukare i de höga tonerna. För subwoofer är klass D det vanliga valet.",
      },
      {
        q: "Klarar bilens batteri en förstärkare?",
        a: "Ett vanligt system på några hundra watt fungerar när motorn går. Med mycket effekt behövs grövre kabel och ibland ett kraftigare batteri. Spela inte länge med motorn avstängd.",
      },
    ],
  },

  "blandare-kranar": {
    intro: [
      "En ny blandare är det snabbaste sättet att få badrummet att kännas renoverat. Här finns handfatsblandare med enkelgrepp, beröringsfria kranar med sensor, badkarsblandare med handdusch, termostatblandare till duschen och kraftiga förspolningsblandare för storkök.",
      "Börja med hålen. Kontrollera hur många det är och avståndet mellan dem, och jämför med blandarens mått. Räkna också ut hur långt pipen når, så att strålen träffar mitt i hon och inte på kanten.",
      "En termostat håller temperaturen även när någon spolar i ett annat rum, och en spärr vid 38 grader skyddar barn. Beröringsfria kranar sparar vatten men behöver batterier eller ett uttag. Välj samma ytfinish på allt i rummet, för två olika mattsvarta syns mer än man tror.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur vet jag att blandaren passar mina rör?",
        a: "Titta på anslutningen, ofta 3/8 eller 1/2 tum, och på avståndet mellan kallt och varmt om den sitter på vägg. I Sverige är 150 mm vanligt. Har du ett annat mått finns excenterkopplingar.",
      },
      {
        q: "Behöver blandaren vara godkänd?",
        a: "I Sverige ska tappvattenarmaturer i en byggnad ha kontrollerad typ, och försäkringsbolagen kan fråga efter det. Läs vad som gäller i beskrivningen och hör med din VVS-montör innan du bygger in något i väggen.",
      },
      {
        q: "Varför droppar kranen?",
        a: "Oftast är det kalk eller en sliten packning. Stäng av vattnet, ta loss filtret ytterst på pipen och lägg det i ättika. Droppar det fortfarande är det insatsen inuti blandaren som ska bytas.",
      },
    ],
  },

  "blomlador-balkonglador": {
    intro: [
      "Växter i låda går att ha där det inte finns någon jord. Här finns blomlådor i trä med spaljé och pergolatak, balkonglådor för räcket med självbevattning, höga krukor till entrén och planteringslådor på hjul.",
      "Volymen avgör hur ofta du behöver vattna. En smal balkonglåda torkar ut på en dag i juli, medan en djup låda håller fukten längre. Klätterväxter som klematis och vindruva behöver både djup jord och en spaljé som står stadigt.",
      "Trä ska oljas och gärna kläs med plast invändigt, med hål i botten. Metall blir varm i solen, så lägg in en isolerande duk. På en balkong räknas vikten av blöt jord, och hjul under lådan gör det möjligt att flytta den när skuggan vandrar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Måste en blomlåda ha hål i botten?",
        a: "Ja, annars dränker du rötterna vid första regnet. Har lådan inga hål borrar du ett par stycken och lägger lecakulor eller grus i botten. Lådor med självbevattning har i stället ett överflöd i sidan.",
      },
      {
        q: "Vilken jord ska jag välja?",
        a: "Kruk- eller balkongjord, inte trädgårdsjord från rabatten, som blir hård i en låda. Blanda in lite långtidsgödsel på våren och byt den översta delen varje år.",
      },
      {
        q: "Får blomlådan hänga utanför räcket?",
        a: "Många föreningar kräver att den hänger på insidan, så att inget kan falla ner. Kontrollera reglerna och säkra alltid lådan med ett band eller en kedja.",
      },
    ],
  },

  bordsben: {
    intro: [
      "Med nya ben blir en skiva, en gammal dörr eller en planka ett eget bord. Här finns bordsben i stål i set: hårnålsben, X-formade, T-formade och trapetsformade ben, och justerbara ben när bordet ska kunna få en annan höjd.",
      "Höjden avgör vad det blir. Till ett matbord eller skrivbord vill du landa på ungefär 75 cm med skivan inräknad, till ett soffbord på omkring 45 cm och till en bänk strax under det. Dra alltid av skivans tjocklek från benets längd.",
      "Breda ben som X och T ger stadga åt en lång skiva men tar plats under bordet, medan hårnålsben är luftiga och lätta att flytta. Tål golvet inte repor ska benen ha plastfot eller filt under. Justerbara fötter tar upp ett snett golv.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur tjock ska bordsskivan vara?",
        a: "Minst 2 cm för att skruvarna ska få fäste, och gärna mer på ett långt bord. Skruven får inte vara längre än skivan är tjock. Förborra i hårt trä, så spricker det inte.",
      },
      {
        q: "Var på skivan ska benen sitta?",
        a: "Sätt dem en bit in från kortsidorna, ungefär en femtedel av skivans längd på ett långt bord. Då hänger skivan inte ner på mitten, och den som sitter på gaveln får plats med knäna.",
      },
      {
        q: "Klarar benen en tung träskiva?",
        a: "Jämför maxlasten i beskrivningen med skivans vikt plus det som ska stå på bordet. Massiv ek väger ungefär 7 kg per kvadratmeter och centimeter tjocklek, så en stor ekskiva blir snabbt tung.",
      },
    ],
  },

  bordslampor: {
    intro: [
      "En bordslampa ger ljus där du faktiskt sitter. Här finns bordslampor med fot i keramik, trä och travertin, tiffanylampor i färgat glas och sänglampor med USB-uttag där mobilen laddas över natten.",
      "På nattduksbordet ska skärmens underkant hamna ungefär i ögonhöjd när du sitter upp i sängen. Då läser du bekvämt och slipper se rakt in i ljuskällan. I ett fönster eller på en byrå får lampan gärna vara högre, för där är den mest till för att synas.",
      "Skärmen avgör ljuset. Linne och tyg sprider det mjukt åt sidorna, glas ger mer lyster och färg. Välj en varm ljuskälla runt 2 700 K till sovrummet. En lampa med touch eller tre ljusstyrkor är skön när den används mitt i natten.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken ljuskälla passar i bordslampan?",
        a: "Kontrollera sockeln, oftast E14 eller E27, och hur många watt lampan tål i beskrivningen. En LED-lampa på några få watt ger samma ljus som en gammal 40-wattslampa och blir inte lika varm mot skärmen.",
      },
      {
        q: "Hur hög ska lampan på sängbordet vara?",
        a: "Mät från bordet till dina ögon när du sitter lutad mot gaveln. Där ska skärmens nederkant vara. Ett högt sängbord behöver en låg lampa och tvärtom.",
      },
      {
        q: "Hur rengör jag en lampskärm i tyg?",
        a: "Dammsug med borstmunstycke eller använd en klädrulle, inifrån och ut. Vatten lämnar lätt ringar i linne. Foten i keramik och glas torkas av med en lätt fuktad trasa när lampan är urkopplad.",
      },
    ],
  },

  "brevlador-paketlador": {
    intro: [
      "En brevlåda ska vara tät, gå att låsa och vara lätt att hitta för den som bär ut posten. Här finns brevlådor för väggen, postlådor som monteras genom väggen eller dörren så att du tömmer dem inifrån, en stolpe att sätta brevlådan på och paketlådor med inkast för både brev och paket.",
      "Får du ofta paket är en paketlåda värd sin plats. Budet lägger paketet i en lucka, och på de flesta lådor hindrar en spärr att det tas ut samma väg. Kontrollera största paketmåttet i beskrivningen och jämför med det du brukar beställa.",
      "Montera lådan så att regnet inte slår rakt in i inkastet, och skruva fast en paketlåda i marken eller väggen så att ingen kan bära i väg den. Galvaniserat och pulverlackat stål tål väder, och med dräneringshål i botten rinner vattnet ut.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Var ska brevlådan sitta?",
        a: "Posten ska kunna lämnas utan att brevbäraren behöver gå in på tomten, så i villaområden står lådan oftast vid tomtgränsen med inkastet mot gatan. Ungefär en meter över marken är en bra höjd. PostNord bestämmer om lådorna ska stå samlade på din gata, så fråga dem innan du flyttar eller sätter upp en ny.",
      },
      {
        q: "Nyckel eller kodlås?",
        a: "Med kodlås slipper familjen dela på nycklar, och koden går oftast att byta. Ett nyckellås är enklare och har ingen kod att glömma, men spara extranyckeln på ett säkert ställe. Smörj låset på hösten, så fryser det inte lika lätt.",
      },
      {
        q: "Hur stora paket får plats i en paketlåda?",
        a: "Titta på inkastets mått och inte på lådans. Det är öppningen som avgör vad budet kan lägga i. Ett paket som en skokartong går ofta ner, men långa och platta paket kan fastna. Större leveranser går till ombudet som vanligt.",
      },
      {
        q: "Hur monterar jag en brevlåda genom väggen?",
        a: "Mät väggens tjocklek först och jämför med vad lådan är gjord för. Såga hålet så att det lutar svagt utåt, så att vatten rinner ut och inte in, och täta runt om. Kontrollera att det inte går el eller bärande reglar där du ska såga, och ta hjälp av en hantverkare om du är osäker.",
      },
    ],
  },

  "campingstolar-campingbord": {
    intro: [
      "Bra stolar gör campingen till semester. Här finns hopfällbara campingstolar med armstöd och mugghållare, dubbelstolar för två, lätta stolar för ryggsäcken, bord i aluminium med rullskiva och campingkök med hyllor och vindskydd.",
      "Väg nyttan mot vikten. Kör ni bil fram till tältet kan stolen få ha hög rygg och kylficka. Ska den bäras är varje hekto viktigt, och då är en låg stol med aluminiumstänger rätt. Sitthöjden avgör om knäna trivs vid bordet.",
      "Ett bord med ställbara ben står plant även på en sluttande plats. Aluminium tål värme och väta, medan HDPE är lätt att torka av. Fäll ihop allt torrt, annars luktar väskan nästa sommar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket bär en campingstol?",
        a: "Läs maxvikten i beskrivningen och välj en med marginal, för en stol belastas mer när man sätter sig tungt. Stå aldrig på den. Kontrollera nitar och sömmar inför varje säsong.",
      },
      {
        q: "Vilket campingbord passar till fyra personer?",
        a: "Räkna med ungefär 60 cm bordskant per person, alltså en skiva runt 120 cm. Ett bord som viks på mitten är smidigast att packa. Kontrollera att bordet är lika högt som stolarna är gjorda för.",
      },
      {
        q: "Kan jag ställa stormköket på bordet?",
        a: "Ja, på en skiva av aluminium, men lägg ett underlag under köket och håll det borta från tältduken. En skiva av plast smälter. Laga aldrig mat inne i tältet, för koloxid märks inte.",
      },
    ],
  },

  cykelstall: {
    intro: [
      "En cykel som lutar mot väggen faller förr eller senare. Här finns golvställ som håller bakhjulet, rader för flera cyklar i garaget, ställ där cykeln parkeras på höjden, fällbara väggkrokar och en cykellyft som hissar upp den i taket.",
      "Välj efter hur ofta cykeln används. Vardagscykeln vill du bara rulla in i ett golvställ. Racern som vilar över vintern kan hänga på väggen eller i taket. Mät styrets bredd när flera cyklar ska stå bredvid varandra, för det är där de krockar.",
      "Kontrollera att däckets bredd passar. Ett ställ för smala däck håller inte en mountainbike, och en elcykel är för tung för en del väggkrokar. Skärmar, korgar och skivbromsar behöver plats så att de inte böjs.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Skadar det cykeln att hänga i hjulet?",
        a: "Nej, ett helt hjul klarar cykelns vikt. Undvik att hänga den i en ram av kolfiber eller i en bromsskiva. Hydrauliska bromsar kan kännas svampiga efter lång tid upp och ner, pumpa dem då ett par gånger.",
      },
      {
        q: "Var i lägenheten kan cykeln stå?",
        a: "Ett stående ställ tar ungefär lika mycket golv som en garderob. Lägg en matta under, för däcken drar in smuts. Cyklar får oftast inte stå i trapphuset, eftersom det är utrymningsväg.",
      },
      {
        q: "Hur fäster man ett cykelställ i väggen?",
        a: "I en regel eller i betong med rätt plugg. Räkna med cykelns vikt och att du drar i den varje dag. Sätt kroken så att du kan lyfta cykeln rakt upp utan att vrida ryggen.",
      },
    ],
  },

  "cykelvagnar-cykelkarror": {
    intro: [
      "En cykelkärra gör att bilen kan stå kvar vid storhandlingen. Här finns kärror med kapell och låda för last, enhjuliga modeller för skogsvägen, vagnar som också går att dra för hand och kärror för två barn. Vagnar för hunden hittar du under Hundvagnar.",
      "Kontrollera kopplingen mot din cykel. Fästet sitter antingen på bakaxeln eller på sadelstolpen, och elcyklar med tjock axel kan behöva en adapter. Hjulstorleken på cykeln står också i beskrivningen, eftersom kärran annars lutar.",
      "Lasta tungt längst ner och strax framför axeln. Stora hjul rullar lättare på grus, små gör kärran lägre och smidigare i hissen. Reflexer och en flagga på pinne gör att bilisterna ser dig, för en kärra är lägre än de tror.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket får man ha i en cykelkärra?",
        a: "Följ kärrans maxvikt och lägg ihop den med vad din cykel är godkänd för att dra. Bromssträckan blir längre med last, så prova på en tom gata först. Lasten ska vara fastspänd, inte bara täckt.",
      },
      {
        q: "Från vilken ålder får barn åka cykelvagn?",
        a: "När barnet sitter stadigt på egen hand, ofta runt ett år, och enligt åldern i beskrivningen. Barnet ska ha hjälm och bälte. Lägg inte lösa saker i samma utrymme.",
      },
      {
        q: "Behöver cykelkärran lyse?",
        a: "I mörker ska ekipaget synas bakifrån. Skymmer kärran cykelns baklykta behöver den en egen, och röd reflex bakåt ska finnas. Orange reflexer på sidorna gör stor skillnad i korsningar.",
      },
    ],
  },

  "cyklar-cykeltillbehor": {
    intro: [
      "Här samlar vi cyklarna och det som hör till dem: mountainbikes, cruisercyklar, damcyklar och barncyklar, cykelkärror för last, pakethållarväskor, ramväskor och sadelväskor, hårda väskor för cykeln på flyget, cykellås, cykelpumpar, sadlar, pedaler och handtag, mekställ, en cykellyft för taket, ett cykeltält och displayer till elcykeln. Cykelvagnar & cykelkärror och Cykelställ har egna sidor.",
      "En cykelkärra gör cykeln till ett lastfordon: fästet sitter kvar på cykeln, och kärran lossas när du är framme. Väskor på pakethållaren och i ramen håller ryggen fri, medan en ryggsäck med vätskeblåsa passar på stigen. En golvpump med manometer fyller däcken snabbt hemma, och en liten elektrisk pump som stannar vid inställt tryck ryms i väskan.",
      "Välj cykelstorlek efter kroppen och inte bara efter hjulen. Ett barn som är nybörjare ska nå marken med båda fötterna när det sitter på sadeln, och stödhjulen tas av när balansen sitter. En cruiser eller damcykel med korg och pakethållare är gjord för vardagen i stan, och en mountainbike med grova däck för grus och stig.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Passar cykelpumpen min ventil?",
        a: "Titta på ventilen. Schrader är samma som på bilen, och Presta är smal med en liten mutter som skruvas upp först. Ett dubbelt pumphuvud passar båda. Kontrollera vilket tryck som står på däckets sida innan du pumpar.",
      },
      {
        q: "Hur lastar jag en cykelkärra?",
        a: "Lägg det tunga i botten och över hjulaxeln, så går kärran stadigt och drar inte i cykeln. Spänn fast lasten och håll dig under maxlasten i beskrivningen. Med last blir bromssträckan längre, så sänk farten i nedförsbackar.",
      },
      {
        q: "Vilket cykellås ska jag välja?",
        a: "Ett kättinglås går runt hjul, ram och en fast stolpe på en gång. Ett vikbart lås fälls ihop till ett litet paket och får plats i ett fäste på ramen. Lås alltid ramen, inte bara hjulet, mot något som sitter fast.",
      },
    ],
  },

  darttavlor: {
    intro: [
      "En darttavla kräver en vägg och två och en halv meter golv, och sedan sköter resten sig självt. Här finns klassiska tavlor i sisal för stålpilar, elektroniska darttavlor som räknar poängen åt er och tavlor i skåp som skyddar väggen och samlar pilarna.",
      "Sisal låter mjukt, hålen sluter sig och pilarna är av stål. En elektronisk tavla använder pilar med plastspets, har många spel inlagda och passar när barn är med. Mitten av tavlan ska sitta 173 cm över golvet, och kastlinjen går 237 cm från tavlan för stålpilar och 244 cm för plastspetsar.",
      "Skydda väggen. En skyddsring eller ett skåp fångar missarna, och en matta på golvet räddar både pilar och parkett. Häng inte tavlan på en dörr som någon kan öppna.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur högt ska darttavlan hänga?",
        a: "Mitten på bullseye ska vara 173 cm över golvet. Avståndet till kastlinjen är 237 cm med stålpilar och 244 cm med elektronisk tavla. Mät från tavlans framsida, inte från väggen.",
      },
      {
        q: "Vad är skillnaden mellan sisal och elektronisk tavla?",
        a: "På sisal räknar ni själva och pilarna sitter i fibern. En elektronisk tavla har små hål för plastspetsar, räknar poäng och visar vems tur det är. Stålpilar förstör en elektronisk tavla.",
      },
      {
        q: "Hur får jag en sisaltavla att hålla längre?",
        a: "Vrid nummerringen en gång i månaden så att slitaget fördelas, och ta ur pilarna med en lätt vridning. Blöt aldrig tavlan. Fibern sväller och kan släppa från ringen.",
      },
    ],
  },

  dieselvarmare: {
    intro: [
      "En dieselvärmare ger torr och jämn värme där det saknas element: i garaget, husbilen, husvagnen, skåpbilen eller båten. Här samlar vi portabla värmare med inbyggd tank, värmare med separat tank för fast montering, och tillbehör som avgasrör, luftkanaler och kontrollpaneler.",
      "Portabel eller fast? En allt-i-ett har tank, fläkt och panel i samma låda med handtag, så den kan du flytta mellan garaget och bilen. En värmare med separat tank byggs in och passar den som ska ha värmen på samma ställe. Titta också på spänningen: personbilar och husbilar har normalt 12 volt, medan lastbilar ofta har 24.",
      "Värmen kommer ur bränslet, så jämför förbrukningen på full effekt i beskrivningen. Liter per timme gånger nio ger ungefär effekten i kilowatt. Ett litet utrymme med isolering behöver mycket mindre än ett kallt garage.",
      "Avgaserna ska alltid ut i det fria. De innehåller kolmonoxid, som varken syns eller luktar. Kör aldrig värmaren inne i ett stängt garage utan att avgasröret går ut, håll den borta från bensinångor och ha en egen kolmonoxidvarnare där någon sover. Låt en kunnig person montera en fast installation.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket diesel drar en dieselvärmare på en natt?",
        a: "Ta förbrukningen i beskrivningen gånger antalet timmar. Drar värmaren 0,3 liter i timmen blir det 3 liter på tio timmar. På låg effekt går det åt mindre.",
      },
      {
        q: "Kan man använda en dieselvärmare i garaget?",
        a: "Ja, om avgasröret leds ut i det fria och det inte finns bensinångor i rummet. Ställ värmaren stadigt på ett underlag som inte brinner, håll fritt framför varmluften och lämna den inte utan tillsyn. Fråga gärna ditt försäkringsbolag vad som gäller hos dem.",
      },
      {
        q: "Går en dieselvärmare på 230 volt?",
        a: "Värmaren går på 12 eller 24 volt. I garaget behövs därför en nätadapter eller ett bilbatteri. Läs i beskrivningen om en adapter följer med. Köper du en separat ska den klara startströmmen, eftersom glödstiftet drar mest när värmaren tänds.",
      },
      {
        q: "Hur mycket ström drar den ur batteriet?",
        a: "Mest vid start, när glödstiftet värms. Sedan går det åt ström till fläkten och bränslepumpen. Ska värmaren gå hela natten är ett fritidsbatteri bättre än startbatteriet. Stäng alltid av på panelen och låt värmaren kyla ner sig själv innan du bryter strömmen.",
      },
    ],
  },

  "diskhoar-diskbankar": {
    intro: [
      "Diskhon används varje dag i många år, så det lönar sig att välja rätt från början. Här finns diskhoar för köket i rostfritt stål, svart stål och granitkomposit, och fristående rostfria diskbänkar med kran och underhylla till storköket, tvättstugan, verkstaden och uteköket.",
      "En toppmonterad diskho läggs ner i hålet och vilar på kanten, och den går att sätta i nästan vilken bänkskiva som helst. En undermonterad fästs underifrån, så att smulor kan torkas rakt ner i hon. Den kräver en skiva som tål vatten i kanten, till exempel sten eller komposit.",
      "Mät skåpet under. Hon ska vara några centimeter smalare än skåpets insida, och det ska finnas plats för vattenlås och avlopp bakom. En fristående diskbänk ställs på plats och kopplas till vatten och avlopp, och justerbara fötter hjälper om golvet lutar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Rostfritt eller granitkomposit?",
        a: "Rostfritt stål tål värme och slag, men det visar repor och kalk. Granitkomposit är tystare och döljer repor bra, men kan spricka om något tungt tappas i den. Välj svart om du vill att hon ska synas, och borstat stål om den ska smälta in.",
      },
      {
        q: "Hur många hoar behöver jag?",
        a: "Hemma räcker en stor ho för de flesta, särskilt om du har diskmaskin, eftersom plåtar och grytor får plats. I ett storkök används tre hoar i rad: en för att diska, en för att skölja och en för att desinficera. Fråga kommunen vad som gäller för din verksamhet.",
      },
      {
        q: "Får jag koppla in diskbänken själv?",
        a: "Att byta till en likadan på samma plats klarar många själva. Ska rören dras om bör ett auktoriserat VVS-företag göra det, för försäkringen kan kräva att arbetet är gjort enligt branschreglerna. Kontrollera anslutningarnas mått först: tumgänga och svenska mått passar inte alltid ihop utan övergång.",
      },
      {
        q: "Hur sköter jag en rostfri diskho?",
        a: "Skölj och torka torrt, så slipper du kalkfläckar. Använd en mjuk svamp längs borstningen och aldrig stålull, som kan lämna rost efter sig. Skölj bort klor och salt direkt, eftersom de kan ge små prickar i stålet.",
      },
    ],
  },

  "duschset-takduschar": {
    intro: [
      "En takdusch känns som varmt sommarregn, och handduschen behövs när håret ska sköljas. Här finns kompletta duschset med båda, duschpaneler i rostfritt stål med strålar för rygg och axlar och väggmonterade set i mattsvart, krom och borstad yta.",
      "Mät takhöjden. Takduschen vill sitta minst 20 cm över huvudet på den som är längst, och den som är kort ska ändå nå reglaget. En duschpanel byter ut hela paketet på väggen och passar när du inte vill öppna kaklet.",
      "Vattentrycket avgör hur bra det blir. En bred takdusch behöver mer flöde än en handdusch, och i ett hus med lågt tryck är en mindre dusch ofta skönare. Silikonmunstycken gnuggar du rena från kalk med tummen.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan jag byta till takdusch utan att renovera?",
        a: "Ja, om du har en vanlig blandare på väggen. Duschset med stång skruvas på blandarens anslutning och fästs i väggen med ett par hål. Täta skruvhålen med våtrumssilikon.",
      },
      {
        q: "Passar en duschpanel mina rör?",
        a: "Panelen ansluts till varmt och kallt vatten där blandaren sitter i dag. Kontrollera avståndet och att panelen täcker hålen efter den gamla. Slangarna mellan rör och panel följer oftast med, men läs i beskrivningen.",
      },
      {
        q: "Hur tar jag bort kalk från duschmunstycket?",
        a: "Blanda lika delar ättika och vatten i en påse, knyt den runt munstycket och låt stå en timme. På mattsvart och mässingsfärgad yta räcker en kort stund, för syra kan ta på färgen. Skölj noga.",
      },
    ],
  },

  "duschvaggar-duschdorrar": {
    intro: [
      "Glas håller vattnet där det ska vara utan att badrummet krymper. Här finns fasta duschväggar, duschdörrar som skjuts eller viks, och väggar som monteras på badkarskanten så att draperiet kan slängas.",
      "Mät öppningen upptill, i mitten och nertill, för väggar är sällan raka. Använd det minsta måttet och kontrollera hur mycket profilen kan justeras. En dörr som svänger ut behöver fri golvyta, medan en skjutdörr eller vikvägg passar ett trångt badrum.",
      "Härdat glas i 6 mm känns stadigt med ram. Ramlösa dörrar behöver tjockare glas och bra gångjärn. En skrapa efter varje dusch tar tio sekunder och sparar en timmes kalkskrubbande i månaden.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Är härdat glas farligt om det går sönder?",
        a: "Härdat glas är gjort för att falla sönder i små bitar utan vassa skärvor. Det tål slag mitt på men är känsligt på kanterna, så ställ aldrig ner glaset direkt på klinker när du monterar.",
      },
      {
        q: "Hur tätar jag en duschvägg?",
        a: "Fäst profilen med våtrumssilikon mot kakel och golv på utsidan och låt den torka ett dygn. Lägg inte silikon på insidan längst ner, för då kan vatten bli stående i profilen.",
      },
      {
        q: "Får jag borra i våtrumsväggen?",
        a: "Borra så få hål som möjligt och aldrig i golvet. Fyll hålet med silikon innan pluggen trycks i och en gång till runt skruven. Branschreglerna beskriver hur det ska göras för att försäkringen ska gälla.",
      },
    ],
  },

  "dynboxar-forvaringsboxar": {
    intro: [
      "Dynor som får ligga ute hela sommaren blir fläckiga och tunga av fukt. En dynbox på uteplatsen gör att de faktiskt plockas undan. Här finns boxar i galvad stål och i plast med träutseende, trälådor på hjul och flätade boxar som också fungerar som bord.",
      "Mät dynorna staplade, inte en och en. En låda runt 350 liter rymmer dynorna till en mindre grupp, men långa soffdynor kräver att lådan är lika lång invändigt. Gasfjädrar håller locket uppe medan du fyller på, och ett lås håller nyfikna borta.",
      "Ställ boxen plant och en bit upp från marken. Då kommer luft under och vatten rinner undan. Ett lock som lutar eller har kant leder bort regnet, men lägg ändå in dynorna torra.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Är en dynbox helt vattentät?",
        a: "De flesta skyddar mot regn men inte mot fukt i luften. Räkna med att det kan bli kondens, särskilt på våren och hösten. Vädra lådan soliga dagar och lägg dynorna på en list så att de inte ligger mot botten.",
      },
      {
        q: "Kan man sitta på en dynbox?",
        a: "Bara om det står att locket är gjort som sits. Kontrollera maxlasten. Ett vanligt lock bågnar och slutar täta om någon ställer sig på det.",
      },
      {
        q: "Vad kan man ha i en förvaringsbox ute?",
        a: "Dynor, leksaker, krukor, slangar och redskap. Förvara inte bensin, gasol eller batterier i den, för en stängd låda i solen blir mycket varm.",
      },
    ],
  },

  "elbilsladdare-laddkablar": {
    intro: [
      "Hemmaladdning är billigast och skonsammast för batteriet, om utrustningen är rätt. Här finns laddstationer för väggen, bärbara laddare med CEE-kontakt som kan följa med till stugan, och laddkablar typ 2 för publika stolpar.",
      "Bilens inbyggda laddare bestämmer farten. Tar den emot 11 kW hjälper det inte att köpa en kabel för 22, men det skadar inte heller. Kontrollera om huset har en eller tre faser och vilken huvudsäkring du har innan du väljer effekt.",
      "En kabel för 32 A är tyngre än en för 16 A men räcker längre om du byter bil. Mät från stolpen till bilens lucka och lägg till en meter, så att kabeln kan ligga på marken utan att dras. Vik den aldrig hårt i kyla.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Får jag installera laddboxen själv?",
        a: "Nej, en laddbox kopplas in av ett registrerat elinstallationsföretag. De kontrollerar jordfelsbrytare och huvudsäkring och kan föreslå lastbalansering, så att propparna inte går när ugnen är på.",
      },
      {
        q: "Kan man ladda elbilen i ett vanligt vägguttag?",
        a: "Det går i nödfall med låg ström, men ett vanligt uttag är inte gjort för full last timme efter timme och kan bli varmt. Låt en elektriker kontrollera uttaget, eller använd ett CEE-uttag.",
      },
      {
        q: "Passar en typ 2-kabel min bil?",
        a: "Typ 2 är standard för laddning med växelström i Europa, så nästan varje ny elbil och laddhybrid har det uttaget. Vissa äldre japanska bilar har typ 1. Titta i laddluckan innan du beställer.",
      },
    ],
  },

  fagelburar: {
    intro: [
      "En fågel ska kunna flyga, klättra och vila i sin bur. Här finns burar på ställ med hjul, burar med öppningsbar topp och lekplats, modeller med skiljevägg för två fåglar, en bur i trä med bo och ett fristående fågelställ för tiden utanför buren.",
      "Bredden är viktigare än höjden, för små fåglar flyger åt sidan. Kontrollera avståndet mellan gallret: en undulat behöver tätare spjälor än en papegoja, som i sin tur behöver kraftigare tråd. Jordbruksverket har minimimått för olika arter, så läs dem innan du väljer.",
      "Ställ buren i ögonhöjd mot en vägg, utan drag och direkt sol, och inte i köket där stekångor kan vara farliga. Utdragbar bricka sparar tid varje dag. Hjul gör det lätt att städa under och att flytta fågeln dit familjen är.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor bur behöver en undulat?",
        a: "Så stor som möjligt, och minst det mått som Jordbruksverket anger för arten och antalet fåglar. Undulater är flockdjur och ska inte bo ensamma, så räkna på två från början. Daglig flygtid utanför buren behövs också.",
      },
      {
        q: "Hur ofta ska fågelburen rengöras?",
        a: "Byt vatten och papper varje dag, diska skålar och pinnar varje vecka och torka av hela buren en gång i månaden. Använd varmt vatten och mild såpa, aldrig spray med stark doft.",
      },
      {
        q: "Vad ska finnas i buren?",
        a: "Sittpinnar i olika tjocklek och gärna i naturligt trä, mat och vatten på var sin sida, något att gnaga på och en leksak som byts ut. Ställ inte skålarna under en pinne.",
      },
    ],
  },

  "fagelmatare-fladdermusholkar": {
    intro: [
      "En matare utanför köksfönstret ger liv i trädgården hela vintern. Här finns fågelmatare i trä på stativ, matarstationer med krokar för talgbollar och nötter, matare med kamera som känner igen arterna och holkar för fladdermöss.",
      "Ställ mataren någon meter från buskar, så att fåglarna har skydd men katten inte kan smyga nära. Placera den antingen tätt intill fönstret eller en bra bit bort, för det är på mellanavstånd fåglar flyger in i rutan.",
      "Fladdermöss äter mygg i stora mängder. Holken ska sitta högt, minst tre meter upp, på en solig vägg eller stam med fri inflygning. Den behöver inget golv och ingen inredning, och det kan ta en sommar eller två innan den blir bebodd.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "När ska man börja mata fåglar?",
        a: "När marken fryser eller blir snötäckt, och sedan hela vintern utan uppehåll. Fåglarna lägger upp sina rundor efter maten. På våren trappar du ner när insekterna kommer.",
      },
      {
        q: "Vad ska jag lägga i fågelmataren?",
        a: "Solrosfrön passar de flesta småfåglar, talg och jordnötter ger energi i kyla och äpplen tas av trastar. Undvik saltade nötter och bröd. Häng upp talgbollar utan nät, för fåglar kan fastna.",
      },
      {
        q: "Hur ofta ska mataren rengöras?",
        a: "Ungefär varannan vecka. Sopa bort gammalt frö, borsta med varmt vatten och låt den torka. Smuts och spillning sprider sjukdomar mellan fåglarna, så gör det direkt om du ser en sjuk fågel.",
      },
    ],
  },

  fargsprutor: {
    intro: [
      "En färgspruta gör störst nytta när det är mycket som ska målas. Här finns airless färgsprutor på stativ eller vagn för väggar, tak och fasader, sprutpistoler som drivs av en kompressor, tryckbehållare för dig som målar mycket och slangar, munstycken och pistoler som reservdelar.",
      "Välj efter jobbet. En airless färgspruta pressar ut färgen med högt tryck och utan luft, och passar stora ytor och tjock väggfärg. En sprutpistol för tryckluft finfördelar färgen och ger en slät yta på snickerier, men kompressorn måste orka med den luftmängd som pistolen kräver.",
      "Förarbetet tar längst tid. Täck allt som inte ska målas, sila färgen och prova på en kartong tills strålen är jämn. Håll pistolen vinkelrätt mot väggen på ungefär 30 cm avstånd och låt stråken överlappa. Bär andningsskydd, och rikta aldrig en airless spruta mot någon: trycket kan pressa in färg under huden.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan airless och HVLP?",
        a: "En airless färgspruta trycker ut färgen genom ett litet hål med högt tryck och täcker stora ytor snabbt. HVLP använder mycket luft med lågt tryck. Det går långsammare men ger mindre färgdimma och en jämnare yta på dörrar, lister och möbler. HVLP kräver en kompressor, det gör inte airless.",
      },
      {
        q: "Vilket munstycke ska jag ha?",
        a: "Numret på ett airlessmunstycke säger två saker. Första siffran gånger fem är strålens bredd i centimeter, och de två sista är hålets storlek i tusendels tum. Ett 517 ger alltså en stråle på omkring 25 cm och passar väggfärg. Till lack på snickerier väljer du ett mindre hål.",
      },
      {
        q: "Kan jag spruta vanlig väggfärg?",
        a: "Ja, med en airless färgspruta går det ofta utan att späda. Läs på burken vad färgtillverkaren säger om sprutning, munstycke och tryck. I en sprutpistol för tryckluft behöver väggfärg nästan alltid spädas, och den ska alltid silas.",
      },
      {
        q: "Hur gör jag rent färgsprutan?",
        a: "Gör det direkt, innan färgen torkar. Släpp ut trycket och kör sedan vatten genom slang och pistol om färgen är vattenburen, eller rätt lösningsmedel om den är oljebaserad, tills det som kommer ut är klart. Ta isär munstycke och filter och borsta dem rena.",
      },
      {
        q: "Hur stor kompressor behöver jag till sprutpistolen?",
        a: "Titta på pistolens luftförbrukning i liter per minut. Kompressorn ska leverera mer än så vid arbetstrycket, annars sjunker trycket och färgen spottar. En LVLP-pistol drar mindre luft än en HVLP-pistol och passar därför en mindre kompressor.",
      },
    ],
  },

  forvaringslador: {
    intro: [
      "Lådor med lock håller damm borta och gör att saker går att stapla i stället för att travas. Här finns hopfällbara förvaringslådor som viks platta när de är tomma, låga lådor som går in under sängen, flätade korgar och små staplingsbara lådor till skruv och pyssel.",
      "Bestäm var lådan ska stå innan du väljer liter. Mät hyllans djup och höjd, och fritt utrymme under sängen. En låda på hjul är lätt att dra fram även när den är full, medan en stor låda utan hjul snabbt blir för tung att lyfta.",
      "Genomskinlig plast visar vad som ligger i. Är lådorna färgade eller flätade hjälper en etikett på kortsidan. Kläder som ska ligga över säsongen ska vara tvättade och helt torra, annars sätter sig lukten.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur många liter behöver jag?",
        a: "Runt 45 liter rymmer sängkläder till en säng eller en säsongs barnkläder. Böcker och verktyg väger mer, så ta en mindre låda till dem. Under sängen är höjden viktigare än volymen.",
      },
      {
        q: "Kan lådorna stå i ett kallt förråd?",
        a: "Plasten klarar kyla, men den blir sprödare när det är många minusgrader, så lyft försiktigt. Lägg i en påse med torkmedel och ställ lådorna en bit från väggen, så att det inte blir fuktigt i dem.",
      },
      {
        q: "Hur högt kan man stapla?",
        a: "Ställ den tunga lådan längst ner och stapla inte högre än att du når locket. Ett lock som bågnar är ett tecken på att lådan under bär för mycket.",
      },
    ],
  },

  fotbollsmal: {
    intro: [
      "Med ett eget fotbollsmål blir sparkandet i trädgården en match på riktigt. Här finns mål med nät i olika storlekar: popup-mål som viks ihop och bärs i en väska, hopfällbara minimål, mål i stål, metall och plast för gräsmattan, och mål med barriärnät som stoppar skotten som går utanför.",
      "Välj storlek efter barnens ålder och hur stor gräsmattan är. Det behövs plats för ansats framför målet och lite luft bakom nätet. Vänd målet så att skotten går bort från fönster, växthus och gata. Kontrollera måtten i beskrivningen, och åldern där den är angiven.",
      "Förankra alltid målet, även ett litet. Markpinnar är gjorda för gräs, så läs i beskrivningen om målet också får stå på sand eller grus. Vadderade stolpar är snällare mot den som springer in i dem. Låt ingen klättra på målet eller hänga i ribban, och lägg ner det när det blåser hårt.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken storlek på fotbollsmål ska jag välja?",
        a: "Till förskolebarn räcker ett lågt popup-mål eller minimål, som också är lätt att plocka undan. För skolbarn är det roligare med ett mål som målvakten kan stå i. Ska två lag spela behövs ett mål i varje ände. Som jämförelse är ett fullstort mål 7,32 × 2,44 meter och ett futsalmål 3 × 2 meter.",
      },
      {
        q: "Hur förankrar jag målet?",
        a: "Tryck ner markpinnarna vid bottenröret så djupt de går, och dra sedan i målet för att känna att det sitter. På hårt underlag kan du lägga sandsäckar över bottenröret. Kontrollera förankringen före varje match, och läs i beskrivningen om pinnar följer med.",
      },
      {
        q: "Kan fotbollsmålet stå ute året runt?",
        a: "En ram i pulverlackerad eller målad metall klarar regn, men nät och tyg håller längre om de slipper vintern. Ta in popup-mål efter speldagen. Ta ner nätet innan snön kommer, för tung snö i nätet kan böja ramen.",
      },
      {
        q: "Vad är ett mål med barriärnät?",
        a: "Det är ett mål med ett högre och bredare nät runt om, som stoppar bollen när skottet missar. Det passar när tomten gränsar mot en väg eller en granne. Barriärnätet tar betydligt mer plats än själva målet och spänns upp med linor, så mät ytan innan du beställer och läs vilket underlag det är gjort för.",
      },
      {
        q: "Vad är skillnaden mellan ett fotbollsmål och en rebounder?",
        a: "Ett mål fångar bollen i nätet. En rebounder studsar tillbaka den, så att du kan träna passningar och mottagningar på egen hand. Rebounders ligger i kategorin Bollsport.",
      },
    ],
  },

  "gardinstanger-gardinskenor": {
    intro: [
      "Rätt stång får fönstret att se större ut. Här finns dubbla gardinstänger där en tunn och en mörkläggande gardin hänger på var sin stång, skenor i aluminium för tak och vägg, och panelgardiner som skjuts åt sidan i en skena.",
      "Mät fönstret och lägg till omkring 20 cm på varje sida. Då kan gardinerna dras undan helt och släppa in allt ljus. Sätter du stången nära taket upplevs rummet högre. En utdragbar stång ställs in på plats, medan en skena kan kapas med bågfil.",
      "Panelgardiner passar breda fönsterpartier och altandörrar, och fungerar också som rumsdelare. Vill du ha det mörkt i sovrummet är det tyget som avgör, inte stången, så leta efter ordet mörkläggande.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur många fästen behövs?",
        a: "Ett i varje ände och ett i mitten när stången är längre än ungefär 150 cm eller gardinerna är tunga. Då slipper du en stång som hänger ner. Använd plugg som passar väggen.",
      },
      {
        q: "Vad är bäst, gardinstång eller gardinskena?",
        a: "En stång syns och blir en del av inredningen. En skena är diskret, klarar långa mått och låter gardinen gå hela vägen utan att fastna i ett fäste. I tak är skenan nästan alltid enklare.",
      },
      {
        q: "Hur långa ska gardinerna vara?",
        a: "Låt dem sluta någon centimeter över golvet eller precis nudda det. Mät från stången eller skenan, inte från fönstret, och räkna in ringar eller glidkrokar.",
      },
    ],
  },

  gungstallningar: {
    intro: [
      "En gungställning används år efter år, från de första försiktiga gungturerna till tävlingar om vem som kommer högst. Här finns gungställningar med A-ram i stål, kompisgungor och fågelbogungor med plats för mer än ett barn, klätterkupoler med gunga och beslag för dig som bygger din egen i trä.",
      "Välj plats innan du väljer gunga. Det ska vara fritt minst två meter åt alla håll, och marken ska vara plan och mjuk: gräs, sand eller bark, aldrig sten eller trall. Ställ gärna gungorna så att de syns från köksfönstret.",
      "Benen ska förankras, också på en ställning som känns tung. Markankare skruvas eller slås ner i gräset, och i lös jord behövs djupare fästen. Titta på vikten per sits och hur mycket hela ställningen bär, för det skiljer mellan en för småbarn och en där hela kvarteret gungar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Från vilken ålder passar en gungställning?",
        a: "Vanliga gungor är ofta märkta från tre år. Yngre barn behöver en sits med rygg och sele. En kompisgunga är lättare för små barn, eftersom de kan ligga eller sitta tillsammans med ett äldre syskon. Kontrollera åldern i beskrivningen.",
      },
      {
        q: "Vad är en kompisgunga?",
        a: "En rund eller avlång gunga med stor yta, även kallad fågelbogunga eller nästgunga. Den hänger i rep och går både att sitta och ligga i. En vadderad ring med tyg eller nät i mitten gör den mjukare än en hård sits om någon kommer i vägen.",
      },
      {
        q: "Behöver gungställningen förankras?",
        a: "Ja. När barnen gungar i takt lyfter benen på andra sidan. Använd de markankare som följer med och kontrollera dem på våren, när tjälen har gått ur marken. En gungställning ska inte stå på altan eller asfalt.",
      },
      {
        q: "Kan jag bygga en egen gungställning?",
        a: "Ja, med A-ramsfästen och virke. Varje fäste håller ihop två ben och toppbalken, så du behöver ett i varje ände. Använd virke i den dimension som fästet är gjort för, tryckimpregnerat om det ska stå i gräs. Ju längre balk du väljer, desto grövre ska den vara.",
      },
      {
        q: "Hur sköter jag en gungställning?",
        a: "Dra åt bultarna på våren och en gång till mitt i sommaren. Titta på rep och krokar där de nöts och byt det som är slitet. Slipa bort rost på stålet och bättra med färg. Ta in sitsar av tyg på vintern, så håller de längre.",
      },
    ],
  },

  gungstolar: {
    intro: [
      "En gungstol lugnar, både den som ammar på natten och den som läser på kvällen. Här finns gungstolar och gungfåtöljer i teddy, bouclé, linnelook, manchester och sammet, med medar i trä eller stativ i metall, med lös fotpall eller utdragbart fotstöd, och gungstolar för uteplatsen i trä, metall och konstrotting.",
      "Fötterna ska nå golvet med hela sulan, så att du kan styra gungningen. Ett högt ryggstöd ger nacken stöd när du lutar dig bakåt, och armstöd i rätt höjd avlastar axlarna. Det märks särskilt när du håller ett barn. Mät din vanliga fåtölj och jämför sitthöjden.",
      "Lämna plats bakom. Medarna rullar bakåt när du gungar, så räkna med ungefär 30 cm fritt till väggen. Filt under medarna skonar parketten, och en matta med kort lugg gör gungningen tystare.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken gungstol passar för amning?",
        a: "En med högt ryggstöd, mjuka armstöd och en sits som inte är för djup, så att ryggen får stöd samtidigt som fötterna står i golvet. En fotpall eller ett fotstöd avlastar benen. Ett tyg som går att torka av, eller ett överdrag som kan tas av, är bra att ha.",
      },
      {
        q: "Vad är skillnaden mellan gungstol och gungfåtölj?",
        a: "En klassisk gungstol står på böjda medar och har ofta en nätt sits i trä eller tyg. En gungfåtölj är stoppad som en fåtölj och bredare, och den har ofta ett fotstöd. Båda tar mer plats i rörelse än när de står still.",
      },
      {
        q: "Kan gungstolen stå ute?",
        a: "Bara om den är gjord för det. Gungstolar i konstrotting, metall och behandlat trä klarar en uteplats, men dynorna ska in när det regnar. En stoppad gungstol med medar i trä hör hemma inne, för fukt får både tyg och trä att ta skada.",
      },
      {
        q: "Repar gungstolen golvet?",
        a: "Medar i trä kan göra märken på ett mjukt golv, särskilt om det ligger grus under. Sätt filt på undersidan och byt den när den blir sliten. En tunn matta löser samma sak. Står stolen på en tjock matta gungar den trögare.",
      },
    ],
  },

  hammockar: {
    intro: [
      "I en hammock blir det lätt en kopp kaffe till. Här samlar vi hammockar för två och tre med tak och dynor, hammockar där ryggen fälls ner till en bädd, gungbänkar och verandagungor i trä som hängs i kedjor, och överdrag som skyddar när säsongen är slut.",
      "Mät platsen först. En hammock behöver fritt framför och bakom för att kunna gunga, ungefär en halv meter åt varje håll, och marken ska vara plan. Titta också på sitsens bredd. En tresits är gjord för tre, men det är bredden i centimeter som avgör hur bekvämt det blir.",
      "Taket går ofta att vinkla, så att du slipper solen i ögonen utan att flytta hela hammocken. Vill du kunna ligga ner väljer du en med bäddfunktion, där ryggstödet fälls ner i nivå med sitsen. En verandagunga behöver en bärande balk eller ett eget stativ.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket tål en hammock?",
        a: "Maxvikten står i beskrivningen och gäller hela sitsen, inte varje person. Räkna ihop vikten på dem som brukar sitta samtidigt och lägg på en marginal, eftersom gungandet belastar mer än att sitta still. Sätt dig lugnt och låt inte barnen hoppa ner i sitsen.",
      },
      {
        q: "Kan hammocken stå ute på vintern?",
        a: "Den mår bäst under tak eller i ett förråd. Måste den stå ute tar du in dynor och takduk och drar på ett överdrag som släpper igenom lite luft, så att det inte bildas kondens under. Dra åt skruvarna och smörj lederna på våren innan du börjar gunga igen.",
      },
      {
        q: "Vad är skillnaden mellan hammock och hängmatta?",
        a: "I Sverige är en hammock en gungande soffa med stativ, rygg och oftast tak. En hängmatta är en duk som hängs mellan två fästen och som du ligger i. På engelska betyder ordet hammock just hängmatta, och därför blandas de ibland ihop.",
      },
      {
        q: "Hur hänger jag upp en verandagunga?",
        a: "Fäst kedjorna i en bärande balk, aldrig i en panel eller en tunn regel, och använd genomgående bult eller kraftiga öglor som är gjorda för gungor. Räkna med gungans egen vikt och dem som sitter i den. Lämna fritt bakom, så att den inte slår i väggen. Är du osäker på balken är ett fristående stativ enklare.",
      },
      {
        q: "Hur sköter jag en gunga i trä?",
        a: "Olja eller lasera träet på våren och dra åt bultarna efter några veckors bruk, eftersom trä rör sig med vädret. Torka av pollen och fågelspillning direkt, annars blir det fläckar. Ställ gärna benen på plattor, så att de slipper stå i blött gräs.",
      },
    ],
  },

  "handfat-tvattstall": {
    intro: [
      "Handfatet är det du rör vid först varje morgon. Här finns ovala och rektangulära handfat i keramik som står på bänkskivan, halvt infällda modeller med kranhål, handfat för underlimning och små rostfria handfat med kran till verkstad och servering.",
      "Mät bänkens djup och var avloppet sitter. Ett handfat ovanpå skivan bygger höjd, så bänken behöver vara lägre än annars för att kanten ska hamna lagom högt. Ett underlimmat handfat är lättast att hålla rent, eftersom vattnet kan torkas rakt ner.",
      "Kontrollera om blandare och bottenventil ingår och om det finns hål för kran. Saknas kranhål behöver du en hög blandare vid sidan om eller en blandare i väggen. Keramik tål det mesta men inte att något tungt faller i det.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur högt ska handfatet sitta?",
        a: "Överkanten brukar hamna omkring 85 eller 90 cm över golvet. Är ni långa hemma höjer du det gärna några centimeter. Med ett handfat ovanpå bänken räknar du bänkens höjd plus handfatets.",
      },
      {
        q: "Får jag byta handfat själv?",
        a: "Att byta ett handfat mot ett nytt på samma plats klarar du om avstängningsventilerna fungerar. Ska rör dras om eller nya hål göras i ett våtrums golv eller vägg bör du anlita en VVS-montör, bland annat för försäkringens skull.",
      },
      {
        q: "Vad är skillnaden på bottenventil och push-ventil?",
        a: "Bottenventilen är hålet i botten där vattnet rinner ut. En push-ventil öppnas och stängs genom att du trycker på proppen. Har handfatet bräddavlopp ska ventilen också ha det.",
      },
    ],
  },

  "hangmattor-hangstolar": {
    intro: [
      "Lägg dig i en hängmatta eller sjunk ner i en hängstol. Här finns vadderade hängmattor med spridarbom, hängmattestativ i stål, hängstolar med eget stativ för en eller två personer, äggstolar i konstrotting och hängstolar i tyg och makramé som hängs i en krok. Till dem finns lösa ställ och överdrag.",
      "Med ett stativ slipper du leta efter två träd på rätt avstånd. Kontrollera att hängmattans längd passar stativet, från ögla till ögla, och att det är fritt runt om. En hängmatta med spridarbom ligger plan och är lätt att ta sig ner i, medan en utan bom sluter sig runt dig.",
      "En hängstol med stativ kan stå på altanen, i uterummet eller i vardagsrummet. Titta på maxvikten, korgens bredd och hur hög stommen är. Ska stolen hänga i taket måste kroken sitta i en bärande bjälke och vara gjord för en last som rör sig.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilket stativ passar min hängmatta?",
        a: "Mät hängmattan från ögla till ögla, med bommar och linor. Stativet ska ta den längden och tåla vikten. Med flyttbara krokar eller en ställbar bom passar samma stativ till hängmattor av olika längd. Hänger mattan i marken är stativet för kort, och är den spänd som en brits är det för långt.",
      },
      {
        q: "Hur hänger jag upp en hängmatta utan stativ?",
        a: "Mellan två kraftiga träd eller stolpar, med breda remmar som inte skadar barken. Fäst i ungefär brösthöjd, så att mattan hänger i en mjuk båge och mitten hamnar i sitthöjd när du sätter dig. Fäst aldrig i ett stuprör, ett räcke eller en smal stolpe.",
      },
      {
        q: "Hur mycket plats tar en hängstol?",
        a: "Stativet behöver en yta på ungefär en gånger en meter, och korgen gungar lite utanför. Räkna med en halv meter fritt åt varje håll. En hängstol för två är bredare, så mät dörröppningen om den ska in i ett rum.",
      },
      {
        q: "Kan hängstolen stå ute hela året?",
        a: "Konstrotting och pulverlackat stål tål regn och sol, men dynorna gör det inte. Ta in dem på natten och över vintern, och dra på ett överdrag. En hängstol i bomull, till exempel i makramé, ska hänga under tak.",
      },
      {
        q: "Kan två sitta i samma hängstol?",
        a: "Ja, om den är gjord för två. Då är korgen bredare och stativet kraftigare. Kontrollera maxvikten för hela stolen. En vanlig hängstol är gjord för en person, och det är inte bara vikten som avgör utan också balansen.",
      },
    ],
  },

  "hemmagym-kraftstationer": {
    intro: [
      "Ett hemmagym används om det står framme och går snabbt att komma igång med. Här finns kraftstationer med viktblock för hela kroppen, power racks och squatställ för skivstång, latsdrag, kabelmaskiner och dipsställningar som tar en liten bit golv.",
      "Mät takhöjden före bredden. Chins kräver att huvudet går över stången, och en skivstång är över två meter lång och behöver fri väg åt sidorna. Räkna också med golvet: en kraftstation med viktblock väger mycket på en liten yta, så lägg gummimattor under.",
      "Viktblock är enkla och trygga när du tränar själv, för de kan inte falla på dig. Ett rack ger större frihet men behöver säkerhetsstänger i rätt höjd. Väggmonterade modeller sparar plats om väggen är av betong eller har kraftiga reglar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är bäst för nybörjare, kraftstation eller rack?",
        a: "En kraftstation styr rörelsen, så du kan börja utan att lära dig tekniken för fria vikter. Ett power rack växer med dig om du vet att du vill lyfta skivstång. Det är vanligt att börja med det ena och komplettera med det andra.",
      },
      {
        q: "Hur mycket plats behöver ett hemmagym?",
        a: "Räkna maskinens mått plus en halv meter runt om, och mer där du kliver i och ur. För ett rack med skivstång behövs ungefär tre meter i bredd. Glöm inte höjden om du ska göra chins.",
      },
      {
        q: "Kan jag ha hemmagymmet i garaget?",
        a: "Ja, men kyla och fukt sätter sig på stål. Torka av stänger och lager, smörj gejderna och ha gärna en avfuktare. Golvet ska vara plant, för en kraftstation som vickar sliter snett.",
      },
    ],
  },

  "hoj-sankbara-skrivbord": {
    intro: [
      "Den som växlar mellan att sitta och stå slipper sitta still en hel dag. Ett höj- och sänkbart skrivbord gör det med en knapptryckning. Här finns kompletta elskrivbord med skiva, skrivbordsstativ där du lägger på din egen skiva och lätta ståbord på hjul.",
      "Ställ in höjden efter armbågarna. De ska vila i rät vinkel med axlarna nedsänkta, både sittande och stående. Är du lång eller kort är det bordets lägsta och översta läge du ska jämföra, inte bara hur brett det är.",
      "En motor räcker för en laptop och en skärm. Dubbla motorer lyfter jämnare och tål mer, vilket märks när bordet är brett eller skivan tung. Minneshöjder gör att bordet faktiskt används, för då är det ett tryck i stället för att leta efter rätt läge.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan jag använda min egen bordsskiva?",
        a: "Ja, ett skrivbordsstativ säljs utan skiva. Kontrollera att skivans mått passar stativet och att den är tjock nog för skruvarna, gärna minst 2 cm. Väg in skivan när du räknar på maxlasten.",
      },
      {
        q: "Hur länge ska man stå vid skrivbordet?",
        a: "Byt ställning ofta hellre än att stå länge. Börja med en kvart i taget någon gång på förmiddagen och på eftermiddagen. En mjuk matta under fötterna gör skillnad.",
      },
      {
        q: "Drar ett elskrivbord mycket ström?",
        a: "Nej. Motorn går bara de sekunder bordet rör sig, och i vila är förbrukningen mycket liten. Vill du vara säker kan du bryta strömmen med en grenkontakt.",
      },
    ],
  },

  "honsnat-stangsel": {
    intro: [
      "Rätt nät håller hönsen inne och räven ute. Här finns hönsnät och svetsat trådnät på rulle, vinylbelagda stängselnät till tomten, lantgårdsstängsel, elband och elstängselnät med stolpar.",
      "Maskstorleken är viktigare än höjden. En mård tar sig igenom förvånansvärt små hål, så välj fina maskor närmast marken. Svetsat nät är styvare och svårare att bita sönder än flätat, medan flätat nät följer ojämn mark bättre.",
      "Gräv ner nätet några decimeter eller vik ut det längs marken på utsidan, så kan inget djur gräva sig in. Galvat står emot rost, och en vinylbelagd tråd håller längre och syns mindre mot grönskan. Räkna med stolpar varannan till var tredje meter.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket nät går det åt?",
        a: "Mät runt hela inhägnaden och lägg till en tiondel för överlapp och hörn. Ska taket täckas mot hök räknar du ytan för sig. Köp hellre en rulle för mycket än att skarva mitt på en sida.",
      },
      {
        q: "Får man sätta elstängsel på sin tomt?",
        a: "Ja, men det ska vara ett godkänt aggregat och tydliga varningsskyltar där andra kan komma nära. Koppla aldrig stängslet direkt till elnätet. Håll det fritt från gräs, annars tappar det effekt.",
      },
      {
        q: "Hur klipper och fäster jag nätet?",
        a: "Använd sidavbitare eller bultsax och handskar, för trådändarna är vassa. Vik in kanten. Fäst med märlor i trästolpar och najtråd i metallstolpar, och sträck nätet lite i taget från ena hörnet.",
      },
    ],
  },

  hoppborgar: {
    intro: [
      "En hoppborg blåses upp på ett par minuter och tömmer ett kalas på överskottsenergi. Här finns hoppborgar med nät runt om, modeller med basketkorg och bollhav, och stora lekborgar med klättervägg och plaskdamm för varma dagar.",
      "Mät platsen med borgen uppblåst och lägg till ett par meter på varje sida. Marken ska vara plan och fri från sten och rötter. Fläkten går hela tiden, så du behöver ett uttag med jordfelsbrytare inom räckhåll och en förlängningssladd för utomhusbruk.",
      "Förankra alltid borgen i marken, också när det är lugnt. Vid vind ska den tömmas. Låt barn i ungefär samma storlek hoppa samtidigt och ta av skor, glasögon och smycken. En vuxen ska stå bredvid hela tiden.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket vind tål en hoppborg?",
        a: "Sluta hoppa när det blåser så att grenarna rör sig, ungefär 10 meter per sekund, och töm den då. En lätt hoppborg för hemmabruk kan lyfta även med pinnar i marken.",
      },
      {
        q: "Hur gör jag rent och förvarar hoppborgen?",
        a: "Sopa ur den, torka med ljummet vatten och milt diskmedel och låt fläkten gå tills allt är torrt. Vik ihop den torr och lägg den i sin väska på ett frostfritt ställe. Fukt i vecken blir mögel.",
      },
      {
        q: "Kan man använda hoppborgen inomhus?",
        a: "Ja, om taket är högt nog och fläkten får luft. Räkna borgens höjd plus ett barn som hoppar. Lägg en duk under så att golvet inte repas och håll borgen fri från väggar och lampor.",
      },
    ],
  },

  hornsoffor: {
    intro: [
      "En hörnsoffa använder hörnet i stället för mitten av rummet och ger plats att ligga utan att någon annan måste flytta på sig. Här finns L-formade hörnsoffor med schäslong, U-soffor för den stora familjen och modulsoffor där delarna ställs som du vill.",
      "Rita upp soffan på golvet med maskeringstejp innan du bestämmer dig. Mät båda sidorna av hörnet, och räkna med att du vill kunna gå förbi framför schäslongen. En vändbar schäslong flyttas till andra sidan när du möblerar om eller flyttar, och då spelar det mindre roll hur nästa rum ser ut.",
      "Sittdjupet känns mer än bredden. Djupa sitsar är gjorda för att krypa upp i, medan en grundare sits är lättare att resa sig ur. Manchester och chenille är mjuka och varma, linnelook ser stramare ut. Kommer soffan hoprullad eller i delar behöver skummet någon dag på sig att få rätt form.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad betyder vändbar schäslong?",
        a: "Att liggdelen kan monteras på höger eller vänster sida. På en soffa utan den möjligheten måste du välja rätt sida redan när du beställer, sett från den som står framför soffan.",
      },
      {
        q: "Hur får jag in soffan genom dörren?",
        a: "Mät dörrens bredd, trapphusets svängar och hissen, och jämför med kartongens mått i beskrivningen. Hörnsoffor levereras i delar, så det är måtten på varje del som avgör, inte hela soffans.",
      },
      {
        q: "Hur stor hörnsoffa får plats i mitt vardagsrum?",
        a: "Lämna ungefär 40 cm mellan soffa och soffbord och en gångväg runt 80 cm där ni passerar. Det som blir kvar längs väggarna är det mått soffan får ha.",
      },
    ],
  },

  "hundtrappor-hundramper": {
    intro: [
      "En hundtrappa eller hundramp gör att hunden slipper hoppa ner från soffan eller ur bilen. Hoppen sliter på lederna, och det märks mest på tunga, kortbenta och äldre hundar. Här finns hundtrappor till säng och soffa i trä, skum och plysch, hopfällbara hundramper och hundtrappor till bilen och trappor som katten också har glädje av.",
      "Mät höjden från golvet eller marken till kanten dit hunden ska. En ramp ska vara lång i förhållande till höjden: ju längre ramp, desto flackare lutning. För en hund med stela leder är en ramp ofta lättare än en trappa, medan en liten pigg hund klarar låga trappsteg bra.",
      "Titta på maxvikten och på ytan. Hunden måste få fäste, så leta efter matta, filt eller konstgräs där tassarna trampar. Till bilen är rampens egen vikt och det hopfällda måttet viktigt, för det är du som ska lyfta in den varje gång.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Trappa eller ramp?",
        a: "En ramp ger en jämn rörelse och passar hundar med artros, lång rygg eller osäkra steg. Den behöver mer plats på golvet. En trappa tar mindre plats och passar mindre hundar som redan går i trappor utan problem. Stegen ska vara så djupa att hela hunden kan stå stadigt.",
      },
      {
        q: "Hur lär jag hunden att använda den?",
        a: "Börja med rampen platt på golvet och belöna när hunden går över den. Höj den sedan lite i taget. Lägg godis på varje steg i en trappa och gå bredvid med handen nära. Tvinga aldrig hunden, och låt första riktiga försöket vara uppåt.",
      },
      {
        q: "Vilken ramp passar till min bil?",
        a: "Mät från marken till lastkanten. En låg kombi klarar sig med en kortare ramp, medan en suv behöver en lång för att det inte ska bli för brant. Kontrollera att rampen ligger säkert mot kanten utan att glida, och att den får plats hopfälld bredvid hunden.",
      },
      {
        q: "När behöver en hund en trappa?",
        a: "När den tvekar inför hoppet, landar tungt eller är kortbent med lång rygg, som en tax. Det är klokt att börja innan den får besvär. Haltar hunden eller verkar ha ont ska en veterinär titta på den först.",
      },
      {
        q: "Går en hundtrappa att tvätta?",
        a: "Trappor med avtagbart överdrag går oftast att tvätta, i maskin eller för hand. En matta som är limmad på trä dammsugs och torkas med en fuktad trasa. Låt allt torka innan hunden går där igen, för en våt yta är hal.",
      },
    ],
  },

  "hurtsar-arkivskap": {
    intro: [
      "En hurts tar hand om det som annars ligger framme på skrivbordet. Här finns smala hurtsar på hjul som rullas in under skivan, arkivskåp i stål med hängmappar och skåp som också blir en yta för skrivaren.",
      "Mät höjden under skrivbordet och dra av någon centimeter, så att hurtsen går att rulla ut. Djupet ska inte vara större än bordets, annars sticker lådorna ut mot knäna. Har du papper i pärmar behövs en hög låda eller en öppen hylla, hängmappar kräver skenor.",
      "Centrallås stänger lådorna med en enda nyckel, vilket är praktiskt när papper med personuppgifter ligger hemma. Stål tål mer och klarar tunga pappersbuntar, trä och laminat smälter in i ett vardagsrum med arbetsplats.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken storlek har hängmappar?",
        a: "I Sverige används A4, och då ska skenorna ligga med ungefär 33 cm mellanrum. Arkivskåp kan också vara gjorda för större format, så kontrollera i beskrivningen att det gäller A4.",
      },
      {
        q: "Behöver ett arkivskåp fästas i väggen?",
        a: "Ett högt skåp ska förankras, för tyngdpunkten flyttas framåt när en full låda dras ut. Öppna en låda i taget och fyll på nerifrån. En låg hurts på hjul står stadigt när hjulen är låsta.",
      },
      {
        q: "Går hurtsen att låsa?",
        a: "Läs i beskrivningen om låset gäller en låda eller hela hurtsen. Spara reservnyckeln på ett annat ställe än i lådan, och tänk på att ett lås på en hurts skyddar mot nyfikna, inte mot inbrott.",
      },
    ],
  },

  "hylsnyckelsatser-verktygssatser": {
    intro: [
      "En komplett hylsnyckelsats betyder att du slipper leta efter 13:an. Här finns satser i väska för bilen och hemmet, djupa och korta krafthylsor för mutterdragaren, spärrnycklar, kråkfotsnycklar för trånga ställen och isolerade verktyg för arbete vid spänning.",
      "Fästets storlek styr vad satsen duger till. 1/4 tum är för små skruvar, 3/8 är den mest användbara på bilen och 1/2 tum behövs till hjul och chassi. Europeiska bilar har millimetermått, medan amerikanska motorer och äldre maskiner ofta kräver tum.",
      "Använd krafthylsor till mutterdragaren. De är mörka, mjukare i stålet och spricker inte i splitter som en förkromad hylsa kan göra. En väska där varje hylsa har sin plats visar direkt om något saknas när du packar ihop.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken hylsnyckelsats ska jag börja med?",
        a: "En sats med både 1/4 och 1/2 tums fäste, metriska hylsor och en spärrnyckel täcker nästan allt hemma. Kontrollera att 10, 13, 17 och 19 mm finns med, för de går åt mest på en bil.",
      },
      {
        q: "Vad är skillnaden mellan krafthylsa och vanlig hylsa?",
        a: "En krafthylsa är gjord för slag från en mutterdragare och har tjockare väggar. En vanlig hylsa är hårdare och tunnare, får plats i trängre lägen och är till för handkraft.",
      },
      {
        q: "Vad betyder 72 tänder på en spärrnyckel?",
        a: "Att spärren hakar i varje femte grad. Ju fler tänder, desto mindre behöver du kunna vrida handtaget, vilket hjälper när det är trångt runt motorn.",
      },
    ],
  },

  "inspektionskameror-endoskop": {
    intro: [
      "Innan du river en vägg eller gräver i trädgården kan du titta efter. Här finns avloppskameror med lång kabel och skärm i väska, endoskop med styrbar spets för motorer och maskiner, och små kameror som kopplas till mobilen.",
      "Välj efter hålet och avståndet. Ett tändstiftshål kräver en sond på några få millimeter, medan ett avloppsrör vill ha en styv kabel som går att skjuta förbi böjar. En sändare på 512 Hz i kamerahuvudet gör att du kan hitta platsen från markytan.",
      "Ledad spets är värd mycket i en motor, där det du söker ofta sitter runt hörnet. Dubbla linser visar framåt och åt sidan utan att du drar ut kabeln. Inspelning gör det lätt att visa rörmokaren eller försäkringsbolaget vad du såg.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan jag inspektera mitt eget avlopp?",
        a: "Ja, från en rensbrunn eller golvbrunn. Spola igenom först, för kameran ser inget i smutsigt vatten. Skjut kabeln långsamt och tvinga den aldrig, särskilt inte tillbaka genom en böj. Tvätta den efteråt.",
      },
      {
        q: "Vad betyder 512 Hz på en avloppskamera?",
        a: "Kamerahuvudet sänder en signal som en mottagare ovan jord känner av. Då kan du märka ut exakt var stoppet eller skadan finns innan någon börjar gräva. Mottagaren säljs ibland separat.",
      },
      {
        q: "Vilken upplösning behöver ett endoskop?",
        a: "För att se sprickor och sot räcker 720p på en liten skärm. Viktigare är att bilden är skarp på nära håll, så kontrollera fokusavståndet, och att ljuset går att dimra mot blanka ytor.",
      },
    ],
  },

  insynsskydd: {
    intro: [
      "Ett insynsskydd gör att uteplatsen känns som din egen. Här finns konstgjord häck och murgröna på rulle till balkongräcket, fristående skärmar i stål och trä, skärmar med odlingslåda, sidomarkiser som dras ut vid behov och remsor och lameller till staketet.",
      "Börja med platsen. På en balkong passar en häck på rulle som fästs i räcket med buntband, eftersom den väger lite och inte kräver att du borrar. På altanen står en skärm stadigt om den skruvas i trallen, och i gräs används markspett. En skärm med odlingslåda hålls på plats av jordens tyngd.",
      "Tänk på vinden. Ett tätt insynsskydd tar emot mycket vind och drar i fästena, medan ett mönstrat eller glest släpper igenom den. Mät höjden när du sitter ner. Det är sällan man behöver mer än det som döljer den som sitter.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur högt får ett insynsskydd vara utan bygglov?",
        a: "Inom detaljplan får ett plank enligt Boverket vara högst 1,8 meter om det står inom 3,6 meter från huset, och högst 1,2 meter längre bort. Är det högre än 1,2 meter och står närmare tomtgränsen än 4,5 meter behöver du också grannens skriftliga ja. Ett vanligt glest staket kräver inget lov. Fråga kommunen om ditt område har egna regler.",
      },
      {
        q: "Hur fäster jag ett insynsskydd på balkongen?",
        a: "Buntband eller ståltråd räcker för en häck på räckets insida. Fäst i överkant och underkant med täta mellanrum, så att den inte fladdrar, och låt inget sticka ut utanför räcket. Bor du i hyresrätt eller bostadsrätt frågar du först, för det kan finnas regler om färg och höjd.",
      },
      {
        q: "Håller en konstgjord häck färgen?",
        a: "UV-behandlade blad håller färgen längre, men i starkt söderläge bleks plast med åren. Spola av dammet på våren. Häcken kan sitta kvar på vintern, men borsta bort tung snö så att nätet inte dras ner.",
      },
      {
        q: "Vad kan jag sätta på ett staket som redan står?",
        a: "Till ett nätstaket finns lameller och PVC-remsor som träs eller vävs in mellan trådarna. Mät maskornas bredd och staketets höjd först. En murgrönsmatta på rulle fungerar på både nät och spjälor, och den går att klippa till med en sax.",
      },
      {
        q: "Vilket insynsskydd tål blåst bäst?",
        a: "Ett som släpper igenom luft: en skärm med utskuret mönster, en spaljé eller en häck på nät. En sidomarkis ska rullas in när det blåser upp. Fristående skärmar behöver förankras i marken eller trallen, oavsett hur tunga de känns.",
      },
    ],
  },

  ismaskiner: {
    intro: [
      "Med en ismaskin tar isen inte slut mitt i festen. Här finns små ismaskiner för köksbänken som fylls med vatten för hand, större ismaskiner med isbehållare till kafé, bar och restaurang, iskrossar och maskiner som gör fin snöflingeis till desserter och drinkar.",
      "Räkna på hur mycket is du behöver den dagen det är som mest. Hemma räcker en liten maskin som gör en omgång på några minuter. Till en servering tittar du på kapaciteten per dygn och på hur mycket is behållaren rymmer. Varmt vatten och ett varmt rum gör att maskinen hinner mindre, så lägg på en marginal.",
      "En bänkmaskin behöver ett uttag och luft bakom sig. En större maskin ska ofta ha fast vatten och avlopp. Korgen i en liten ismaskin är inte en frys: isen smälter sakta och blir vatten som används igen, så flytta den till frysen om den ska sparas.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur snabbt gör en ismaskin is?",
        a: "En liten maskin för köksbänken gör en omgång på mellan sex och tjugo minuter, beroende på modellen och hur tjock isen ska bli, och fortsätter tills korgen är full. Häll bort den första omgången efter att maskinen har stått oanvänd. Kallt vatten går fortare än ljummet.",
      },
      {
        q: "Behöver ismaskinen vatten och avlopp?",
        a: "Små maskiner har en egen tank som du fyller på och tömmer. Större maskiner för restaurang kopplas ofta till kallvatten och avlopp. Kontrollera anslutningarna i beskrivningen och låt en rörmokare göra jobbet om det behövs ny dragning.",
      },
      {
        q: "Vad är skillnaden mellan isbitar och snöflingeis?",
        a: "Isbitar är hårda och smälter långsamt, så de passar i glaset. Snöflingeis är tunna flingor, mjuka som nysnö. Den används till desserter, och häller du mjölk, juice eller kaffe i tanken får isen smak redan när den görs.",
      },
      {
        q: "Hur rengör jag ismaskinen?",
        a: "Kör självrengöringen om den finns, och följ anvisningen för avkalkning. Töm tanken och torka ur den när maskinen ska stå, och låt locket stå öppet så att den torkar. Kalk gör maskinen långsammare, så rengör oftare om du har hårt vatten.",
      },
    ],
  },

  kabelskydd: {
    intro: [
      "En kabel tvärs över en gång är en olycka som väntar. En kabelramp gör den synlig och skyddar den från att köras sönder. Här finns låga skydd för kontorsgolvet, gummiramper med lock för scener och marknader, och kraftiga kabelbroar för tung trafik.",
      "Räkna kablar och mät den tjockaste, för kanalens bredd och höjd skiljer. Ett lock som viks upp gör att du kan lägga i kabeln utan att dra ur den. Ramperna hakas i varandra, så dela gångens bredd med längden på varje del.",
      "Välj efter vad som ska över. Till gångtrafik räcker ett mjukt skydd, medan bilar och truckar kräver en ramp med angiven axellast. Gul mitt och reflexer syns i mörker. Rullstolar behöver en låg ramp med flack lutning.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Ligger kabelskyddet kvar när bilar kör över?",
        a: "Gummi är tungt och ligger still i låg fart. På en väg där bilar bromsar eller svänger ska rampen skruvas i asfalten genom hålen som finns för det. Skydda ändarna så att ingen snubblar på dem.",
      },
      {
        q: "Kan man lägga starkström och nätverk i samma kanal?",
        a: "Helst inte. Lägg dem i var sin kanal, annars kan strömkabeln störa signalen. En ramp med två eller fler kanaler löser det. Överbelasta inte kabeln, för värmen har svårt att komma ut.",
      },
      {
        q: "Kan kabelramper ligga ute hela året?",
        a: "Gummi tål väta och kyla bra, men packad snö gör dem hala. Sopa dem rena och kontrollera locken efter vintern. Skydd av PVC blir styvare i kyla och passar bättre inomhus.",
      },
    ],
  },

  "kajak-sup": {
    intro: [
      "Det jobbigaste med att paddla är oftast vägen till vattnet. Här finns kajakvagnar med breda hjul för sand och grus, ställ som håller kajaken på plats i garaget, sitsar med ryggstöd, uppblåsbara SUP-brädor och en uppblåsbar kajak för två.",
      "En vagn med massiva däck får aldrig punktering, medan ballonghjul flyter ovanpå mjuk sand. Kontrollera bredden mellan stöden mot ditt skrov och spänn fast kajaken med rem runt både skrov och vagn.",
      "Kajaker i plast blir buckliga om de ligger på två hårda punkter i solen. Ett ställ med vadderade armar fördelar tyngden. En SUP vill lagras torr och med mindre luft i än när du paddlar, för värme får trycket att stiga.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken SUP-bräda passar en nybörjare?",
        a: "En bred och ungefär tre meter lång bräda är stadig att stå på. Kontrollera maxvikten med packning. Pumpa till trycket som anges i beskrivningen, för en för mjuk bräda böjer sig på mitten och blir seg.",
      },
      {
        q: "Behöver man flytväst på SUP och kajak?",
        a: "Ja, använd alltid flytväst eller räddningsväst, även när du simmar bra. På SUP ska du ha en säkerhetslina i foten, utom i strömmande vatten. Kallt vatten är farligt långt in i maj.",
      },
      {
        q: "Hur förvarar jag kajaken över vintern?",
        a: "Skölj av salt, låt den torka och lägg den på sidan eller upp och ner i ett ställ, skyddad från sol. Töm lastutrymmena och lämna luckorna på glänt så att det inte blir unket.",
      },
    ],
  },

  "kattluckor-hundluckor": {
    intro: [
      "Med en lucka i dörren sover hela familjen lite längre. Här finns hundluckor med metallram och magnetiska flikar, paneler som ställs i en skjutdörr av glas utan att något borras, väggluckor och kattluckor för fönster.",
      "Mät djuret, inte dörren, först. Luckan ska vara några centimeter bredare än bringan och nå strax över ryggen. Låt hunden gå genom ett hål i kartong med samma mått, så ser du direkt om den duckar. En valp mäter du efter hur stor den blir.",
      "I Sverige är det kylan som avgör. Dubbla flikar och borsttätning håller kvar värmen bättre än en enkel klaff. Stängningspanelen skjuts i när ni är borta eller när det blåser rakt på. En panel för altandörren kan tas med när ni flyttar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Går det att sätta en lucka i en glasdörr?",
        a: "Inte i befintligt glas, eftersom härdat glas och isolerrutor inte kan sågas. Då är en panel som ställs in i skjutdörrens spår lösningen, eller en ny ruta med hål från en glasmästare.",
      },
      {
        q: "Hur lär jag katten att använda luckan?",
        a: "Tejpa upp klaffen första dagarna så att hålet är öppet och locka med godis. Fäll sedan ner den lite i taget. Knuffa aldrig igenom djuret, då blir luckan något att undvika.",
      },
      {
        q: "Kan andra djur ta sig in?",
        a: "En enkel klaff stoppar inte grannkatten. Använd låset på natten, eller en lucka som läser djurets chip. Kontrollera också försäkringen, för en stor hundlucka kan räknas som en öppning.",
      },
    ],
  },

  kladstallningar: {
    intro: [
      "En klädställning ger plats åt kläderna där garderoben inte räcker. Här finns klädställ på hjul som rullas dit de behövs, fristående klädställningar med flera klädstänger och hyllor, klädställ i bambu till sovrum och hall och låga klädställ för barn.",
      "Mät dina långa plagg först. En rock eller en klänning behöver ungefär 140 cm från stången till golvet, medan skjortor och jackor klarar sig med 100 cm. Med två stänger får du in mer på samma golvyta. Räkna med omkring 60 cm på djupet, så att galgarna inte tar i väggen.",
      "Se efter hur mycket stången bär. Vinterjackor väger mer än man tror, och en lång stång böjer sig på mitten. En ställning i kraftigt stål passar dig som har mycket kläder eller ska använda den i butik, medan ett klädställ i bambu är lättare och gör sig bra framme i rummet.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur många plagg får plats på en klädställning?",
        a: "Räkna med ungefär tre centimeter för en skjorta och det dubbla för en jacka. På en stång som är en meter lång ryms alltså ett trettiotal skjortor eller hälften så många jackor. Lämna lite luft, så att tyget inte skrynklas.",
      },
      {
        q: "Ska jag välja hjul eller fasta fötter?",
        a: "Hjul är bra när ställningen ska flyttas, till exempel mellan tvättstuga och sovrum eller in i butiken på morgonen. Välj hjul som går att låsa. Står den alltid på samma plats är fasta fötter stadigare, särskilt på en tjock matta.",
      },
      {
        q: "Hur mycket tål en klädställning?",
        a: "Det står i beskrivningen, och på hjulförsedda ställningar ofta med två siffror: en när den står still och en lägre när den rullar. Häng tunga plagg närmast stolparna och fördela resten jämnt, så böjer sig stången mindre.",
      },
      {
        q: "Hur undviker jag att den välter?",
        a: "Ställ skor och lådor på hyllan längst ner, så hamnar tyngden lågt. Dra åt skruvarna en gång till efter någon vecka. Följer det med ett tippskydd ska det sitta i väggen, särskilt om det finns barn som kan klättra.",
      },
    ],
  },

  klaffbord: {
    intro: [
      "Ett klaffbord är litet till vardags och stort när det behövs. Klaffarna fälls upp när gästerna kommer och ner när middagen är slut, så att bordet kan stå längs en vägg. Här samlar vi klaffbord och slagbord för kök och matplats: runda, ovala och rektangulära, i träfärg, vitt, svart och betonggrått, på hjul eller fasta ben.",
      "Titta på tre mått: med båda klaffarna uppe, med en klaff uppe och helt hopfällt. Det hopfällda måttet säger hur långt bordet sticker ut från väggen, och med en klaff uppe har du ett mindre bord till frukosten. Räkna med ungefär 60 cm bordskant per person, och lämna plats bakom stolarna så att man kommer förbi.",
      "Ett klaffbord kan också förvara. Det finns bord med öppna hyllor, lådor eller skåp under mittdelen, där porslin, dukar och bestick får plats. Hjul gör bordet lätt att rulla fram, och hjul med broms håller det still under middagen. Kontrollera maxvikten i beskrivningen: en klaff är gjord för att duka på, inte för att luta sig mot.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan klaffbord och slagbord?",
        a: "Orden används ofta om samma sorts bord: en fast mittdel och en eller två klaffar som fälls upp. På ett klassiskt slagbord vilar klaffen på ett ben som svängs ut under skivan. Andra klaffbord håller klaffen uppe med beslag eller stödpinnar. Ett utdragbart bord är något annat: där drar du isär skivan och lägger i en extra del.",
      },
      {
        q: "Hur många får plats vid ett klaffbord?",
        a: "Räkna med ungefär 60 cm bordskant per person. Är långsidan 120 cm får två plats bredvid varandra där, och kortsidan ger en plats till om benen inte är i vägen. Vid ett runt bord är det lättare att klämma in en extra stol, eftersom det saknar hörn.",
      },
      {
        q: "Kan ett klaffbord stå mot en vägg?",
        a: "Ja. Fäll ner klaffen mot väggen och låt den andra vara uppe, så får du ett smalt bord för vardagen. När du behöver hela bordet drar du ut det från väggen och fäller upp båda sidorna. Har bordet hjul går det lätt, men lås bromsen när det står rätt.",
      },
      {
        q: "Hur mycket tål klaffarna?",
        a: "Mindre än mittdelen. Klaffen hänger i gångjärn och ett stöd, så ställ grytor och annat tungt i mitten. Maxvikten gäller ibland hela bordet och ibland varje klaff, så läs vad den avser i beskrivningen. När bordet ska flyttas lyfter du i stommen, inte i klaffarna.",
      },
      {
        q: "Hur sköter jag bordsskivan?",
        a: "Torka av skivan med en lätt fuktad trasa och torka torrt direkt, särskilt i skarven vid gångjärnen och längs kanterna där fukt kan tränga in. Använd underlägg till varma kärl. Dra åt skruvarna i gångjärnen någon gång om året, eftersom de arbetar varje gång bordet fälls.",
      },
    ],
  },

  klatterstallningar: {
    intro: [
      "Barn klättrar ändå, så ge dem något som är gjort för det. Här finns pikler triangel med båge och ramp för vardagsrummet, mjuka klätterset i skum för de minsta och klätterkupoler i galvaniserat stål med plats för hela kompisgänget i trädgården.",
      "Utomhus behövs fri yta, helst två meter runt om, och ett underlag som dämpar fall. Gräs räcker till en låg ställning, medan en högre kupol vill ha bark eller gummiplattor. Inomhus ställs triangeln på en matta och bort från fönster och bordskanter.",
      "Stål står ute hela året om det är galvaniserat. Trä inomhus behöver bara torkas av, men skruvarna ska efterdras varje månad när den används flitigt. Skum passar från krypåldern och har inga hårda kanter.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är en pikler triangel?",
        a: "En låg klätterställning i trä med pinnar, uppkallad efter barnläkaren Emmi Pikler. Barnet klättrar i sin egen takt utan att en vuxen lyfter upp det. Med ramp och båge blir den också en lutande bana och en gunga.",
      },
      {
        q: "Hur många barn får klättra samtidigt?",
        a: "Det styrs av den totala maxvikten och av antalet i beskrivningen. Räkna ihop barnens vikt och lägg till lite, eftersom hopp belastar mer än att sitta still.",
      },
      {
        q: "Hur förankrar man en klätterkupol?",
        a: "Ställ den på plan mark och fäst fötterna med jordspett eller krampor som följer med eller köps till. Kontrollera efter första veckan, för marken sätter sig.",
      },
    ],
  },

  "kodlas-dorrlas": {
    intro: [
      "Med ett kodlås slipper du dela ut nycklar till förråd, källare och personalrum. Här finns mekaniska kodlås som fungerar utan batterier, lås med handtag eller trycke, modeller för grindar och ett smart cylinderlås som öppnas med fingeravtryck.",
      "Mät dörrens tjocklek och hur långt in hålet sitter från kanten, det som kallas dorndjup. De två måtten avgör om låset går att montera utan att du borrar nytt. På en grind behöver låset dessutom tåla regn, och knappar på båda sidor hindrar någon från att sträcka in handen.",
      "Ett mekaniskt lås bryr sig inte om kyla eller strömavbrott. Byt kod när någon slutar eller flyttar, och välj en kod där inte samma knappar slits. Till ytterdörren hemma är ett godkänt lås fortfarande det försäkringen frågar efter.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Räcker ett kodlås för hemförsäkringen?",
        a: "Oftast inte till ytterdörren. Försäkringsbolag kräver vanligen ett låskistelås i godkänd klass. Kodlåset är ett bra komplement till garage, förråd och innerdörrar. Fråga ditt bolag vad som gäller.",
      },
      {
        q: "Hur byter jag kod på ett mekaniskt kodlås?",
        a: "Låset tas loss från dörren och stiften på baksidan flyttas om enligt anvisningen. Prova den nya koden flera gånger med dörren öppen innan du stänger. Skriv upp koden på ett säkert ställe.",
      },
      {
        q: "Fungerar låset utomhus på vintern?",
        a: "Ja, men fukt som fryser kan göra knapparna tröga. Smörj med låsspray, inte med olja som blir seg i kyla, och sätt gärna ett litet tak eller en lucka över.",
      },
    ],
  },

  "koksskap-skafferiskap": {
    intro: [
      "Ett fristående köksskåp ger mer förvaring utan att köket byggs om. Här finns höga skafferiskåp för torrvaror, köksskåp med glasdörrar och arbetsyta, skänkar med lådor och mikrovågsskåp på hjul.",
      "Mät höjden i taket, bredden på väggen och hur mycket golv som finns kvar när dörrarna står öppna. Ett djup runt 40 cm rymmer porslin och paket utan att saker försvinner längst in. Smala skåp fungerar i luckan bredvid kylen, där inget annat får plats.",
      "Flyttbara hyllplan är viktigast i ett skafferi, för en flingpaketshylla och en konservhylla behöver olika höjd. Mjukstängande dörrar är tysta på morgonen. Ska skåpet bära kaffemaskin eller mikro behöver det en arbetsyta och en lucka för sladden.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Måste ett köksskåp fästas i väggen?",
        a: "Ja, ett högt skåp ska alltid förankras med tippskyddet. När dörrar och lådor dras ut flyttas tyngdpunkten framåt, och barn klättrar gärna. Skruva i regel eller använd rätt plugg.",
      },
      {
        q: "Kan mikrovågsugnen stå i skåpet?",
        a: "Ja, om hyllan är gjord för det. Ugnen behöver några centimeter luft bakom, ovanför och på sidorna, och skåpet ska ha ett hål för sladden. Läs hur mycket hyllan bär.",
      },
      {
        q: "Hur skyddar jag skåpet mot fukt?",
        a: "Torka upp spill direkt, särskilt i skarvar och kanter där skivmaterialet är oskyddat. Ställ inte skåpet tätt intill spis eller diskmaskin, för värme och ånga får kanten att svälla.",
      },
    ],
  },

  kolgrillar: {
    intro: [
      "Smaken av kol går inte att få på annat sätt. Här finns klotgrillar, stora kolgrillar på vagn med sidobord och lock, bärbara grillar för stranden, modeller med smoker och rotisserigrillar för den som ska helsteka.",
      "Grillytan ska passa sällskapet. Räkna med en yta stor som två handflator per person, och lite till så att du kan ha en het och en svalare sida. Ett lock gör att du också kan grilla långsamt, och en termometer i locket visar när det är dags.",
      "Kolgaller som går att höja och sänka styr värmen bättre än att flytta köttet. Ventiler under och i locket gör samma sak: mer luft ger mer värme. En asklåda gör rengöringen till ett par minuters jobb i stället för något man skjuter upp.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur vet jag när kolen är klar?",
        a: "När briketterna har en grå yta och inga lågor syns, oftast efter en halvtimme. En tändskorsten gör det snabbare och utan tändvätska. Håll handen en decimeter över gallret: orkar du bara tre sekunder är det hett.",
      },
      {
        q: "Får man grilla på balkongen med kol?",
        a: "Ofta inte. Fastighetsägaren eller föreningen bestämmer, och röken stör grannarna. Vid eldningsförbud gäller särskilda regler också på egen tomt, så läs vad som gäller i din kommun.",
      },
      {
        q: "Hur rengör jag kolgrillen?",
        a: "Borsta gallret medan det är varmt och olja det lätt. Töm askan när den är helt kall, gärna dagen efter, i ett plåtkärl. Aska som fått stå fuktig fräter på plåten.",
      },
    ],
  },

  komposter: {
    intro: [
      "Löv, gräsklipp och kaffesump blir egen jord i stället för sopor. Här finns tumlande kompostbehållare som vänds med vev, stående behållare med lock och bottenlucka, kompostgaller för trädgårdsavfall och en maskkompost som kan stå inomhus.",
      "En tumlande kompost går fort eftersom luften blandas in när du vrider. Har den två kammare fyller du den ena medan den andra blir färdig. Ett galler är enklast för stora mängder löv, men där får köksavfall inte läggas eftersom det lockar råttor.",
      "Blanda alltid brunt och grönt. Gräsklipp och matrester är blött och kväverikt, löv och kvistar är torrt och kolrikt. Känns högen kladdig behöver den mer torrt, står den still behöver den vatten och en omrörning.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Får jag kompostera matavfall hemma?",
        a: "Ja, men det ska anmälas till kommunen och behållaren ska vara tät mot skadedjur, med lock och galler. Trädgårdsavfall får du oftast kompostera utan anmälan. Regler och blankett finns hos din kommun.",
      },
      {
        q: "Hur lång tid tar det att få kompostjord?",
        a: "En sommar i en tumlande behållare som vrids ofta, ett till två år i en vanlig hög. Finfördela materialet så går det fortare. Jorden är klar när den luktar skog och du inte ser vad det var från början.",
      },
      {
        q: "Vad ska man inte lägga i komposten?",
        a: "Kött och fisk, sjuka växter, rotogräs, kattsand, målat trä och aska från grillen. Citrusskal och äggskal går bra i små mängder men tar längre tid.",
      },
    ],
  },

  "kylboxar-bilkylskap": {
    intro: [
      "Skillnaden mellan en kylbox och ett bilkylskåp är vem som gör jobbet: isen eller kompressorn. Här finns kompressorkylar som går på bilens uttag och håller minusgrader, hårda kylboxar med tjock isolering, flytande boxar för båten och kylvagnar på hjul för uteplatsen.",
      "En kompressorkyl är rätt för långresan, husbilen och den som vill ha riktig frys. Den drar lite när den väl är kall och har oftast skydd som stänger av innan bilens batteri tar slut. En hård box med isblock räcker till helgen och behöver ingen el alls.",
      "Räkna i flaskor och dagar. Runt 20 liter räcker till en dagsutflykt för två, medan en vecka med familjen kräver betydligt mer. Mät bagaget med locket öppet. Tunga boxar ska ha hjul eller handtag för två.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur länge håller en kylbox utan el kylan?",
        a: "En hård box med bra isolering och mycket is klarar ett par dygn, en mjuk kylväska några timmar. Kyl ner boxen i förväg, fyll ut tomrum med is och öppna locket så sällan som möjligt.",
      },
      {
        q: "Laddar kylboxen ur bilbatteriet?",
        a: "Den kan göra det om motorn är avstängd länge. En kompressorkyl med batterivakt stänger av vid en inställd spänning. Står ni still i flera dygn behövs en extra batterilåda eller solpanel.",
      },
      {
        q: "Vad är skillnaden på kompressorkyl och termoelektrisk?",
        a: "En kompressorkyl fungerar som kylskåpet hemma och når minusgrader även i värme. En termoelektrisk box kyler bara ett antal grader under luften omkring. På en varm strand räcker det sällan.",
      },
    ],
  },

  "lagerhyllor-garagehyllor": {
    intro: [
      "Golvet i garaget är till för bilen. En hylla får upp däck, färgburkar och kartonger på väggen. Här finns fristående lagerhyllor som sätts ihop utan verktyg, väggmonterade garagehyllor med krokar under och rullande hyllor med lådor.",
      "Räkna last per hyllplan och inte bara totalt, för det är det enskilda planet som bågnar. Uppgifterna gäller jämnt fördelad vikt. Ställ tungt längst ner och lämna plats under det nedersta planet så att du kommer åt att sopa.",
      "Mät det som ska in. En flyttkartong är ungefär 35 cm djup, vinterdäck behöver mer och plastbackar har egna mått. Flyttbara hyllplan gör att hyllan kan byta innehåll. Galvat stål klarar ett kallt och fuktigt förråd bättre än lackat.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Måste lagerhyllan fästas i väggen?",
        a: "Ja, om den är mer än fyra gånger så hög som den är djup, och alltid där barn rör sig. Ett vinkelbeslag upptill räcker. Ställ fötterna på plant golv och justera innan du lastar.",
      },
      {
        q: "Hur mycket bär en garagehylla?",
        a: "Läs maxlasten per plan i beskrivningen. En vägghylla är aldrig starkare än sitt fäste, så skruva i reglar eller betong. Lägg de tunga sakerna nära väggen och inte ytterst på kanten.",
      },
      {
        q: "Är hyllplan i MDF bra i garage?",
        a: "De bär bra men tål inte att bli blöta. Lägg en plastskiva ovanpå om det droppar från bilen eller taket. I ett ouppvärmt förråd är galler eller plåt ett bättre val.",
      },
    ],
  },

  "ledstanger-trappracken": {
    intro: [
      "En ledstång märks först när den saknas, oftast en isig morgon. Här finns trappräcken i smidesjärn och kolstål för några få steg utomhus, rostfria ledstänger med tvärstänger, svarta stänger för väggen och ledstänger i massiv tall.",
      "Räkna stegen och mät trappans lutning innan du väljer. Ett räcke för utomhustrappan ska passa antalet steg och helst gå att vinkla, så att det följer trappan. Handen ska kunna glida hela vägen utan att släppa greppet vid fästena.",
      "Infästningen är viktigare än materialet. I betong används expanderbult, i trä genomgående skruv och på vägg ska fästet träffa en regel. Rostfritt klarar saltat vatten bäst, medan lackat stål ska bättras på när färgen släpper.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur högt ska en ledstång sitta?",
        a: "Vanligt är ungefär 90 cm mätt lodrätt från stegets framkant. För barn kan du sätta en extra stång lägre. Låt gärna ledstången fortsätta en bit förbi första och sista steget, för det är där man vinglar.",
      },
      {
        q: "Måste man ha räcke på trappan?",
        a: "I nya byggnader och vid större ombyggnad finns krav på ledstång och skydd mot fall i Boverkets regler. En kort entrétrappa hemma har sällan samma krav, men ett räcke är ändå klokt om någon är äldre eller går med barn på armen.",
      },
      {
        q: "Kan jag montera ett trappräcke på stensteg?",
        a: "Ja, med borr för sten och ankarbult eller kemankare. Borra en bit in från kanten så att stenen inte spricker, blås ur hålet och täta runt bulten så att vatten inte fryser där.",
      },
    ],
  },

  "leksaksforvaring-barnbokhyllor": {
    intro: [
      "När barnet når själv blir det också lättare att plocka undan. Här finns leksakshyllor med tygboxar, lådor på hjul, leksakskistor med lock som går att sitta på, och barnbokhyllor där böckerna står med framsidan ut.",
      "Sortera efter hur ni leker. Stora lådor sväljer gosedjur och duplo, små boxar håller ihop pusselbitar och pärlor. En hylla i barnets axelhöjd används, en som är högre blir de vuxnas.",
      "Fäst alltid hyllan i väggen. Barn klättrar på det som ser ut som en stege, också när det står nästan tomt. Lock på en kista ska ha gångjärn som bromsar, och det ska finnas luft in även när locket är stängt.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur får man barn att plocka undan?",
        a: "Färre leksaker framme och tydliga platser. Klistra en bild på varje box, ställ undan resten och byt var fjärde vecka. Då blir det gamla nytt igen och hyllan rymmer allt.",
      },
      {
        q: "Vad är en montessorihylla?",
        a: "En låg och öppen hylla där varje leksak har sin plats och syns. Barnet väljer själv, leker och ställer tillbaka. Få saker på varje plan är själva poängen.",
      },
      {
        q: "Hur fäster jag en barnbokhylla i väggen?",
        a: "Använd tippskyddet som följer med och skruva i en regel, eller med plugg som är gjord för din vägg. Dra i hyllan upptill efteråt. Ställ tunga böcker längst ner.",
      },
    ],
  },

  "lekstugor-lektalt": {
    intro: [
      "En egen stuga med dörr och brevlåda håller leken igång hela sommaren. Här finns lekstugor i trä med blomlådor och halvdörr, stugor i plast som ställs upp på en förmiddag och lektält med mjuk matta för rummet inomhus.",
      "Titta på takhöjden invändigt och åldern. En stuga som är precis lagom för en treåring är för låg två år senare. Räkna också in en bit gräs runt om, så att dörren går att öppna och någon hinner springa ut.",
      "Trä ska grundas och målas eller oljas innan första vintern, annars grånar det och släpper in fukt. Plast spolas av och kan stå ute, men färgen bleknar i sol. Ställ stugan på plattor eller sten, aldrig direkt på jorden.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver man bygglov för en lekstuga?",
        a: "En liten lekstuga kräver normalt inte bygglov, men reglerna beror på storlek, höjd och avstånd till grannens tomt. Hör med kommunens byggnadsnämnd om stugan är stor eller ska stå nära gränsen.",
      },
      {
        q: "Hur skyddar jag trästugan?",
        a: "Behandla ändträ och undersidan extra noga och måla om vart tredje till femte år. Sopa bort löv från taket på hösten. Låt dörr och fönster stå på glänt över vintern så att luften rör sig.",
      },
      {
        q: "Kan ett lektält stå ute?",
        a: "Bara på en torr dag. Tyget är gjort för inomhusbruk och möglar om det blir vått. Ta in det på kvällen och låt det hänga öppet om det blivit fuktigt.",
      },
    ],
  },

  "lyftbord-pallyftare": {
    intro: [
      "Ett lyftbord flyttar jobbet till dig i stället för tvärtom. Här finns hydrauliska lyftbordsvagnar som pumpas upp med foten, modeller med dubbel sax för högre lyft, ett elektriskt bord med fjärrkontroll, manuella palltruckar och små staplare.",
      "Enkel sax bär mest, dubbel sax når högst. Mät från golvet till den bänk, hylla eller det skåp dit lasten ska, och jämför med bordets översta läge. Tänk också på hur lågt det går, för varje centimeter där nere är en centimeter du slipper lyfta själv.",
      "Ställ lasten mitt på skivan och lås hjulen innan du höjer. Kör vagnen med bordet sänkt. En palltruck kräver plant golv, och gafflarna ska passa pallen du använder, oftast EUR-pall.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur sköter man ett hydrauliskt lyftbord?",
        a: "Smörj leder och hjul ett par gånger om året och kontrollera oljenivån. Sjunker bordet av sig självt med last finns det luft eller en sliten packning i cylindern. Pumpa några gånger utan last för att lufta.",
      },
      {
        q: "Får man arbeta under ett höjt lyftbord?",
        a: "Nej, aldrig utan att saxen är mekaniskt låst med stöd som är gjorda för det. Hydraulik kan släppa. Håll händer och fötter borta från saxen när bordet sänks.",
      },
      {
        q: "Vad är skillnaden mellan palltruck och staplare?",
        a: "En palltruck lyfter pallen precis så mycket att den går att rulla. En staplare har mast och lyfter till hyllhöjd, men bär oftast mindre och ska köras med lasten nere.",
      },
    ],
  },

  "markduk-ograsduk": {
    intro: [
      "En duk under gruset gör att ogräset inte hittar upp. Här finns vävd ogräsduk på rulle i olika bredder, geotextil för gångar och uppfarter och smala remsor för häckar och rader av grönsaker.",
      "Vävd duk är stark och håller för att gå på. Den passar under grus, bark och i gångar mellan odlingsbäddar. Geotextil av fiber släpper igenom mer vatten och används som skiljelager, så att makadam och jord inte blandas under en uppfart.",
      "Rensa rot och stubb innan du lägger ut duken, för den stoppar inte rötter som redan finns ovanför. Lägg våderna omlott med ungefär 20 cm och fäst med märlor. Skär kryss för växterna och vik undan flikarna.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Ska man ha markduk i rabatten?",
        a: "I en rabatt med buskar och grus gör den nytta i flera år. Bland perenner som ska sprida sig är den mest i vägen, och där räcker det med tjock täckbark. Ogräs som gror i jorden ovanpå måste du ändå plocka.",
      },
      {
        q: "Vilken sida ska vara uppåt?",
        a: "På en vävd duk spelar det oftast ingen roll, men har den randmarkering ska den synas. Linjerna hjälper dig att plantera rakt. På en duk med luddig sida läggs den mot jorden.",
      },
      {
        q: "Hur länge håller en ogräsduk?",
        a: "Täckt av grus eller bark håller den i många år, medan solen bryter ner en duk som ligger bar. Därför ska den alltid täckas, och ju högre vikt per kvadratmeter desto längre håller den.",
      },
    ],
  },

  markiser: {
    intro: [
      "En markis ger skugga just när solen ligger på och försvinner när du vill ha ljuset. Här finns manuella markiser med vev för väggen, fristående markiser som spänns fast mellan golv och tak, sidomarkiser som dras ut mot insyn och vind och markiser till husbil och bil.",
      "Mät bredden på det som ska få skugga och lägg till lite på varje sida, eftersom solen kommer snett. Utfallet är hur långt duken når ut från väggen. Kontrollera att markisen får plats ovanför dörren när den är infälld, och att dörren går fri när den är ute.",
      "En väggmonterad markis måste sitta i något som bär: tegel, betong eller en regel bakom panelen, inte bara i själva panelen. Veva alltid in den när det blåser eller regnar kraftigt. Duken är gjord för sol, och vatten som samlas i den kan böja armarna.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan jag sätta upp en markis utan att borra?",
        a: "Ja, med en fristående markis som kläms fast mellan golv och tak. Den passar balkonger där det inte får borras i väggen. Mät höjden från golvet till taket ovanför och kontrollera att den ryms inom markisens justerbara höjd. Fråga ändå hyresvärden eller föreningen först, för markisen syns utifrån.",
      },
      {
        q: "När ska markisen vevas in?",
        a: "När det blåser så att duken börjar slå, vid regn som samlas i duken och alltid när du går hemifrån. Det är oftast vinden som skadar en markis. På hösten drar du in den helt, gärna när duken är torr, så att den inte möglar inrullad.",
      },
      {
        q: "Vad är en sidomarkis?",
        a: "En sidomarkis är en duk som dras ut i sidled, som en rullgardin på högkant, och hakas fast i en stolpe. Den skyddar mot låg kvällssol, vind och insyn mellan två altaner. När du inte behöver den rullas den in i kassetten.",
      },
      {
        q: "Hur monterar jag en markis på väggen?",
        a: "Märk ut fästena i våg och borra i bärande material. Använd expanderbult i tegel och betong och grov träskruv i en regel. En markis är tung och drar i väggen när den är ute, så var två vid monteringen och följ anvisningen för hur högt den ska sitta. Är du osäker på väggen tar du hjälp av en hantverkare.",
      },
      {
        q: "Passar markisen min husbil?",
        a: "Mät den raka delen av karossen där markisen ska sitta och räkna bort dörrar och luckor. Fästena är gjorda för olika karosser, så kontrollera vilka som följer med. Fäll aldrig ut markisen utan stödbenen, och fäll in den innan du kör.",
      },
    ],
  },

  "matstolar-koksstolar": {
    intro: [
      "Matstolen är den möbel i köket som används mest, så den ska kännas rätt också efter två timmar vid bordet. Här finns klädda matstolar i sammet, bouclé, chenille och linnelook, köksstolar i trä och hopfällbara stolar att ta fram när det kommer gäster. Stolarna säljs oftast i set, så läs i beskrivningen hur många som ingår.",
      "Mellan sits och bordsskiva vill du ha ungefär tre decimeter. Ett vanligt matbord är omkring 75 cm högt, och då passar en sitthöjd runt 45 cm. Har stolen armstöd behöver du också mäta att de går in under skivan.",
      "Tyget avgör hur stolen åldras. Konstläder torkar du av direkt, vilket passar en familj med små barn. Bouclé och chenille är mjukare men vill ha dammsugning och snabb fläckborttagning. Trästolar utan klädsel tål mest och kan få en dyna när du vill sitta mjukare.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur många stolar får plats vid matbordet?",
        a: "Räkna med omkring 60 cm bordskant per person, och lite mer om stolarna har armstöd. Vid ett rektangulärt bord behöver den som sitter på kortsidan också plats för knäna, så kontrollera var benen sitter.",
      },
      {
        q: "Hur mycket plats behövs bakom stolen?",
        a: "Ungefär 75 cm från bordskanten till vägg eller möbel räcker för att dra ut stolen och sätta sig. Ska någon gå bakom när andra sitter vill du ha närmare en meter.",
      },
      {
        q: "Vilka matstolar är lättast att hålla rena?",
        a: "Stolar i trä, metall och konstläder torkas av med en fuktig trasa. På klädda stolar hjälper det att dammsuga sitsen varje vecka och att ta fläckar direkt med ljummet vatten och en ljus trasa, utan att gnugga.",
      },
    ],
  },

  "mc-lyftar-mc-tillbehor": {
    intro: [
      "Kedjesmörjning på knä i gruset är ingen bra vana. Med en lyft kommer motorcykeln upp i arbetshöjd. Här finns mc-lyftar med sax, hydrauliska lyftbord, ställ för fram- och bakhjul, toppboxar med lås och väskor för långresan.",
      "En saxlyft går in under ramen och passar motorcyklar med plan undersida. Har din avgasrör eller länkage i vägen behövs ett ställ som greppar hjulaxeln eller swingen. Kontrollera maxlasten mot cykelns vikt med full tank.",
      "En toppbox ska rymma hjälmen om du vill slippa bära den. Aluminium tål mest, plast är lättare och billigare. Väg inte ner bakänden mer än tillverkaren av motorcykeln anger, för det påverkar styrningen i höga hastigheter.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur står motorcykeln säkert på lyften?",
        a: "Lyft med någon som håller emot första gången, spänn fast med band i ramen och lås saxen mekaniskt innan du skruvar. Lägg i en växel eller lås frambromsen så att den inte kan rulla.",
      },
      {
        q: "Behöver däcken avlastas på vintern?",
        a: "Det är bra men inte nödvändigt. Ett ställ gör att däcken slipper få en platt yta. Annars höjer du trycket lite och flyttar cykeln ett kvarts varv några gånger under vintern.",
      },
      {
        q: "Passar toppboxen min motorcykel?",
        a: "Boxen fästs på en platta som skruvas i pakethållaren. Mät hålbilden och kontrollera att det finns en hållare för din modell. Plattan följer oftast med, men skruvar kan behöva kompletteras.",
      },
    ],
  },

  medicinskap: {
    intro: [
      "Mediciner ska vara lätta att hitta för den vuxna och omöjliga att nå för barnet. Ett medicinskåp med lås på väggen löser båda. Här finns låsbara skåp i stål med hyllplan, skåp med kodlås, spegelskåp till badrummet och förbandsskåp till arbetsplatsen.",
      "Häng skåpet högt, gärna med underkanten minst 150 cm över golvet, och inte rakt ovanför spis eller handfat. Värme och fukt förkortar hållbarheten på tabletter, så sovrummet eller hallen är ofta bättre än badrummet.",
      "Kodlås gör att ingen nyckel kan försvinna. Nyckellås är enklare och behöver inget batteri. Välj djup efter flaskorna du har och kontrollera att hyllplanen går att flytta. På ett kontor ska det synas var förbandslådan finns, så ett rött skåp eller en tydlig symbol är praktiskt.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Var ska medicinskåpet sitta?",
        a: "På en torr plats utom räckhåll för barn och utan direkt sol. Medicin som ska vara kall ställs i kylen, i en låda som barn inte kan öppna. Skruva i regel eller använd rätt plugg, så att skåpet inte kan dras ner.",
      },
      {
        q: "Vad ska finnas i ett medicinskåp hemma?",
        a: "Febertermometer, smärtlindring, plåster, kompresser, sårtvätt, pincett och en lista med viktiga nummer. Giftinformationscentralen nås på 010-456 67 00, och vid akuta lägen ringer du 112.",
      },
      {
        q: "Vad gör jag med gammal medicin?",
        a: "Lämna den på ett apotek. Spola aldrig ner tabletter och släng dem inte i soporna, för då hamnar de i naturen. Gå igenom skåpet en gång om året och titta på datumen.",
      },
    ],
  },

  momentnycklar: {
    intro: [
      "En för hårt dragen hjulbult kan gå av, och en för löst dragen lossnar på vägen. En momentnyckel säger till när det är rätt. Här finns klickande momentnycklar, digitala med display och ljudsignal, små momentskruvmejslar och multiplikatorer för lastbilshjul.",
      "Välj efter det moment du använder mest. Nyckeln är mest exakt i mitten av sitt område, så ta inte en stor nyckel eller små skruvar. Personbilshjul dras ofta runt 110 eller 140 Nm och passar en halvtumsnyckel, medan cykel och elektronik kräver betydligt mindre.",
      "Dra jämnt och sluta när det klickar. Fortsätter du efter klicket blir momentet för högt. Skruva tillbaka inställningen till sitt minsta värde innan du lägger undan den, så håller fjädern sin noggrannhet.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilket moment ska hjulbultarna ha?",
        a: "Det står i bilens instruktionsbok och skiljer mellan modeller. Dra i kryss i två omgångar med bilen på marken, och efterdra efter några mil. Använd aldrig fett på bulten om det inte står att du ska.",
      },
      {
        q: "Hur ofta behöver en momentnyckel kalibreras?",
        a: "En gång om året för den som arbetar yrkesmässigt, eller efter ungefär 5 000 drag. För hemmabruk räcker det att kontrollera den mot en annan nyckel, och direkt om den har tappats i golvet.",
      },
      {
        q: "Går en momentnyckel att använda för att lossa?",
        a: "Nej. Att lossa hårt sittande bultar kan förstöra mekanismen. Ta ett vanligt spärrskaft eller en bomnyckel till det, och spara momentnyckeln till åtdragningen.",
      },
    ],
  },

  musikinstrument: {
    intro: [
      "Det bästa instrumentet är det som blir spelat på. Här finns digitalpianon med vägda eller halvvägda tangenter, gitarrpaket för nybörjare, cajontrummor, handpan och ståltungtrummor, cymbaler, saxofon och fodral som skyddar på vägen till repetitionen.",
      "Tänk på grannarna. Ett digitalpiano med hörlurar går att spela på när som helst, medan en saxofon hörs genom två väggar. En ståltungtrumma är stämd så att allt låter rätt tillsammans, och passar den som vill spela utan att kunna noter.",
      "Till piano räcker 61 tangenter för att börja, men 88 behövs när styckena blir svårare. En gitarr i full storlek passar från tolv års ålder. Trä och skinn vill ha jämn luftfuktighet, så ställ inte instrumentet vid elementet.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilket instrument är lättast att börja med?",
        a: "Cajon och ståltungtrumma låter bra första dagen. Piano är logiskt eftersom tonerna ligger i ordning. Gitarr kräver några veckor innan fingertopparna vant sig, men sedan går det fort.",
      },
      {
        q: "Vad är halvvägda tangenter?",
        a: "Tangenterna har fjädrar och lite tyngd, så motståndet blir ett mellanting mellan orgel och riktigt piano. Ska barnet gå på pianolektioner är vägda tangenter att föredra, för där tränas anslaget.",
      },
      {
        q: "Hur ofta behöver en gitarr nya strängar?",
        a: "Var tredje månad om du spelar varje dag, annars en till två gånger om året. Matta och mörka strängar tappar klang och stämmer sämre. Torka av dem med en torr trasa efter spelet.",
      },
    ],
  },

  parasoller: {
    intro: [
      "Ett parasoll gör uteplatsen skön att sitta på också mitt på dagen. Här samlar vi parasoller för trädgård, balkong och strand: runda och rektangulära, lutbara med vev, stora dubbelparasoll, tikiparasoll med halmtak och strandparasoll med sidoväggar. Här finns även det som håller parasollet på plats, parasollfötter och vikter till kryssfoten.",
      "Börja med bordet. Skärmen ska nå ungefär en halv meter utanför bordskanten på varje sida, så att också de som sitter runt bordet får skugga. Solen flyttar sig, och ett parasoll som går att luta ger skugga längre in på eftermiddagen. På en smal balkong passar ett rektangulärt parasoll ofta bättre än ett runt.",
      "Foten är lika viktig som parasollet. Mät stångens diameter och kontrollera att foten tar det måttet, och välj en tyngre fot ju större skärmen är. Fötter och vikter som fylls på plats är lätta att bära hem och flytta. Sand väger mer än vatten, så fyll med sand om platsen är blåsig.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur tung parasollfot behöver jag?",
        a: "Det beror på skärmens storlek och hur mycket det blåser där du bor. Står parasollet i hålet på ett bord räcker en lättare fot, eftersom bordet håller emot. Fritt på altanen behövs en tyngre. Ett frihängande parasoll behöver mest vikt, för där står stången vid sidan av skärmen. Läs vad som krävs i parasollets anvisning och välj hellre för tungt än för lätt.",
      },
      {
        q: "Vilken parasollfot passar min stång?",
        a: "Mät stången där den går ner i foten. Vanliga mått är 32, 38 och 48 mm. En fot med adapterhylsor tar mer än ett mått, och ett vred låser stången så att den inte snurrar. Sitter stången löst börjar parasollet vicka, och då nöts både fot och stång.",
      },
      {
        q: "Vad är skillnaden mellan ett dubbelparasoll och ett vanligt?",
        a: "Ett dubbelparasoll har en avlång skärm som täcker ett långt matbord eller två solsängar bredvid varandra. Det är tyngre och tar mer plats när det är utfällt, så mät ytan först. Ett runt parasoll är lättare att flytta och räcker till ett bord för fyra.",
      },
      {
        q: "Får parasollet stå uppe när det blåser?",
        a: "Fäll ihop det när vinden tar i och varje gång du lämnar uteplatsen. Vinden fångar skärmen som ett segel, och även en tung fot kan välta. En ventilationsöppning upptill släpper igenom en del av vinden men gör inte parasollet stormsäkert.",
      },
      {
        q: "Hur förvarar jag parasollet på vintern?",
        a: "Låt duken torka helt, borsta bort smuts och ställ parasollet i ett torrt förråd, gärna i ett överdrag. Töm fötter och vikter som är fyllda med vatten innan det blir minusgrader, annars kan de spricka när vattnet fryser.",
      },
    ],
  },

  partytalt: {
    intro: [
      "Ett partytält räddar festen när vädret ändrar sig. Här finns partytält med stålstomme och vit duk, pop up-tält som fälls upp utan verktyg, lösa sidoväggar med fönster och uppblåsbara festtält som reses med en fläkt.",
      "Räkna med ungefär en kvadratmeter per person om gästerna sitter till bords, och mindre om de mest står. Ett tält på 3 × 3 meter räcker till ett långbord för åtta, och ett på 3 × 6 meter till ungefär det dubbla. Ställ gärna serveringsbordet utanför, så blir det lättare att röra sig.",
      "Förankra tältet från första stund, också en lugn dag. På gräs används markpinnar och linor, på sten och altan sandsäckar eller vikter på benen. Ta ner väggarna när det blåser upp och hela tältet när det blåser hårt. Väggarna fångar vinden som ett segel.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur många får plats i ett tält på 3 × 6 meter?",
        a: "Ungefär sexton personer vid långbord, eller runt trettio om gästerna står och minglar. Räkna bort plats för buffébord, högtalare och dansgolv. Blir ni fler är det ofta smidigare med två mindre tält bredvid varandra än ett enda stort, eftersom de är lättare att resa och förankra.",
      },
      {
        q: "Vad är skillnaden mellan pop up-tält och partytält?",
        a: "Ett pop up-tält har en hopfälld ram som dras isär som ett dragspel och låses i höjd, så det står på några minuter. Ett vanligt partytält byggs av lösa rör som sätts ihop. Till marknader och loppisar är pop up-tältet smidigast. Till en helgfest i trädgården går båda bra.",
      },
      {
        q: "Tål ett partytält regn och blåst?",
        a: "En vanlig sommarskur klarar duken om den är väl spänd, så att vattnet rinner av i stället för att samlas. Blåst är svårare. Ta ner tältet när vinden tar i och lämna det aldrig uppe utan tillsyn. Låt duken torka innan du packar ihop den, annars möglar den.",
      },
      {
        q: "Hur förankrar jag tältet på altan eller asfalt?",
        a: "Med sandsäckar eller vikter på varje ben och linor till något fast, till exempel ett räcke. Markpinnar fungerar bara i jord. Räkna med vikt på alla fyra ben och inte bara på vindsidan, och känn efter i linorna några gånger under kvällen.",
      },
      {
        q: "Hur fungerar ett uppblåsbart festtält?",
        a: "En fläkt blåser in luft i väggar och tak och är igång hela tiden medan tältet används. Du behöver alltså ett uttag i närheten och en skarvsladd som är gjord för utomhusbruk. Tältet reser sig på omkring tio minuter och sjunker ihop när fläkten stängs av.",
      },
    ],
  },

  paviljonger: {
    intro: [
      "En paviljong är ett extra rum i trädgården, med tak mot sol och regn och ofta nät mot myggen. Här samlar vi paviljonger i stål med dubbeltak och gardiner, pop up-paviljonger som fälls ihop och följer med på resan, grillpaviljonger med hyllor och delar till den paviljong du redan har: takdukar, sidoväggar, gardiner och vinteröverdrag.",
      "Välj storlek efter det som ska stå inne. Ett matbord för sex behöver ungefär 3 × 3 meter för att stolarna ska gå att dra ut, och en loungegrupp vill gärna ha mer på längden. Kontrollera om måttet gäller taket eller avståndet mellan stolparna, för takfoten går ofta utanför.",
      "Ett dubbeltak släpper ut varm luft i toppen och avlastar duken när det blåser. Förankra ändå alltid paviljongen, med markspett på gräs och skruv eller vikter på sten. Ta ner duken innan snön kommer. Ett vinteröverdrag skyddar stommen, men det är inte gjort för att bära snö.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Passar en ny takduk min paviljong?",
        a: "Mät stommen i hörnen, alltså avståndet mellan ramens yttersta punkter, och mät topptaket för sig om paviljongen har dubbeltak. Jämför också hur duken fästs: med kardborre, krokar eller fickor i hörnen. Skiljer måtten mer än några centimeter sitter duken snett eller spricker i sömmen.",
      },
      {
        q: "Vad är skillnaden mellan en paviljong och ett partytält?",
        a: "Paviljongen är gjord för att stå uppe hela säsongen och har en kraftigare stomme, ofta med gardiner eller nät. Partytältet sätts upp till festen och tas ner efteråt. En pop up-paviljong ligger mitt emellan: den fälls upp utan verktyg men ska packas ihop när du inte använder den.",
      },
      {
        q: "Kan paviljongen stå ute på vintern?",
        a: "Stommen kan ofta stå kvar om den är väl förankrad, men ta ner duken, gardinerna och näten. Snö och is blir snabbt tungt, och en vanlig paviljongduk är inte gjord för att bära den. Förvara tygerna torrt så att de inte möglar.",
      },
      {
        q: "Behöver jag bygglov för en paviljong?",
        a: "En pop up-paviljong som du tar ner efter helgen är ingen byggnad. En paviljong som står kvar kan räknas som en, och då gäller reglerna för komplementbyggnader: inom detaljplan högst 30 kvadratmeter, högst 4,0 meter till nocken och minst 4,5 meter till tomtgränsen, om inte grannen har sagt ja skriftligt. Tomtens lovfria byggnader får tillsammans vara högst 45 kvadratmeter. Kommunens byggnadsnämnd ger besked.",
      },
      {
        q: "Hur håller jag myggen ute?",
        a: "Välj en paviljong med nät på alla sidor och dragkedja i öppningen, och låt nätet nå ända ner till golvet eller gräset. Har du redan en paviljong går det att komplettera med myggnätsväggar. Dra för näten innan du tänder lampan på kvällen, för ljuset lockar in insekterna.",
      },
    ],
  },

  pergolor: {
    intro: [
      "En pergola ramar in uteplatsen och ger skugga utan väggar. Här finns färdiga pergolor i stål med tak som skjuts fram och tillbaka på skenor, takdukar som ersätter en sliten duk och beslag för dig som hellre bygger i trä: trevägsfästen, fyrvägsfästen, T-fästen och stolpbaser.",
      "Ett skjutbart tak drar du fram när solen står högt och skjuter undan när du vill ha ljuset. Duken skyddar mot sol och lätt regn, men den är ett solskydd och inget vintertak. Ta ner den före snön, och förankra stommen i marken eller på altanen så att den står stadigt när det blåser.",
      "Bygger du själv väljer du fästen efter virkets verkliga mått. Ett beslag för fyra gånger fyra tum är gjort för virke på omkring 90 mm, och måttet står på varje produkt. Hörnfästena håller ihop stolpe och balkar i varje hörn, och stolpbaserna lyfter träet från marken så att det inte suger åt sig fukt.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver jag bygglov för en pergola?",
        a: "Nej, inte för en öppen pergola med glest placerade ribbor, enligt Boverket. Får den ett tak kan den räknas som en byggnad. Inom detaljplan gäller då högst 30 kvadratmeter, högst 4,0 meter till nocken och minst 4,5 meter till tomtgränsen, om inte grannen har sagt ja skriftligt. Tomtens lovfria byggnader får tillsammans vara högst 45 kvadratmeter. Fråga kommunen om du är osäker.",
      },
      {
        q: "Vad är skillnaden mellan pergola och paviljong?",
        a: "En pergola har raka balkar och öppna sidor och står ofta intill huset eller över ett matbord. En paviljong är ett fristående uterum med eget tak, ofta med gardiner eller myggnät. Vill du kunna växla mellan sol och skugga passar en pergola med skjutbart tak. Vill du ha skydd åt alla håll passar en paviljong.",
      },
      {
        q: "Hur många fästen går det åt?",
        a: "En fristående pergola med fyra stolpar behöver fyra hörnfästen och fyra stolpbaser. Bygger du längre med sex stolpar behövs också två fästen där balkarna möts på långsidorna. Rita upp pergolan först och räkna knutpunkterna, så vet du vad du ska beställa.",
      },
      {
        q: "Går det att byta bara takduken?",
        a: "Ja, om stommen är hel. Mät dukens längd och bredd och avståndet mellan stolparna, och jämför med måtten i beskrivningen. Takdukarna säljs utan stomme. Små dräneringshål i duken släpper ut regnvattnet, så att det inte samlas i fickor.",
      },
      {
        q: "Tål taket på en pergola regn?",
        a: "Duken är oftast vattenavvisande och inte helt vattentät, så den klarar en vanlig skur. Ligger vatten kvar i en ficka töjs duken, så häll av det och spänn om. Skjut ihop taket vid hårt regn och när det blåser upp.",
      },
    ],
  },

  "pilates-yoga": {
    intro: [
      "En pilates reformer tränar bålen med fjädrar i stället för vikter, och den går att ha hemma. Här finns hopfällbara reformers med hoppbräda och sittlåda, modeller med torn för fler övningar, pilatesbrädor som läggs på golvet och hängmattor för aerial yoga.",
      "Mät golvet med släden helt utdragen och lägg till plats för att gå runt. En reformer är nästan två och en halv meter lång, men en hopfällbar modell kan stå på högkant eller rullas undan. Trä är tyst och stadigt, aluminium lättare att flytta.",
      "Fjädrarna bestämmer motståndet. Fler fjädrar gör vissa övningar lättare och andra tyngre, eftersom de också stöttar dig. En hängmatta ska fästas i en bärande bjälke eller i ett stativ som är gjort för det, aldrig i en gipskrok.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan en nybörjare använda en reformer hemma?",
        a: "Ja, men ta gärna några lektioner med instruktör först, på plats eller via video. Börja med fler fjädrar för stabilitet och långsamma rörelser. Lås alltid släden när du kliver av och på.",
      },
      {
        q: "Vad är skillnaden mellan reformer och pilatesbräda?",
        a: "En reformer har en släde på skenor och fjädrar, och ger motstånd åt båda håll. En pilatesbräda använder gummiband och glidplattor på golvet. Den är billigare och går under sängen men ger mindre stöd.",
      },
      {
        q: "Hur hänger jag upp en yogahängmatta säkert?",
        a: "I en bjälke av massivt trä eller i betong med fästen som är gjorda för last i rörelse. Räkna med flera gånger din kroppsvikt när du svingar. Är du osäker på taket är ett fristående stativ rätt val.",
      },
    ],
  },

  pizzaugnar: {
    intro: [
      "En riktig pizza gräddas på några få minuter, och det kräver mer värme än en vanlig ugn kan ge. Här finns elektriska pizzaugnar för bänkskivan med sten, ugnar för uteplatsen och tvådäckade modeller för café och pizzeria.",
      "Titta på temperaturen och stenens storlek. Ugnar som når över 400 grader ger en krispig botten och mjuk kant på ett par minuter, medan lägre temperatur passar pannpizza och bröd. Mät också bänken, för ugnen behöver luft runt om och ett eget vägguttag.",
      "Pizzasten i kordierit håller värmen jämnt och tål temperaturskillnader. Under- och övervärme som ställs var för sig gör det lättare att få osten klar samtidigt som botten. Ska ugnen gå hela kvällen i en servering är rostfritt stål och termostat för varje däck värda pengarna.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur lång tid ska pizzastenen värmas?",
        a: "Minst en kvart i en ugn som når höga temperaturer, och gärna en halvtimme i en svagare. Stenen är varm när mjöl som strös på blir brunt på några sekunder.",
      },
      {
        q: "Hur rengör jag pizzastenen?",
        a: "Låt den kallna helt och skrapa av det som bränt fast. Använd aldrig diskmedel eller vatten i mängder, för stenen suger åt sig och kan spricka nästa gång den blir varm. Mörka fläckar påverkar inte smaken.",
      },
      {
        q: "Kan en elektrisk pizzaugn gå på vanligt uttag?",
        a: "De små gör det, men de drar mycket ström. Undvik att köra vattenkokare och ugn på samma säkring. Stora ugnar med dubbla däck kan behöva en egen grupp, och den ska en elektriker dra.",
      },
    ],
  },

  "poolpumpar-poolfilter": {
    intro: [
      "Klart vatten handlar mer om cirkulation än om kemikalier. Här finns poolpumpar för pooler ovan mark, pumpar med variabel hastighet, sandfilter med flervägsventil, patronfilter, filterbollar och reservpatroner.",
      "Räkna ut poolens volym först. Pumpen ska hinna cirkulera hela vattnet på ungefär fyra till åtta timmar, så dela liter i poolen med antalet timmar. Filtret måste klara minst samma flöde som pumpen, annars stiger trycket och vattnet pressas förbi.",
      "Ett sandfilter backspolas och kräver lite arbete. Ett patronfilter fångar mindre partiklar och behöver ingen avloppsslang, men patronen ska sköljas ofta. Filterbollar väger en bråkdel av sanden och passar i samma tank om den är gjord för det.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur många timmar ska poolpumpen gå?",
        a: "Räkna med att hela vattenmängden ska passera filtret ett par gånger per dygn när poolen används. Dela upp det på två pass. Vid värme och många badande behövs mer, efter säsongen mindre.",
      },
      {
        q: "Hur ofta byts sanden i ett sandfilter?",
        a: "Vart tredje till femte år vid vanlig användning. Backspola när manometern visar tydligt högre tryck än med rent filter. Använd filtersand, inte sandlådesand, för kornen måste vara rätt storlek.",
      },
      {
        q: "Får jag koppla in poolpumpen själv?",
        a: "En pump med stickpropp ansluts till ett jordat uttag med jordfelsbrytare, på avstånd från vattnet. Ska den kopplas fast eller ha egen ledning krävs ett registrerat elinstallationsföretag.",
      },
    ],
  },

  rabattkanter: {
    intro: [
      "En kant mellan gräs och rabatt sparar en timmes kantskärning varje månad. Här finns kantlister i galvaniserat stål och cortenstål som trycks ner i marken, svarta lister som nästan inte syns och böjbar plast på rulle med spikar.",
      "Raka linjer blir snyggast i stål, mjuka kurvor är enklast i plast eller tunn plåt som går att böja för hand. Låt kanten sticka upp någon centimeter över gräset. Då håller den gruset inne men gräsklipparen kan fortfarande gå över.",
      "Djupet under marken är det som stoppar rötterna. Kvickrot och kirskål går under en grund kant, så gräv djupare där de växer. Fukta marken dagen innan, eller skär en skåra med spade, så glider listen ner utan att bucklas.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur sätter man en rabattkant i stål?",
        a: "Skär en skåra längs ett snöre, ställ ner listen och slå på en träbit, aldrig direkt på plåten. Haka ihop skarvarna innan du slår ner hela vägen. Packa jorden mot båda sidorna.",
      },
      {
        q: "Rostar cortenstål sönder?",
        a: "Nej, den bruna ytan är ett skydd som bildas de första månaderna. Den kan däremot färga av sig på ljus sten när det regnar, så lägg en bård av grus emellan eller välj galvat stål där.",
      },
      {
        q: "Kan man köra med gräsklippare över kanten?",
        a: "Ja, om kanten ligger strax under klipphöjden. En robotklippare vill ha en körbar kant i nivå med gräset. Sticker listen upp mer får du trimma sista biten.",
      },
    ],
  },

  roddmaskiner: {
    intro: [
      "På en roddmaskin arbetar ben, rygg och armar samtidigt, utan stötar för knäna. Här finns roddmaskiner med vattentank som låter och känns som en riktig båt, tysta maskiner med magnetmotstånd och kompakta modeller med hydrauliska armar.",
      "Välj motstånd efter var den ska stå. Magnet är tystast och passar lägenheten. Vatten ger ett jämnt drag som ökar när du drar hårdare men hörs i nästa rum. Hydraulik tar minst plats men har kortare och stelare rörelse.",
      "Kontrollera skenans längd mot dina ben, för knäna ska kunna sträckas helt. Maxlast, fotplattor och sitsens höjd avgör hur skönt det är att använda den varje dag. En hopfällbar maskin på hjul ställs upp längs väggen efteråt.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur länge ska man ro för att det ska ge effekt?",
        a: "Tio minuter räcker för att börja, tre gånger i veckan. Öka tiden först och motståndet sedan. Tekniken är viktigast: tryck med benen, luta dig bakåt och dra in armarna sist.",
      },
      {
        q: "Är rodd bra för ryggen?",
        a: "Rätt utförd stärker den ryggen, eftersom rörelsen är mjuk och utan stötar. Håll ryggen lång och låt benen göra jobbet. Har du haft diskbråck eller akut ont bör du prata med en fysioterapeut först.",
      },
      {
        q: "Hur sköter jag en roddmaskin med vattentank?",
        a: "Fyll på vanligt vatten till markeringen och lägg i reningstabletten som hör till, oftast en eller två gånger om året. Ställ den inte i direkt sol, då kan det växa alger i tanken.",
      },
    ],
  },

  rutschkanor: {
    intro: [
      "En rutschkana gör samma lilla klättring rolig gång på gång. Här samlar vi rutschkanor för inne och ute: låga kanor i plast för småbarn, lekset där kanan sitter ihop med gunga, tunnel eller basketkorg, klätterställningar i trä, klätterkupoler och vattenrutschkana till sommaren.",
      "Börja med åldern. En låg kana med breda steg passar den som går stadigt och vill klättra själv. Klätterställningar och kupoler kräver ett barn som klättrar säkert och kan vänta på sin tur. Följ åldern och maxvikten i beskrivningen, och låt en vuxen vara med.",
      "Ställ rutschkanan plant. Inomhus behövs fritt golv där kanan slutar och gärna en matta under. Ute ska den stå på gräs, sand eller gummi, aldrig på sten eller asfalt, och med minst två meter fritt till staket, husvägg och grenar. Större ställningar ska förankras i marken.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Från vilken ålder kan barn åka rutschkana?",
        a: "En låg plastkana fungerar från ettårsåldern om en vuxen håller i barnet. Det viktiga är att barnet sitter stadigt och tar sig upp för stegen med lite hjälp. Klätterställningar, kupoler och vattenrutschkanor är gjorda för större barn. Åldern i beskrivningen är den som gäller.",
      },
      {
        q: "Kan en rutschkana i plast stå ute?",
        a: "Det beror på modellen, så läs i beskrivningen om den är gjord för utomhusbruk. Sol bleker plasten och gör ytan varm. Känn med handen innan barnet åker, och ställ gärna kanan i skugga. Ta in den över vintern, eftersom kall plast blir spröd.",
      },
      {
        q: "Vad ska ligga under rutschkanan?",
        a: "Inomhus en lekmatta, och en tjockare matta under en klätterställning. Ute är gräs, sand eller gummiplattor bra. Betong, asfalt, sten och trall är för hårt om någon ramlar.",
      },
      {
        q: "Vad är skillnaden mellan en rutschkana och en vattenrutschkana?",
        a: "En vattenrutschkana kopplas till trädgårdsslangen och sprutar vatten på banan, så att barnen glider snabbare. Den hör hemma på gräsmattan en varm dag, med en vuxen bredvid. En vanlig rutschkana ska vara torr, för på blöta steg halkar foten lätt.",
      },
    ],
  },

  "sackkarror-transportvagnar": {
    intro: [
      "Rätt kärra gör att en person klarar det som annars kräver två. Här finns hopfällbara säckkärror som ryms i bagaget, plattformsvagnar för lager och marknad, trappkärror med klätterhjul, vagnar för gipsskivor och låga möbelvagnar för flytten.",
      "Titta på hjulen först. Luftfyllda hjul rullar över grus och trösklar, massiva behöver aldrig pumpas och små hjul kräver släta golv. Trippelhjul tar trappor ett steg i taget. En kärra som både kan stå och ligga blir två redskap i ett.",
      "Lasta tungt längst ner och luta kärran tills tyngden vilar på hjulen, inte i armarna. Spänn fast vitvaror med band. Maxlasten gäller på plan mark, och i trappor är den ofta lägre.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur fungerar en säckkärra för trappor?",
        a: "Tre hjul sitter i en stjärna på varje sida. När det främsta tar i trappkanten vrids stjärnan och nästa hjul kliver upp. Du drar kärran bakom dig uppför och går alltid ovanför lasten.",
      },
      {
        q: "Vilken kärra passar bäst för en flytt?",
        a: "En säckkärra till kartonger och vitvaror, och ett par låga möbelvagnar till soffa och bokhyllor. Skydda golven med papp. Hopfällbara kärror i aluminium är lätta att ta med men klarar mindre.",
      },
      {
        q: "Hur transporterar jag gipsskivor ensam?",
        a: "På en vagn där skivorna står på högkant mot ett räcke och spänns med rem. Då behöver du bara lyfta en kant i taget. Mät dörrarna först, för vagn och skivor blir breda i svängen.",
      },
    ],
  },

  shoppingvagnar: {
    intro: [
      "Med en shoppingvagn slipper armarna bära hem veckans mat. Här finns lätta dragvagnar med avtagbar väska, hopfällbara kundvagnar i stål med stora korgar och vagnar med trippelhjul som klättrar uppför trappsteg.",
      "Fyra hjul gör att vagnen står själv och går att skjuta framför sig, vilket är skönt för ryggen. Två hjul är lättare att dra på grus och upp på bussen. Mät hallen också, för vagnen ska kunna fällas ihop och stå någonstans mellan handlingarna.",
      "En vattentät väska eller ett foder skyddar när det regnar, och går det att ta av kan det torkas ur. Bär du tungt är det handtagets höjd som avgör hur det känns, så välj ett som når upp till handen med armen rak.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket rymmer en shoppingvagn?",
        a: "En vanlig matkasse är ungefär 25 liter. En väska runt 40 liter tar alltså nästan två kassar, medan en kundvagn med dubbla korgar rymmer en veckohandling för en familj.",
      },
      {
        q: "Fungerar vagnen i trappor?",
        a: "En vagn med tre små hjul i varje sida rullar över trappkanten i stället för att hoppa. Vanliga hjul går också, men då drar du med mer kraft. Håll dig ovanför vagnen när du går ner.",
      },
      {
        q: "Hur tar jag hand om hjulen?",
        a: "Torka av dem när det varit saltat ute och droppa lite olja på axeln ett par gånger om året. Då går de tyst och lätt. Ställ inte vagnen med våt väska hopfälld, låt den torka öppen.",
      },
    ],
  },

  "sittbankar-forvaringsbankar": {
    intro: [
      "En bänk vid sängens fotända, i hallen eller under fönstret ger en plats att sitta utan att ta upp hela rummet. Här finns klädda sittbänkar och sängbänkar, förvaringsbänkar med lock och kistor som rymmer filtar, kuddar och leksaker.",
      "Bänken vid sängen ska vara lite smalare än sängen, så att du kommer runt hörnen. I hallen är djupet viktigare: mät att dörren går att öppna helt. Vill du gömma saker är en bänk med lyftbart lock enklast, och dämpade gångjärn gör att locket inte faller över fingrar.",
      "Tänk på vem som sitter. Maxlasten gäller hela bänken, inte varje plats, så räkna ihop vikten om ni sitter bredvid varandra. Sammet och fleece är mjuka i sovrummet, konstläder är lättare att torka av i en hall med blöta jackor.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur hög ska en sängbänk vara?",
        a: "Ungefär i nivå med madrassen eller strax under. Då ligger täcket snyggt över kanten och bänken blir bekväm att sitta på när du tar på dig strumpor.",
      },
      {
        q: "Kan en förvaringsbänk stå under fönstret?",
        a: "Ja, men låt det vara luft framför elementet. En bänk med ben släpper fram värmen bättre än en med hel front, och tyget mår bra av att slippa direkt sol hela dagen.",
      },
      {
        q: "Vad är skillnaden mellan förvaringsbänk och ottoman?",
        a: "En ottoman är helt klädd och används både som fotpall, bord och sittplats. En förvaringsbänk är längre, gjord för att sitta på, och har locket över hela längden.",
      },
    ],
  },

  "skjutdorrar-skjutdorrsbeslag": {
    intro: [
      "En skjutdörr sparar den golvyta en vanlig dörr sveper över. Här finns skjutdörrsbeslag med skena, hjul och golvstyrning i lantlig stil, satser för dubbla dörrar, små beslag för skåp och bänkar, hela dörrar och karmar där dörren försvinner in i väggen.",
      "Skenan ska vara ungefär dubbelt så lång som dörren är bred, annars går den inte att öppna helt. Kontrollera att väggen bredvid är fri från brytare och element, och att det finns något att skruva i ovanför dörren. I en gipsvägg behövs en bräda som fördelar tyngden.",
      "Väg dörren innan du beställer. En massiv trädörr väger lätt 40 kg, och beslaget ska klara det med marginal. Mjukstängning bromsar sista biten och är värt pengarna i ett hus med barn.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Passar beslaget min dörrs tjocklek?",
        a: "Läs vilket mått beslaget är gjort för, ofta omkring 4 cm. Är dörren tunnare lägger du brickor eller en list emellan. En ihålig innerdörr behöver förstärkas upptill, för skruvarna får inget fäste i skivan.",
      },
      {
        q: "Hur tyst blir en skjutdörr?",
        a: "Hjul med nylon rullar tystare än rena stålhjul. Se till att skenan sitter i våg och att golvstyrningen inte tar i. En dörr som dånar när den stängs saknar stoppdämpare.",
      },
      {
        q: "Kan man ha skjutdörr till badrummet?",
        a: "Ja, men den tätar sämre än en vanlig dörr mot ljud och lukt. En dörr som överlappar öppningen med fem centimeter på varje sida blir bäst. Lås och grepp säljs ofta separat.",
      },
    ],
  },

  "skohyllor-skostall": {
    intro: [
      "Skorna är det första du ser när dörren öppnas. En skohylla får upp dem från golvet, så att grus och väta stannar på ett ställe. Här finns låga hyllor i bambu, skoställ i metall, roterande skohyllor på liten golvyta och skolådor som staplas.",
      "Räkna par innan du väljer. Låga skor tar ungefär 20 cm i bredd per par, kängor och stora storlekar mer. Stövlar behöver en hylla där ett plan går att flytta eller ta bort.",
      "Ett smalt skoställ passar bakom dörren, medan en bred hylla med avlastningsyta också blir plats för nycklar och post. Roterande hyllor är smarta i en garderob där allt annars hamnar längst in. Ska hyllan stå där blöta skor ställs tål metall och plast väta bättre än trä.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur många skor får plats på en skohylla?",
        a: "Dela hyllans bredd med ungefär 20 cm per par och gångra med antalet plan. Siffran i beskrivningen är räknad på låga skor i mindre storlekar, så räkna med något färre par om ni har stora fötter hemma.",
      },
      {
        q: "Behöver skohyllan fästas i väggen?",
        a: "En låg och bred hylla står stadigt själv. Är den hög och smal ska den förankras, särskilt om det finns barn som kan klättra. Ställ kängor och stövlar längst ner.",
      },
      {
        q: "Vad är skillnaden mellan skohylla och skoskåp?",
        a: "En skohylla är öppen, så skorna torkar och är lätta att nå. Ett skoskåp döljer dem bakom luckor eller fällbara fack och är ofta grundare, vilket passar en trång hall.",
      },
    ],
  },

  "skruvstad-stad": {
    intro: [
      "Den som håller arbetsstycket med handen arbetar med en hand. Ett skruvstäd ger dig två. Här finns bänkskruvstycken med vridbar bas, maskinskruvstäd för pelarborr och fräs, kulskruvstäd för gravyr och smycken, och städ i stål för den som smider.",
      "Käftbredden avgör vad som får plats. Omkring 100 mm räcker för cykel och hobby, medan bilreparationer och svetsning vill ha bredare käftar. Segjärn tål slag bättre än vanligt gjutjärn. Räkna med att bänken behöver vara lika kraftig som skruvstycket.",
      "Ett städ ska väga mycket och sjunga när du slår. Ställ det på en stock eller ett stativ så att banan hamnar i höjd med knogarna när armen hänger. Det runda hornet är till för att böja, och de två hålen håller verktygen.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Var på bänken ska skruvstycket sitta?",
        a: "Vid ett hörn, så att den fasta käften sticker ut något utanför kanten. Då kan långa föremål hänga fritt neråt. Skruva med genomgående bult och en bräda under bänkskivan.",
      },
      {
        q: "Hur undviker jag märken i materialet?",
        a: "Använd mjuka backar av aluminium, plast eller två bitar trä mellan käftarna. Dra åt med handkraft och aldrig med ett rör på handtaget, för då kan spindeln gå sönder.",
      },
      {
        q: "Vilket städ passar en nybörjare i smide?",
        a: "Ett städ runt 25 eller 30 kg räcker till krokar, knivar och beslag. Titta på hårdheten i banan. Är den för mjuk får du märken, och är den för hård kan kanten flisa.",
      },
    ],
  },

  slangvindor: {
    intro: [
      "En slang som ligger framme blir vek, går sönder i solen och är något att snubbla på. En slangvinda på väggen drar in den efter varje vattning. Här finns väggmodeller med automatisk indragning, slangvagnar på hjul och vindor där slang och munstycke följer med.",
      "Mät från kranen till den bortersta rabatten och lägg till några meter för hörn och omvägar. Är tomten lång är en slangvagn bättre än en väggvinda, för då tar du med dig hela slangen. Ett fäste som svänger 180 grader gör att slangen inte bryts när du går åt sidan.",
      "Kontrollera kopplingen mot din kran, oftast halvtum eller trekvartstum. En slang med förstärkning klarar högre tryck och får färre knutar. Bor ni där det fryser ska vindan tömmas och tas in innan vintern.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur lång slang behöver jag?",
        a: "Så lång att munstycket når utan att slangen är helt utdragen. Ju längre slang, desto lägre tryck i änden, så köp inte mer än du behöver. Till en vanlig villatomt räcker ofta runt 30 meter.",
      },
      {
        q: "Kan slangvindan sitta ute på vintern?",
        a: "Slangen och kopplingarna ska tömmas på vatten, annars spräcker isen dem. Många väggvindor lyfts av sitt fäste och ställs i förrådet. Stäng av kranen inomhus och låt utekranen stå öppen.",
      },
      {
        q: "Vad gör jag när slangen inte drar in sig?",
        a: "Dra ut den lite till och släpp långsamt, så hakar spärren ur. Fastnar den ofta är slangen smutsig eller vriden. Torka av den och låt den ligga rak i gräset en stund i solen innan du drar in den.",
      },
    ],
  },

  slushmaskiner: {
    intro: [
      "En slushmaskin fryser drycken medan den rör, så att det blir iskristaller i stället för en isklump. Här finns små slushmaskiner för köksbänken och barnkalaset, och kommersiella modeller i rostfritt stål med en, två eller tre tankar för kiosk, café och bar.",
      "Tänk i koppar, inte i liter. En kopp slush är ungefär två och en halv deciliter, så en liten tank räcker till familjen medan ett café på sommaren behöver en stor. Flera tankar gör att du kan ha olika smaker samtidigt.",
      "Sockret är det som gör slushen mjuk. För lite socker och drycken fryser till is runt skruven, för mycket och den stannar i flytande form. Alkohol sänker också fryspunkten, så frusna drinkar behöver längre tid. Ge maskinen luft bakom och ett eget uttag.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan man göra sockerfri slush?",
        a: "Det går i maskiner som har ett eget program för det, men vanlig lightläsk fryser till hårda bitar. Med en blandning av fruktjuice och lite socker eller glykos blir konsistensen jämnare.",
      },
      {
        q: "Hur lång tid tar det att göra slush?",
        a: "Räkna med ungefär en halvtimme till en timme från rumsvarm dryck, och kortare tid om den är kylskåpskall. Fyll inte på varm dryck när maskinen redan är igång.",
      },
      {
        q: "Hur rengör jag slushmaskinen?",
        a: "Töm tanken, kör ljummet vatten med lite diskmedel utan kyla och skölj tills vattnet är klart. Ta bort tappkran och packningar och diska dem för hand. Gör det varje dag när maskinen används i servering.",
      },
    ],
  },

  sminkbord: {
    intro: [
      "Ett sminkbord samlar smink, smycken och borstar på ett ställe, så att badrummet blir ledigt på morgonen. Här finns sminkbord med fast, vridbar eller uppfällbar spegel, bord med lampor runt spegeln, kompakta bord för små sovrum och sminkbord för barn. Sminkpallar och sminkstolar finns att välja till.",
      "Ställ bordet nära ett fönster om det går, så att dagsljuset kommer framifrån eller från sidan. Saknas fönster är en spegel med lampor till stor hjälp, eftersom ljuset faller jämnt över ansiktet. Kontrollera att det finns ett uttag i närheten.",
      "Räkna med ungefär 60 cm bredd för benen och plats att dra ut pallen. Ett bord med uppfällbar spegel ser ut som ett vanligt skrivbord när locket är stängt och passar dig som vill använda det till mer. Skruva fast ett högt bord i väggen, särskilt om det finns små barn hemma.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken höjd ska ett sminkbord ha?",
        a: "Skivan sitter oftast omkring 75 cm över golvet, som på ett skrivbord. Pallen ska vara ungefär 30 cm lägre, så att benen får plats och du ser dig själv mitt i spegeln. En stol med ställbar höjd är enklast om fler än en ska använda bordet.",
      },
      {
        q: "Vilket ljus är bäst när man sminkar sig?",
        a: "Ett ljus som liknar dagsljus och kommer jämnt från båda sidor. På en spegel med LED går det ofta att välja mellan varmt, neutralt och kallt sken. Neutralt visar färgerna rättast. Varmt är skönt på kvällen och visar hur sminket ser ut i lampljus.",
      },
      {
        q: "Från vilken ålder passar ett sminkbord för barn?",
        a: "Oftast från tre år, men kontrollera åldern i beskrivningen. Barnens sminkbord är lägre och har oftast en spegel av akryl, som inte splittras som glas. Går spegeln att ta av blir bordet ett vanligt skrivbord när leken är slut.",
      },
      {
        q: "Går ett sminkbord att använda som skrivbord?",
        a: "Ja, om spegeln går att fälla ner eller ta av. Kontrollera djupet: en bärbar dator behöver ungefär 40 cm för att handlederna ska få plats framför. Se också efter att benen går in under lådan.",
      },
    ],
  },

  "smyckeskrin-smyckesskap": {
    intro: [
      "Halsband som ligger i en låda trasslar sig. Ett smyckesskåp hänger dem på krokar bakom en spegel, och ringar och örhängen får egna fack. Här finns smyckeskrin för byrån, smyckesskåp med helfigursspegel som står på golvet eller hängs på väggen, och klocklådor och klockuppdragare för den som samlar på ur.",
      "Räkna halsbanden först, för de tar plats på höjden. Ett litet skrin räcker till ringar och armband, men långa kedjor behöver en dörr med krokar. Har du ont om golvyta är ett skåp på väggen eller bakom dörren smartast, och då får du en spegel på köpet.",
      "Lås håller små barn borta från lådorna. LED-ljus på insidan gör det lättare att välja en mörk morgon. En automatisk klocka som ligger stilla stannar efter ett par dygn, och en klockuppdragare vrider den så att den går rätt nästa gång du tar på den.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur förvarar jag silver så att det inte mörknar?",
        a: "Håll det torrt och i mörker. Lägg silver i ett eget fack, gärna i en liten påse med antioxidationspapper, och ta av smyckena innan du duschar. Luft, fukt och hudkräm får silvret att mörkna snabbare.",
      },
      {
        q: "Hur hänger jag upp ett smyckesskåp?",
        a: "Skruva i en regel eller använd plugg som passar väggen, för skåpet blir tyngre när det är fullt. Ett stående skåp ska också fästas upptill, eftersom spegeldörren är tung när den öppnas.",
      },
      {
        q: "Behöver min klocka en klockuppdragare?",
        a: "Bara om den är automatisk och du byter mellan flera klockor. Kontrollera hur många varv per dygn klockan vill ha och åt vilket håll, och ställ in uppdragaren efter det. Kvartsklockor med batteri behöver den inte.",
      },
    ],
  },

  solcellslampor: {
    intro: [
      "Solcellslampor tänds av sig själva när det skymmer och behöver ingen grävd kabel. Här finns lyktstolpar med plats för blommor vid foten, lampor i konstrotting som kastar mönster på altanen, hängande lyktor och starkare gatubelysning till uppfarten.",
      "Platsen avgör ljuset. Panelen behöver flera timmars direkt sol, så skugga från tak och träd kortar tiden på kvällen. I november laddar solen lite, och då lyser lampan kortare. Vill du ha ljus hela natten på vintern är en lampa med kabel säkrare.",
      "Skilj på mysljus och arbetsljus. Några få lumen räcker för att markera en gång, medan en infart behöver flera hundra och gärna en rörelsesensor. Stolpar ska skruvas fast i platta eller förankras i marken innan höstvindarna.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Varför lyser solcellslampan så svagt?",
        a: "Oftast är panelen smutsig eller står i skugga. Torka av den, flytta lampan till sol ett par dagar och kontrollera att den är påslagen. Batteriet tappar kraft med åren och går ofta att byta.",
      },
      {
        q: "Kan solcellslampor stå ute på vintern?",
        a: "Ja, men batteriet mår bäst av att slippa sträng kyla. Fina lampor tar du in från november till mars. Låter du dem stå kvar ska snön borstas bort från panelen.",
      },
      {
        q: "Vilken IP-klass behöver en utelampa?",
        a: "IP44 klarar regn och räcker under tak eller på en altan. Står lampan helt öppet eller nära marken är IP65 bättre, för den tål också spolande vatten.",
      },
    ],
  },

  "solsangar-solstolar": {
    intro: [
      "Sommaren är kort, så ligg bekvämt. Här samlar vi solsängar och solstolar till altanen, poolen och stranden: hopfällbara solsängar i stål och aluminium, solsängar i konstrotting, solstolar i par, zero gravity-stolar som tippar bakåt och strandstolar. Dynor till solsängen finns också.",
      "Tänk på var den ska stå. Ska den bäras till stranden är låg vikt och ett handtag viktigast. Ska den stå på altanen hela sommaren är en kraftigare stomme och en tjockare dyna skönare, och hjul gör den lätt att flytta efter solen.",
      "Ryggstödet ställs i lägen från sittande till nästan plant. Vill du kunna läsa på magen finns solsängar med öppning för ansiktet. En väv av textilen torkar snabbt efter badet och går att ligga på utan dyna, medan konstrotting är skönast med en.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan solsäng och solstol?",
        a: "En solsäng är lång nog att ligga raklång i, och ryggen fälls ner helt eller nästan helt. En solstol är kortare, sitter högre och är lättare att resa sig ur. En zero gravity-stol är ett mellanting: den tippar bakåt så att benen kommer upp och tyngden fördelas över hela ryggen.",
      },
      {
        q: "Vilken dyna passar min solsäng?",
        a: "Mät liggytans längd och bredd och jämför med dynan. Se efter var ryggen viks, för dynan behöver gå att vika på samma ställe. Fästband håller den på plats när du reser ryggstödet. En tjock dyna är mjukare men tar längre tid på sig att torka.",
      },
      {
        q: "Kan solsängen stå ute i regn?",
        a: "Aluminium, pulverlackat stål och konstrotting tål regn. Ta in dynorna, eller välj en väv som torkar av sig själv. Trä som akacia behöver olja då och då för att inte gråna och spricka. Ställ solsängen under tak på vintern, så håller den längre.",
      },
      {
        q: "Varför tippar solsängen när jag sätter mig?",
        a: "För att hela vikten hamnar på fotändan. En lätt solsäng är gjord för att vikten ska vara jämnt fördelad. Sätt dig på mitten, sväng upp benen och luta dig bakåt. Gör likadant baklänges när du reser dig, så belastar du inte skarvarna i onödan.",
      },
    ],
  },

  "spannband-lastsakring": {
    intro: [
      "Last som flyttar sig är farligare än last som är tung. Här finns spännband med spärr i olika bredder, hjulsurrning för biltransport, skenor med E-spår för släp och skåp, och kedjespännare med kedja för maskiner.",
      "Titta på siffran för arbetsbelastning, inte brottgränsen. Brottgränsen är där bandet går av, och arbetsbelastningen är vad du får räkna med. Ett släp med en gräsklippare klarar sig med smala band, medan en bil behöver en rem om varje hjul.",
      "Kontrollera sömmar och krokar före varje resa och släng band med hack. Lägg kantskydd där bandet går över en skarp kant, och vrid det ett varv så slutar det fladdra. Efterdra efter någon mil, för lasten sätter sig.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur många spännband behövs?",
        a: "Minst två, och fler om lasten är lång, hög eller kan rulla. Lasten ska inte kunna röra sig åt något håll när du bromsar hårt. Den som kör ansvarar alltid för att den sitter fast.",
      },
      {
        q: "Hur lossar man ett spännband med spärr?",
        a: "Dra i spärrhandtagets lås och fäll upp handtaget helt, tills det ligger rakt. Då släpper valsen och bandet går att dra ut. Håll undan fingrarna, för handtaget kan slå tillbaka.",
      },
      {
        q: "När behövs kedja i stället för band?",
        a: "När lasten är tung, vass eller het, som en grävmaskin eller stålbalkar. Kedja i klass G80 och en spännare töjer sig inte och tål skarpa kanter. För bilar och möbler är band skonsammare.",
      },
    ],
  },

  studsmattor: {
    intro: [
      "En studsmatta får igång hela kroppen, och det känns sällan som träning. Här finns studsmattor för barn med skyddsnät eller handtag, hopfällbara studsmattor för träning hemma och delar till den stora studsmattan i trädgården: kantskydd, hoppduk och ersättningsmatta.",
      "Till barn är det viktiga ett tätt nät, vadderade stolpar och en kant som täcker upphängningen. Mattor med elastiska band i stället för stålfjädrar är tystare och har inget som nyper. Titta på åldern och maxvikten i beskrivningen, och mät takhöjden om studsmattan ska stå inne.",
      "En studsmatta för träning är låg och har ofta ett handtag att hålla i. Hopfälld ryms den i en garderob eller bakom en dörr. Ska du byta delar till en stor studsmatta mäter du ramens diameter och räknar öglorna, eftersom duken måste ha lika många som ramen har fästen.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken studsmatta passar ett litet barn?",
        a: "En låg studsmatta med handtag passar de minsta, eftersom de kan hålla i sig och lätt kliver av. Till lite äldre barn är nät runt om bättre. Låt ett barn hoppa åt gången och var med när små barn hoppar, för olyckor händer ofta när två krockar.",
      },
      {
        q: "Kan studsmattan stå inomhus?",
        a: "Ja, de små fungerar inne om taket är högt nog. Mät från hoppduken till taket och räkna med barnets längd plus hoppet. Ställ den på ett plant golv, en bit från väggar och möbler. Gummifötter skyddar golvet och dämpar ljudet till grannen under.",
      },
      {
        q: "Hur mäter jag för nytt kantskydd eller ny hoppduk?",
        a: "Mät ramens ytterdiameter på två ställen. Till hoppduken behöver du också antalet V-ringar och fjädrarnas längd från krok till krok. Stämmer inte antalet ringar går duken inte att spänna jämnt. Kantskyddet ska täcka hela avståndet mellan ramen och duken.",
      },
      {
        q: "Är det bra träning att hoppa studsmatta?",
        a: "Ja, det höjer pulsen och tränar ben, bål och balans, och underlaget är mjukare att landa på än ett hårt golv. Börja med små studsar där fötterna knappt lämnar duken. Håll i handtaget tills du har hittat balansen, och hoppa barfota eller i strumpor med halkskydd.",
      },
      {
        q: "Kan studsmattan stå ute på vintern?",
        a: "Små studsmattor för barn och träning ska in, för banden och skummet åldras av kyla och väta. På en stor studsmatta tar du bort nät och kantskydd innan snön kommer. Borsta av snön om duken får sitta kvar, så att den inte tänjs ut.",
      },
    ],
  },

  takflaktar: {
    intro: [
      "En takfläkt gör en varm sommarnatt lättare att sova i, och på vintern trycker den ner värmen som samlas under taket. Här finns kompakta takfläktar med inbyggd LED-lampa, fläktar med träblad och breda modeller med likströmsmotor för stora rum.",
      "Rummets storlek styr bladens bredd. I ett sovrum på tio kvadratmeter räcker en liten fläkt, i ett öppet vardagsrum behövs betydligt bredare blad som går långsamt. Bladen ska sitta minst 230 cm över golvet, så mät takhöjden och dra av fläktens höjd.",
      "Långsamt är oftast skönast. Fläktar med många hastigheter och timer går att ställa så att de knappt hörs, och en likströmsmotor drar mindre ström än en vanlig motor. Går fläkten att vända kan den köras baklänges på vintern.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan jag sätta upp takfläkten själv?",
        a: "Upphängningen klarar du om du fäster i en bjälke eller i betong, aldrig bara i gips. Den elektriska anslutningen ska göras av ett registrerat elinstallationsföretag om fläkten ska kopplas fast.",
      },
      {
        q: "Kyler en takfläkt rummet?",
        a: "Den sänker inte temperaturen, men luftdraget gör att huden känns svalare. Stäng därför av fläkten när ingen är i rummet. Tillsammans med ett öppet fönster på natten gör den stor skillnad.",
      },
      {
        q: "Åt vilket håll ska takfläkten snurra?",
        a: "På sommaren ska den blåsa ner mot dig, så att du känner draget. På vintern vänder du riktningen och kör långsamt, då följer den varma luften väggarna ner utan att det drar.",
      },
    ],
  },

  taklampor: {
    intro: [
      "Taklampan bestämmer hur rummet känns när solen gått ner. Här finns pendellampor och hänglampor med skärm i linneoptik, sidenlook och hampa, LED-lampor med fjärrkontroll och platta kristallampor för rum med lågt i tak.",
      "Över matbordet ska lampans underkant hänga ungefär 60 cm över skivan. Då lyser den upp maten utan att blända och skymmer inte den som sitter mittemot. I en hall eller ett sovrum där någon går under lampan vill du ha minst 210 cm fritt.",
      "Titta på ljuset lika noga som på skärmen. Runt 3 000 K är varmt och passar kvällen, runt 4 000 K är mer neutralt och bra i kök. En dimmer gör att samma lampa räcker till både läxor och middag. Lampor med E14 och E27 får nytt ljus med en ny ljuskälla, medan inbyggd LED håller länge men byts tillsammans med armaturen.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Får jag installera taklampan själv?",
        a: "En lampa med stickpropp eller DCL-kontakt i taket får du ansluta själv. Saknas uttag i taket, eller ska ledningar dras om, är det ett jobb för ett registrerat elinstallationsföretag. Bryt alltid strömmen först.",
      },
      {
        q: "Hur stor taklampa behöver rummet?",
        a: "En lampa över matbordet får gärna vara ungefär hälften till två tredjedelar så bred som bordet. I ett rum utan bord under kan du lägga ihop rummets längd och bredd i meter och tänka på summan i decimeter, så blir lampan lagom stor.",
      },
      {
        q: "Går en taklampa med LED att dimra?",
        a: "Bara om det står att den är dimbar. En lampa med fjärrkontroll dimras med den, och då ska väggdimmern stå på fullt eller bytas mot en vanlig strömbrytare. Annars kan ljuset börja flimra.",
      },
    ],
  },

  taktalt: {
    intro: [
      "Med ett taktält är sängen bäddad när du kommer fram. Här finns taktält med hårt skal i aluminium eller ABS, de flesta med gasfjädrar som lyfter taket, och hopfällbara taktält i tyg som viks ut över bilens sida. En skummadrass och en teleskopstege hör till.",
      "Kontrollera bilen först. Takräcket måste tåla mer än till en takbox, här omkring 275 kg, och det exakta kravet står på varje taktält. Bilens instruktionsbok säger hur mycket taket får bära när du kör. Tältets vikt plus räckets egen vikt ska rymmas inom det. Står bilen stilla klarar taket mer, och det är då ni ligger i tältet.",
      "Ett hårt skal går fort att resa, är lågt under färden och skyddar tältet mot väder. Ett hopfällbart taktält i tyg kan ge större liggyta. Räkna med att bilen blir högre och skriv upp den nya höjden på en lapp vid ratten, så att du inte kör in i ett garage.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur vet jag att min bil klarar ett taktält?",
        a: "Slå upp taklasten i bilens instruktionsbok. På en vanlig personbil är den ofta omkring 75 kg när du kör, och ett taktält med räcke kan komma nära det. Kontrollera också att räcket är godkänt för den last som tältet kräver.",
      },
      {
        q: "Behöver jag ett särskilt takräcke?",
        a: "Tältet skruvas fast på tvärbågar. De ska vara raka, sitta tillräckligt långt isär och tåla både vikten under färd och lasten med er i tältet. Fasta rails längs taket räcker inte ensamma, utan behöver tvärbågar. Fråga räckets tillverkare om du är osäker.",
      },
      {
        q: "Hur lång tid tar det att resa ett taktält?",
        a: "Ett taktält med hårt skal öppnas på någon minut: lossa spännena och tryck upp. På de flesta gör gasfjädrar resten. Ett hopfällbart tar några minuter till, eftersom det ska vikas ut och regnskyddet spännas. Öva hemma en gång i dagsljus.",
      },
      {
        q: "Kan taktältet sitta kvar på bilen hela sommaren?",
        a: "Ja, men bilen drar mer bränsle och blir känsligare för sidvind. Dra åt fästena efter första resan och känn efter dem ibland. Lämna aldrig tältet hopfällt och blött i flera dagar, för då möglar madrassen. Res det hemma och låt det torka i solen.",
      },
      {
        q: "Hur många sover i ett taktält?",
        a: "Oftast två vuxna, eller två vuxna och ett litet barn. Mät madrassens bredd och jämför med sängen hemma. Skor och väskor får ligga i bilen eller i en ficka vid stegen. Små barn ska sova längst in, så att de inte kliver ut i mörkret.",
      },
    ],
  },

  talt: {
    intro: [
      "Rätt tält beror på hur du tar dig dit. Här samlar vi campingtält och familjetält med sovrum och vardagsdel, uppblåsbara tält som reses med pump, lätta tält för vandring och cykel, klocktält med uttag för kamin och tält som kopplas till bilens baklucka eller flak.",
      "Personantalet på ett tält räknar med att man ligger tätt och att packningen ligger någon annanstans. Är ni fyra och vill ha väskorna inne är ett tält för sex skönare. Titta också på höjden. Ett tält där du kan stå upp gör skillnad när det regnar en hel dag.",
      "Vattenpelaren säger hur mycket vatten duken håller emot innan det tränger igenom, och ett yttertält på 3 000 mm klarar svenskt sommarregn bra. Ett förtält är platsen för blöta skor och packning. Laga aldrig mat och grilla aldrig inne i tältet: elden kan ta duken, och kolmonoxid varken syns eller luktar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken storlek på tält ska jag välja?",
        a: "Räkna dem som ska sova och lägg till en eller två platser för packningen. Ett par klarar sig med ett tält för två eller tre, och en familj på fyra trivs i ett för sex med två sovrum. Ska du bära tältet på ryggen går vikten först, och då får det vara lite trångt.",
      },
      {
        q: "Är uppblåsbara tält stabila?",
        a: "Ja, luftbalkarna ger efter i vinden och reser sig igen i stället för att knäckas. De blir styva först vid rätt tryck, så pumpa till det som står i anvisningen. Ta med lagningslappar. Ett uppblåsbart tält väger mer än ett med bågar, så det passar bilsemestern bättre än vandringen.",
      },
      {
        q: "Vad betyder vattenpelare?",
        a: "Det är ett mått på hur tät duken är: hur hög en pelare av vatten kan vara innan vattnet trycks genom tyget. Golvet behöver tåla mer än taket, eftersom knän och liggunderlag trycker mot den blöta marken.",
      },
      {
        q: "Var får jag tälta i Sverige?",
        a: "Allemansrätten ger dig rätt att tälta någon enstaka natt i naturen, en bra bit från bostadshus och utan att skada mark eller odling. Vill ni vara många eller stanna längre frågar ni markägaren. I nationalparker och naturreservat gäller egna regler, och kommunen kan ha förbud på till exempel badplatser.",
      },
      {
        q: "Kan jag elda i ett klocktält?",
        a: "Ja, i en tältkamin och bara om tältet har ett färdigt uttag för skorstenen. Ställ kaminen på ett eldfast underlag, håll en ventil öppen och ha alltid en kolmonoxidvarnare i tältet. Låt elden slockna innan du somnar.",
      },
    ],
  },

  "telfrar-lyftblock": {
    intro: [
      "Det som är för tungt att lyfta ska inte lyftas med ryggen. Här finns eltelfrar med handkontroll eller fjärr, handtelfrar med kätting, spaklyftblock som drar och lyfter åt alla håll, balkvagnar som rullar lasten längs en I-balk och taljor med rep.",
      "Räkna baklänges från taket. Balken eller bjälken måste klara lasten plus telferns egen vikt, och oftast är det den som är den svaga länken. Kontrollera lyfthöjden från golv till krok. Tung last kräver trefas, medan verkstaden hemma klarar sig på vanligt uttag.",
      "Kättingens klass talar om hur starkt stålet är, G80 är standard för lyft. En handtelfer håller lasten med en broms som slår till när du släpper kättingen. Gå aldrig under en hängande last och lyft aldrig människor.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan telfer och spaklyftblock?",
        a: "En telfer hänger i taket och lyfter rakt upp. Ett spaklyftblock har en spak i stället för en lång kätting och kan också dra i sidled, till exempel för att spänna ihop eller flytta något en kort bit.",
      },
      {
        q: "Hur stor telfer behöver jag för en bilmotor?",
        a: "En personbilsmotor med låda väger sällan över 300 kg, men välj minst 500 kg för marginalen. Kontrollera att takbalken klarar vikten, annars är en motorlyft på golvet säkrare.",
      },
      {
        q: "Behöver en telfer besiktigas?",
        a: "Ja, om den används i arbetet. Då gäller Arbetsmiljöverkets regler om kontroll av lyftanordningar. Hemma bör du ändå syna kätting, krok och spärr inför varje lyft och byta det som är slitet.",
      },
    ],
  },

  torkstallningar: {
    intro: [
      "Tvätt som torkar i luften håller längre än tvätt från torktumlaren, och det kostar ingen el. Här finns torkvagnar på hjul i flera plan, låga torkställningar med vingar, smala torktorn och väggmodeller som fälls in när de inte används.",
      "Räkna i torklängd, inte i bredd. En full maskin behöver runt 15 till 20 meter lina eller stång, och lakan vill hänga över en hög stång för att inte vikas. Mät var ställningen ska stå när den är utfälld, och var den får plats hopfälld.",
      "Luften gör jobbet. Lämna mellanrum mellan plaggen, ställ torkvagnen en bit från väggen och ha dörren öppen eller fläkten på. Rostfria stänger lämnar inga märken på vita kläder.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur lång tid tar det att torka tvätt inomhus?",
        a: "Räkna med ett dygn för vanliga kläder i rumstemperatur och längre för jeans och handdukar. Centrifugera på högsta varvtal som plagget tål och skaka ut det innan du hänger, så går det betydligt fortare.",
      },
      {
        q: "Blir det fuktigt av att torka inne?",
        a: "En maskin tvätt lämnar ifrån sig ett par liter vatten. Vädra några minuter eller låt badrumsfläkten gå. Får du imma på fönstren varje gång är rummet för litet eller för tätt.",
      },
      {
        q: "Var kan en väggmonterad torkställning sitta?",
        a: "Över badkaret, i tvättstugan eller på en skyddad balkong. Skruva i en vägg som bär och tänk på att blöt tvätt väger mer än torr. I våtrum ska skruvhålen tätas med silikon.",
      },
    ],
  },

  tradgardsbankar: {
    intro: [
      "En bänk vid husväggen är årets första solplats. Här finns trädgårdsbänkar i gjutjärn och aluminium med snirklig rygg, parkbänkar i stål, rustika bänkar i trä och bänkar i konstrotting med mjukare sits.",
      "Tänk på underlaget. En tung bänk i gjutjärn står kvar när det blåser men sjunker i gräs, så lägg en platta under varje ben. En bänk i aluminium flyttar du själv och kan följa solen över dagen.",
      "Metall och konstrotting klarar regn utan skötsel. Trä vill ha olja eller lasyr på våren för att inte gråna och spricka. Två vuxna sitter bra på en bänk runt 120 cm, och armstöden gör det lättare att resa sig.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilket material håller längst utomhus?",
        a: "Aluminium rostar inte och kräver minst. Gjutjärn och stål håller länge så länge lacken är hel, så måla i stenskott och repor. Trä håller lika länge om det oljas och inte står direkt på jorden.",
      },
      {
        q: "Hur skyddar jag trädgårdsbänken på vintern?",
        a: "Ställ den under tak eller täck den med ett överdrag som släpper igenom luft. Lägg klossar under benen så att de slipper stå i smältvatten. En bänk i trä mår bäst av att torka innan den täcks.",
      },
      {
        q: "Behöver bänken förankras?",
        a: "På en privat tomt räcker oftast vikten. Står den vid en gata, på en gemensam gård eller i blåsigt läge kan den skruvas i en platta eller stenläggning.",
      },
    ],
  },

  "traningsmattor-gymgolv": {
    intro: [
      "Rätt underlag skonar både knän och golv. Här finns hopfällbara träningsmattor för yoga och core, pusselmattor i gummi och EVA som bygger ett helt gymgolv, och uppblåsbara gymnastikmattor för hjul, handstående och volter.",
      "Tjockleken följer användningen. Under skivstång och hantlar behövs en tät platta med gummiyta, medan mjuk skum är skönare för magövningar men ger efter när du står på ett ben. Mät rummet och räkna plattorna med kant, för kantbitarna läggs till utanpå.",
      "En uppblåsbar matta blir hårdare ju mer luft du pumpar i. Barn och nybörjare vill ha den mjukare, den som gör flickisar hårdare. Lägg den på ett rent golv utan sand och småsten, och låt den svalna innan du rullar ihop den.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur tjock ska en träningsmatta vara?",
        a: "Runt 1 cm räcker för yoga och styrketräning på golvet. För gymnastik och barnlek vill du ha 5 cm eller mer. En för mjuk matta gör balansövningar svårare, och då är det bättre med en tunnare.",
      },
      {
        q: "Skadar gymgolv parkett?",
        a: "Gummi kan missfärga lackat trä och vinyl. Lägg en tunn filt eller papp under och lyft plattorna ibland så att golvet får luft. På betong går det bra att lägga dem direkt.",
      },
      {
        q: "Hur gör jag rent mattan?",
        a: "Torka av den med ljummet vatten och lite mild såpa efter passet och låt den torka uppfälld. Använd inte alkohol eller klorin på skum och PVC, för då spricker ytan med tiden.",
      },
    ],
  },

  tunnelvaxthus: {
    intro: [
      "Ett tunnelväxthus är en ram av stålrör med en duk av plast över. Du odlar direkt i jorden eller i lådor och kan börja tidigare på våren än på friland. Här finns tunnelväxthus och foliehus med ståhöjd och dörr i gaveln, och låga odlingstunnlar som ställs över en bädd eller en rad plantor.",
      "Planera insidan innan du väljer storlek. En gång i mitten med en bädd på var sida gör att du kommer åt odlingen utan att trampa i jorden, och en bred dörr släpper in skottkärran. En genomskinlig duk ger plantorna mer direkt ljus, medan en vit duk sprider ljuset och ger mjukare skuggor.",
      "Vind och värme avgör hur väl tunneln fungerar. Ställ den i lä på plan mark, gräv ner dukens kant eller lägg tyngder på den och spänn linorna innan du planterar. Rulla upp dörren och fönstren på morgonen och stäng till kvällen, för en stängd tunnel blir snabbt för varm i solen. Nät i fönstren släpper igenom luft men håller insekter ute.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behövs bygglov för ett tunnelväxthus?",
        a: "Normalt inte. Samma regler gäller som för andra växthus: inom detaljplan högst 30 kvadratmeter, högst 4,0 meter till nocken och minst 4,5 meter till tomtgränsen, om inte grannen har gett ett skriftligt medgivande. Garage och förråd som är byggda utan lov räknas med, och tillsammans får byggnaderna vara högst 45 kvadratmeter. Fråga kommunen vad som gäller för din tomt.",
      },
      {
        q: "Vad är skillnaden mellan ett tunnelväxthus och ett vanligt växthus?",
        a: "Tunneln har en stomme av stålrör och en duk av plast. Den väger lite, går att flytta och du odlar direkt i jorden. Ett växthus i aluminium eller trä har styva skivor och står ofta på en sockel. Det håller värmen bättre och kan stå kvar på vintern, men väger mer och tar längre tid att montera. De finns i kategorin Växthus.",
      },
      {
        q: "Vad kan man odla i ett tunnelväxthus?",
        a: "Tomat, gurka, paprika och chili trivs i värmen på sommaren. Tidigt på våren och sent på hösten passar sallat, spenat och rädisor, som tål svala nätter. Bind upp höga plantor i snören eller käppar, inte i duken. Under en låg odlingstunnel passar sallat, jordgubbar och nyplanterad kål.",
      },
      {
        q: "Hur förankrar jag ett tunnelväxthus?",
        a: "Använd både markpinnar och linor. Gräv ett dike runt tunneln, lägg ner dukens kant och fyll på med jord. Går det inte att gräva lägger du sten eller plattor på kanten. Kontrollera linorna och kanten efter den första blåsten. Läs i beskrivningen vad som följer med.",
      },
      {
        q: "Kan tunnelväxthuset stå uppe på vintern?",
        a: "Stommen kan stå kvar, men ta av duken innan snön kommer. PE-duk tål regn men inte snölast. Låt duken torka, rulla ihop den löst och förvara den torrt, så håller den längre. Är den sliten finns ersättningsdukar och växthusplast i kategorin Växthus & Odling.",
      },
    ],
  },

  uppresningsfatoljer: {
    intro: [
      "En uppresningsfåtölj hjälper dig upp. Med en knapptryckning lyfts sitsen och tippas framåt, så att du står nästan upprätt innan benen behöver bära hela vikten. Samma kontroll fäller ryggen bakåt och fotstödet ut när du vill vila. De flesta lyfts av en elmotor, och en har en hydraulcylinder i stället.",
      "Sitthöjden står på varje produktsida, och de flesta har sitsen 45 till 51 cm över golvet. Där lyftvinkeln anges lyfter de flesta 45° framåt. Ryggen fälls bakåt till mellan 135° och 180°, och på fåtöljerna med två motorer ställs rygg och fotstöd var för sig. De flesta bär 120 till 150 kg, och några är byggda för 170 till 200 kg.",
      "Många har vibrationsmassage i åtta punkter och värme i ländryggen, och flera har USB-uttag, mugghållare och sidofickor för fjärrkontrollen. Klädseln är konstläder eller tyg i linnelook, sammetslook, chenille, manchester, mikrofiber, frotté eller teddyfleece. Mät platsen innan du väljer: ryggen behöver fritt mot väggen när den fälls, och i lyftläget reser sig fåtöljen högre än när du sitter.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är en uppresningsfåtölj?",
        a: "En vilfåtölj som lyfter och tippar sitsen framåt, så att det blir lättare att resa sig. Samma kontroll fäller ryggen bakåt till liggläge. De flesta lyfts av en elmotor.",
      },
      {
        q: "Hur hög ska sitsen vara?",
        a: "Ungefär lika hög som din knäveckshöjd, mätt med skorna på. Sitter du för lågt får knän och höfter arbeta mer innan lyftet hjälper till, och sitter du för högt når fötterna inte golvet. Sitthöjden står på varje produktsida.",
      },
      {
        q: "Behöver en uppresningsfåtölj ström?",
        a: "Ja. Lyft och liggläge styrs med el, så fåtöljen behöver ett eluttag inom räckhåll för sladden. Vid strömavbrott står den kvar i det läge den har.",
      },
      {
        q: "Vad är skillnaden mellan en och två motorer?",
        a: "Med en motor följer fotstödet med ryggen. Med två motorer ställer du rygg och fotstöd var för sig, så att du kan ha benen uppe och sitta upprätt.",
      },
    ],
  },

  "utesoffor-loungegrupper": {
    intro: [
      "En loungegrupp flyttar ut vardagsrummet. Här finns set med soffa, fåtöljer och soffbord, L-formade loungesoffor som delas upp som du vill, små utesoffor för två och en rund variant med soltak.",
      "Börja med hur ni sitter. Vill ni ligga och läsa är en schäslong eller en hörngrupp rätt, äter ni ofta ute behövs ett högre bord. Rita gruppens mått på altanen och lämna en gångväg runt om, annars blir det trångt så fort någon ställer sig upp.",
      "Konstrotting är tät, mjuk att sitta mot och enkel att spola av. Aluminium rostar inte och är lätt att flytta, medan akacia vill ha olja en gång om året. Klädsel som går att ta av och tvätta gör störst skillnad efter en sommar med solkräm och glass.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan loungegruppen stå ute på vintern?",
        a: "Stommen klarar det om den täcks och luften kan röra sig under överdraget. Dynorna ska in i ett torrt utrymme eller i en dynbox som står skyddat. Snö ska borstas bort, för tyngden kan böja sitsen.",
      },
      {
        q: "Hur får jag bort mögelfläckar på dynorna?",
        a: "Borsta med ljummet vatten och lite tvättmedel, skölj noga och torka i solen. Är klädseln tvättbar går den i maskin på det gradtal som står på lappen. Mögel kommer av fukt, så ställ dynorna på högkant när de blivit blöta.",
      },
      {
        q: "Vad är skillnaden mellan loungegrupp och matgrupp?",
        a: "I en loungegrupp sitter du lågt och lutar dig bakåt, och bordet är till för kaffe och glas. I en matgrupp sitter du upprätt vid ett högre bord. Ska samma möbler klara båda behövs ett bord som går att höja.",
      },
    ],
  },

  vattenfilter: {
    intro: [
      "Ett vattenfilter tar bort smak, lukt och partiklar innan vattnet hamnar i glaset. Här finns gravitationsfilter i rostfritt stål som står på bänken utan anslutning, filterkannor för kylen, patroner som kopplas på ledningen till hela huset och destillatorer som kokar vattnet rent.",
      "Börja med vad du vill få bort. Aktivt kol tar klorsmak och lukt. Sedimentfilter tar rost och sand, och polyfosfat minskar kalkavlagringar i pannan. Har du egen brunn ska vattnet analyseras på ett laboratorium först, så att du köper rätt filter.",
      "Räkna in reservfiltren i kostnaden. Hur länge ett filter räcker anges i liter eller månader, och ett gammalt filter kan göra vattnet sämre än inget filter. Till stugan utan el är ett filter med självfall enklast, för det enda som krävs är att du fyller på upptill.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver man vattenfilter i Sverige?",
        a: "Kommunalt dricksvatten är kontrollerat och går bra att dricka som det är. Ett filter är för smaken, för kalken eller för eget vatten. För en egen brunn är provet det som avgör.",
      },
      {
        q: "Gör filtret sjövatten drickbart?",
        a: "Räkna inte med det. Ett kolfilter tar smak och lukt men inte säkert bakterier och virus. Koka vattnet eller använd ett filter som uttryckligen är gjort för att rena obehandlat vatten.",
      },
      {
        q: "Hur ofta ska filtret bytas?",
        a: "Följ antalet liter eller månader i beskrivningen, och byt tidigare om flödet blir långsamt eller smaken kommer tillbaka. Skriv datumet på filtret när du sätter i det, och skölj ett nytt kolfilter innan första glaset.",
      },
    ],
  },

  "vattenpass-lasrar": {
    intro: [
      "En laser ritar en rak linje genom hela rummet, och då syns det direkt om något lutar. Här finns krysslasrar för kakel och köksmontering, rotationslasrar med mottagare för grund och altan, stativ och klassiska vattenpass med magnet.",
      "Grön stråle syns bättre inomhus och i starkt ljus, röd drar mindre batteri. Utomhus i solsken syns strålen inte alls, och då behövs en mottagare som piper när den träffar nivån. En självnivellerande laser rätar upp sig själv om den står någorlunda plant.",
      "Vattenpasset behövs ändå. Ett långt pass visar mer rättvist än ett kort på en vägg som buktar, och magneter håller det mot stål medan du skruvar. Ett digitalt visar graden, vilket är praktiskt till ramper och avloppsrör.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur exakt är en rotationslaser?",
        a: "Vanlig noggrannhet är någon eller några millimeter på tio meter. Kontrollera den själv: markera nivån på en vägg, vrid lasern 180 grader och mät igen. Skiljer det mer än angivet behöver den justeras.",
      },
      {
        q: "Vilken laser behöver jag till en altan?",
        a: "En rotationslaser med mottagare och mätstång, för då kan du mäta plinthöjd ensam på långt avstånd. För väggar, kakel och skåp inne räcker en krysslaser.",
      },
      {
        q: "Hur vet jag att vattenpasset visar rätt?",
        a: "Lägg det på en plan yta och läs av bubblan, vänd det sedan 180 grader på samma ställe. Visar bubblan samma läge är passet rakt. Gör samma sak lodrätt mot en vägg.",
      },
    ],
  },

  vaxthus: {
    intro: [
      "Med ett växthus kan du så tidigare på våren och skörda längre in på hösten. Här finns växthus i olika storlekar och material: miniväxthus med hyllor till altanen och balkongen, väggväxthus som står mot huset, tomatväxthus med duk och växthus i aluminium eller trä med skivor av polykarbonat.",
      "Börja med platsen. Växthuset behöver sol, lä och plan mark, och dörren ska gå att öppna helt. På en altan eller längs en fasad räcker ett miniväxthus eller ett väggväxthus långt. Vill du gå in och arbeta stående behöver du ståhöjd, så jämför höjden i beskrivningen med din egen längd.",
      "Ett växthus med stålram och plastduk väger lite och går att ta ner till vintern. Polykarbonat på en ram av aluminium eller trä är styvare och tänkt att stå kvar, men kräver ett plant underlag och mer tid vid monteringen. Förankra växthuset samma dag som du bygger det, för det fångar vind som ett segel. Vill du odla i rader direkt i jorden har tunnelväxthusen en egen sida.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behövs bygglov för ett växthus?",
        a: "Oftast inte. Ett växthus räknas som en komplementbyggnad. Enligt Boverket får den byggas utan lov inom detaljplan om den är högst 30 kvadratmeter, har en nock på högst 4,0 meter och står minst 4,5 meter från tomtgränsen. Närmare gränsen behövs grannens skriftliga medgivande. Tomtens lovfria byggnader får tillsammans vara högst 45 kvadratmeter. Kommunen kan ha egna regler för ditt område, så fråga där först.",
      },
      {
        q: "Vilket växthus är bäst: polykarbonat, glas eller plastduk?",
        a: "Det beror på hur länge växthuset ska stå. Plastduk väger lite och är lätt att ta ner, men solen sliter på den och den behöver bytas med tiden. Polykarbonat splittras inte, väger mindre än glas och håller värmen bättre när skivan har dubbla väggar. En sådan skiva kallas också kanalplast. Glas är klart och tål repor bättre, men det är tungt och kräver en stadig grund.",
      },
      {
        q: "Kan växthuset stå ute på vintern?",
        a: "Ta av duken innan snön kommer, eller ta ner hela växthuset. Duken är gjord för regn och inte för snölast. Ett växthus med polykarbonat kan stå kvar om du skottar taket när snön ligger tjock. Jämför med taklasten, om den står i beskrivningen.",
      },
      {
        q: "Hur hindrar jag att växthuset blåser bort?",
        a: "Ställ det i lä, gärna mot en vägg eller ett plank. Tryck ner markpinnarna helt, spänn linorna och gräv ner dukens kant om den har en. En sockel förankras i marken med markankare. I ett miniväxthus med hyllor ställer du tunga krukor längst ner, så välter det inte lika lätt.",
      },
      {
        q: "Vilket växthus passar på balkongen?",
        a: "Ett smalt miniväxthus med hyllor. Mät golvytan och räkna med plats för att öppna dörren. Kontrollera hur mycket varje hyllplan bär, för krukor med våt jord är tunga. Öppna när solen ligger på, för i ett litet växthus stiger värmen snabbt även tidigt på våren.",
      },
    ],
  },

  "vaxtlampor-inomhusodling": {
    intro: [
      "I februari är ljuset det som saknas, inte värmen. En växtlampa låter tomatplantorna bli korta och kraftiga i stället för långa och bleka. Här finns odlingslampor med fullspektrum, växthyllor med inbyggt ljus, odlingstält som reflekterar ljuset och hydroponiska torn med pump.",
      "Räkna med ungefär 15 timmar ljus per dygn för fröplantor och sallad, och låt växterna vila på natten. Häng lampan nära och höj den när plantorna växer. Känns det varmt mot handen vid bladen sitter den för lågt.",
      "Hydroponisk odling betyder att rötterna står i vatten med näring i stället för jord. Sallad blir klar på ett par månader och ingen jord hamnar på golvet. Du behöver mäta pH, fylla på vatten och tvätta systemet mellan omgångarna.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken färg ska växtlampan ha?",
        a: "Fullspektrum, alltså vitt ljus som liknar dagsljus, fungerar från frö till skörd och är skönast att ha i ett rum. Lila lampor ger rött och blått ljus och växterna trivs, men det är svårt att se hur de mår.",
      },
      {
        q: "Hur mycket kostar det att ha en växtlampa tänd?",
        a: "En lampa på 100 watt som lyser 15 timmar om dygnet drar 1,5 kWh, alltså 45 kWh i månaden. Gångra med ditt elpris. En dimmer och en timer sänker kostnaden.",
      },
      {
        q: "Vad passar bäst att odla hydroponiskt?",
        a: "Bladgrönt som sallad, pak choi, basilika och mynta. Jordgubbar och chili går också men behöver mer ljus och pollineras för hand. Rotfrukter gör sig bättre i jord.",
      },
    ],
  },

  viktvastar: {
    intro: [
      "En viktväst gör den vanliga promenaden till ett träningspass. Här finns mjuka västar i neopren med järnsand för promenad och löpning, justerbara västar där vikterna tas ur, och en modell där du laddar med egna viktskivor.",
      "Börja lätt. Ungefär en tjugondel av din kroppsvikt räcker de första veckorna, och för styrketräning kan du gå mot en tiondel. Västen ska sitta tätt utan att trycka mot halsen, så att den inte studsar när du går fort.",
      "Justerbara vikter lönar sig om flera ska dela väst eller om du vill öka stegvis. En fast väst är jämnare fördelad och mjukare. Reflexränder är inget extra i Sverige, där halva året är mörkt när du går ut.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur tung viktväst ska jag välja?",
        a: "Till promenader räcker ett par kilo för den som är ny och omkring fem kilo för den som är van. Kan du inte gå med rak rygg och prata samtidigt är den för tung.",
      },
      {
        q: "Är det bra att gå med viktväst varje dag?",
        a: "Det går, om du ökar långsamt och tar viktfria dagar emellan. Känner du av knän, höfter eller rygg gör du uppehåll. Är du gravid eller har benskörhet eller hjärtproblem ska du fråga vården först.",
      },
      {
        q: "Hur tvättar man en viktväst?",
        a: "Ta ur vikterna om det går och handtvätta tyget i ljummet vatten. En väst med fast fyllning torkas av och får hänga på tork i luften. Lägg den inte i maskinen, för järnsand och järnkulor rostar.",
      },
    ],
  },

  "whiteboards-anslagstavlor": {
    intro: [
      "En tavla på väggen gör att hela gruppen ser samma plan. Här finns magnetiska whiteboardtavlor, ramlösa glastavlor, anslagstavlor i kork och tyg, låsbara tavlor med dörr och griffeltavlor som ställs på golvet utanför butiken.",
      "Välj storlek efter avstånd. Till hemmakontoret räcker en tavla i bredd med skrivbordet, till ett mötesrum behövs mer, så att den som sitter längst bort kan läsa. Häng den så att mitten hamnar i ögonhöjd för den som skriver.",
      "En lackerad whiteboard är lätt och billig. Glas kostar mer men blir inte grått av gamla pennor och repas inte lika lätt. På en magnetisk glastavla behövs starka magneter, eftersom glaset är tjockt. Kork och tyg passar bättre när papper ska sitta uppe länge.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur får jag bort gammal penna från whiteboarden?",
        a: "Rita över strecken med en ny whiteboardpenna och torka medan bläcket är vått. Hjälper inte det tar du lite T-sprit på en mjuk trasa. Skura aldrig, för repor gör att tavlan drar åt sig färg.",
      },
      {
        q: "Fungerar vanliga magneter på en glastavla?",
        a: "Oftast inte. Glaset ligger mellan magneten och stålet, så det krävs starka neodymmagneter. På en whiteboard med stålyta fungerar vanliga magneter.",
      },
      {
        q: "Hur hänger jag upp en tung tavla?",
        a: "Leta upp reglarna eller använd expanderplugg i gips. Skruva med vattenpass och låt någon hålla emot när tavlan hängs på, särskilt om den är av glas.",
      },
    ],
  },

  "badrum-hemtextil": {
    intro: [
      "Här finns det som gör badrummet och tvättstugan lättare att använda: duschpallar och en duschstol, handduksvärmare och handdukshållare, skåp och hyllor för tvätten, tvättkorgar och tvättsorterare i bambu, LED-speglar och en duschmatta i akaciaträ. Till hemtextilen hör panelgardiner, gardinskenor, en elektrisk värmefilt och en ställbar kilkudde för sängen.",
      "Duschpallarna ställs i höjd med en fjäderknapp i varje ben, sammanlagt från 39 till 56,5 cm, och sitsen har hål som släpper igenom vattnet. Den runda pallen är 32,5 cm i diameter och passar i en trång duschkabin, och duschstolen med rygg- och armstöd bär 158 kg. För toaletten finns en förhöjning med armstöd som höjer sitsen 9 cm och en hopfällbar toalettpall i bambu som bär 130 kg.",
      "Tvättsorteraren i bambu rymmer 83 liter i en tvättpåse och tre fack, och tvättskåpet på 70 × 38 cm har två korgar som fälls framåt. Flera LED-speglar har antiimma och är klassade IP44. Panelgardinerna hänger på en skena som ställs från 116 till 218 cm.",
      "Värmefilten på 180 × 130 cm har 10 värmelägen mellan 24 och 42 °C och en timer som ställs på 1 till 10 timmar. Fler skåp och speglar finns på sidorna Badrumsskåp, Medicinskåp och Badrumsspeglar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken höjd ska duschpallen ha?",
        a: "Rätt höjd är den där fötterna når golvet och knäna ligger ungefär i höjd med höfterna, för då är det lättast att resa sig. Duschpallarna ställs från 39 till 56,5 cm. Ska du sätta dig på pallen vid badkaret och svänga in benen behöver den stå högt, eftersom ett badkar har en kanthöjd runt 55 cm.",
      },
      {
        q: "Var ska handduksvärmaren sitta?",
        a: "Nära duschen eller badkaret, så att handduken nås utan att du måste gå över golvet, men inte där vattnet sprutar. Följ avstånden i bruksanvisningen. Ska värmaren anslutas fast till elen behöver du ett registrerat elinstallationsföretag.",
      },
      {
        q: "Får tvättmaskinsskåpet plats över min tvättmaskin?",
        a: "En vanlig frontmatad tvättmaskin är 85 cm hög och 60 cm bred. Öppningen nedtill i tvättmaskinsskåpet är 94 cm hög och 63 cm bred, alltså med marginal åt båda hållen, och skåpet är 24 cm djupt. Samma öppning rymmer också en toalettstol.",
      },
      {
        q: "Går värmefilten att tvätta?",
        a: "Ja, filten går att tvätta i maskin när kontrollenheten är bortkopplad. Den har överhettningsskydd och en timer som ställs på 1 till 10 timmar.",
      },
    ],
  },

  badrumsskap: {
    intro: [
      "Ett badrumsskåp ska rymma mycket på liten yta och klara badrummets fukt. Här samlar vi smala skåp som får plats bredvid tvättstället, högskåp för handdukar och flaskor, tvättställsskåp, spegelskåp och medicinskåp som går att låsa.",
      "De smala skåpen börjar på 16 cm i bredd och högskåpen går upp till 185 cm, så de flesta badrum har en plats för ett. Stommarna är av lackerad MDF eller spånskiva, bambu eller rostfritt stål, och flera har justerbara hyllplan. Två av högskåpen har en inbyggd tvättkorg bakom en lucka, och på några skåp stängs dörrarna mjukt.",
      "Nästan alla medicinskåp låses med kod eller nyckel, så att mediciner hålls utom räckhåll för barn, och de flesta hängs på väggen. Till de höga skåpen följer tippskydd som ska fästas i väggen. Torka av skåpen med en lätt fuktad trasa och vädra badrummet efter duschen.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Passar ett badrumsskåp i ett litet badrum?",
        a: "Ja, välj efter bredden. De smala skåpen är från 16 cm breda och flera högskåp är bara 20 cm. Mät platsen bredvid tvättstället och räkna med utrymme för att öppna dörren.",
      },
      {
        q: "Går medicinskåpen att låsa?",
        a: "Ja, nästan alla. Fyra har kodlås och tio har nyckellås, och vilket lås skåpet har står i produktbeskrivningen.",
      },
      {
        q: "Behöver skåpen monteras?",
        a: "Ja, de flesta levereras omonterade och monteras efter anvisningen i paketet. De höga skåpen ska dessutom fästas i väggen med tippskyddet som följer med.",
      },
    ],
  },

  badrumsspeglar: {
    intro: [
      "En badrumsspegel ska ge dig en tydlig spegelbild vid tandborstning, rakning och sminkning, och den påverkar också hur badrummet känns. Här samlar vi badrumsspeglar med och utan belysning, spegelskåp med förvaring bakom spegeldörrarna och speglar med hylla, i former som rund, rektangulär och bågformad.",
      "LED-speglar ger ett jämnt ljus som lyser upp ansiktet utan skuggor. Ljusets färg anges i kelvin: runt 3 000 K ger ett varmt och mjukt sken, medan runt 6 000 K liknar dagsljus och visar färgerna tydligare. En dimbar spegel låter dig välja ljusstyrka efter tid på dygnet, och antiimma är en värmefolie bakom glaset som håller spegelytan varmare än luften, så att imman inte fastnar efter duschen.",
      "Kontrollera i beskrivningen hur spegeln ansluts. Fast anslutning till elnätet ska göras av en behörig elektriker, och en spegel med el ska ha en IP-klass som passar badrummet: IP44 tål vattenstänk. Placera ändå spegeln så att duschen inte sprutar direkt på den, och mät handfatet eller skåpet så att spegeln blir lika bred eller något smalare.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är antiimma på en badrumsspegel?",
        a: "En värmefolie eller värmeplatta bakom glaset som blir lätt varm och håller den yta den täcker fri från imma när badrummet är fullt av ånga. Kontrollera i produktbeskrivningen hur stor yta den täcker och om den stänger av sig själv efter en stund.",
      },
      {
        q: "Vilken färgtemperatur ska jag välja?",
        a: "Ett varmt ljus på runt 3 000 K är mjukt och trivsamt, ett neutralt ljus på runt 4 000 K passar vardagen och ett kallare ljus på runt 6 000 K liknar dagsljus och visar färger tydligare vid sminkning och rakning. Har spegeln valbara ljusfärger byter du med en touchknapp eller en knapp på spegeln.",
      },
      {
        q: "Hur ansluts en badrumsspegel med belysning?",
        a: "Det varierar: antingen fast anslutning till elnätet eller en sladd med stickpropp. Kontrollera i beskrivningen vilket som gäller. Fast anslutning ska göras av en behörig elektriker. Välj en spegel med en IP-klass som passar badrummet, och montera den med skruv och plugg som passar väggen så att den hänger stadigt.",
      },
      {
        q: "Spegel med hylla eller spegelskåp?",
        a: "En spegel med hylla ger en liten avställningsyta för tandborstar och burkar. Ett spegelskåp har förvaring bakom spegeldörrarna och passar när du vill dölja flaskor och tuber. Mät djupet så att skåpdörrarna kan öppnas fritt.",
      },
    ],
  },

  barbord: {
    intro: [
      "Här hittar du barbord för köket och vardagsrummet: set med två eller fyra pallar, set med två eller fyra stolar med ryggstöd, tre höj- och sänkbara barbord, ett vridbart barbord med glasskåp och en hopfällbar bardisk som packas i en väska. Här finns också barbord som säljs utan stolar och snurrbara barpallar med gaslyft.",
      "Borden i seten är 80 till 121,5 cm breda, och sitthöjden är 57 till 68 cm, alltså högre än vid ett matbord. Flera av seten har hyllor, och på ett av dem bär skivan 170 kg. Ett annat har vinställ och glashållare.",
      "De höj- och sänkbara barborden är runda, drygt 60 cm i diameter, och ställs mellan 70 och 90 cm, 67 och 93 cm eller 76 och 97 cm. Det vridbara barbordet på 150 cm har skåp med dörrar i räfflat glas och en sidomodul, och bardelen vrids ut i vinkel eller läggs rakt.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur högt är ett barbord?",
        a: "De flesta barbord i seten här är 87 till 95 cm höga, och sitthöjden är 57 till 68 cm. Ett vanligt matbord är lägre, så barbordet passar med pallar eller barstolar och inte med vanliga stolar.",
      },
      {
        q: "Hur mycket plats behöver ett barbord med pallar?",
        a: "Räkna med utrymme att dra ut pallarna. För setet på 105 cm anges en golvyta på minst 200 × 140 cm, och för setet med två hyllplan 1,5 × 1,5 meter.",
      },
      {
        q: "Vad är en bardisk?",
        a: "En disk att stå bakom och servera från. Bardisken här fälls upp utan verktyg, har en förvaringshylla och en front i tyg som går att ta av, och packas i en bärväska. Den finns i två längder, 98 och 110 cm.",
      },
    ],
  },

  barnmobler: {
    intro: [
      "Här hittar du barnmöbler: barnfåtöljer och barnsoffor, barnbord med stolar, barnskrivbord, stapelbara barnpallar, stegpallar, två barnsängar för en madrass på 140 × 70 cm, sminkbord för barn, bokhyllor och leksakshyllor med tygboxar och låga barngarderober med klädstång och spegel.",
      "Barnfåtöljerna finns i teddyfleece, manchester, linnelook och konstläder, och den med kronrygg och den med rutmönstrad rygg har en fotpall eller pall till. En har ett fällbart ryggstöd och blir 90 cm lång. Barnsoffan på 77 cm har plats för två barn och bär 80 kg.",
      "Sminkborden för barn har spegel och pall eller stol, och på flera är spegeln av akryl, som inte splittras. Tre blir skrivbord när spegeln tas av, och ett barnbord och tre sminkbord är testade enligt leksaksstandarden EN 71. Två av barnskrivborden är höj- och sänkbara och har en skiva som lutar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Från vilken ålder passar barnfåtöljerna?",
        a: "Det står i varje beskrivning. Fåtöljen i teddyfleece passar från 18 månader, och fåtöljerna i linnelook är gjorda för 3–5 år. Barnsoffan för två barn bär 80 kg.",
      },
      {
        q: "Vad är en utklädningsgarderob?",
        a: "En låg, öppen garderob med klädstång, hyllor och spegel i barnets höjd, så att barnet själv når kläderna. Två av dem är gjorda i trä efter Montessoriidén, och den rosa har två tyglådor.",
      },
      {
        q: "Behöver barnmöblerna monteras?",
        a: "De flesta monteras hemma, och till dem följer en anvisning. Barnsoffan i jordgubbsdesign kräver ingen montering.",
      },
    ],
  },

  belysning: {
    intro: [
      "Rätt ljus förändrar ett rum mer än de flesta möbler. I Belysning hittar du taklampor, bordslampor, vägglampor, takfläktar med belysning, dekorativa LED-björkar och ljusslingor och en bärbar LED-strålkastare för arbete ute och i verkstaden. Golvlamporna ligger också här, och de har dessutom en egen sida.",
      "Tre saker avgör valet. Sockeln måste matcha lampan du tänkt använda (E27 är vanligast). IP-klassen talar om hur mycket väta armaturen tål – utomhus och i garage vill du ha minst IP44. Ljusmängden mäts i lumen, inte watt: en LED-armatur drar en bråkdel av en gammal glödlampas effekt vid samma ljus. Allt detta anges i produktbeskrivningen.",
      "Taklamporna finns i kristall, med skärm i linne eller hampsnöre och som LED-lampor med fjärrkontroll. Bordslamporna är i keramik, trä och glas, flera har USB-uttag i foten och ett par är sladdlösa och laddbara, så att de kan stå där det saknas eluttag.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken lampsockel behöver jag?",
        a: "Sockeltypen anges för varje armatur, och E27 är den vanligaste i svenska hem. Har du redan lampor hemma, kontrollera att sockeln stämmer innan du beställer.",
      },
      {
        q: "Vilken belysning tål att stå ute?",
        a: "Det som är gjort för utomhusbruk har en IP-klass angiven, som IP44 på ljusslingan och flera LED-björkar och IP65 på LED-strålkastaren. Är ingen IP-klass angiven är armaturen tänkt för inomhusbruk.",
      },
      {
        q: "Passar en takfläkt med belysning i ett rum med lågt tak?",
        a: "Takfläkten med infällbara blad är 40 cm i diameter när den står still, och bladen fälls ut till 95 cm när den startar. Den med tre träblad är 117 cm i diameter och gjord för en takhöjd på 2,8–3 m, så mät takhöjd och yta först.",
      },
    ],
  },

  "blomstall-vaxthyllor": {
    intro: [
      "Ett blomställ samlar krukväxterna på liten yta och ger varje växt sitt eget ljus. Här samlar vi blomställ, växthyllor och blompallar för vardagsrummet, balkongen och altanen: i trappform, för hörnet, hopfällbara eller med krokar för hängande krukor.",
      "De flesta har en stomme av pulverlackerad eller rostskyddad metall och kan stå både inne och ute. Hyllor av galler släpper igenom vatten, och växtstället med tråg har en kant runt det övre planet och två dräneringshål, så att krukorna står kvar och vattnet inte blir stående.",
      "Titta på bärförmågan per plan. På de flesta ställ i metall bär varje plan 10 till 25 kg, medan blomstället i vitt med sju nivåer bär 2 kg per nivå och passar för mindre krukor. Blompallarna med mosaikskiva är tre stycken, 51, 61 och 71 cm höga, och de ryms i varandra när de ställs undan.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan blomstället stå ute?",
        a: "De flesta kan det. Stommen är pulverlackerad eller rostskyddad, och i beskrivningen står om stället är gjort för både inne och ute. Står det ute över vintern, ta in det eller ställ det under tak.",
      },
      {
        q: "Hur mycket bär ett blomställ?",
        a: "Det skiljer sig mycket. På de flesta ställ i metall bär varje plan 10 till 25 kg, blompallarna bär 30 till 50 kg och blomstället med sju nivåer 2 kg per nivå. Bärförmågan står i varje produktbeskrivning.",
      },
      {
        q: "Vad är skillnaden mellan ett blomställ och en växthylla?",
        a: "Ingen egentlig, det är två namn på samma sak: ett ställ med flera plan där krukväxterna står på olika höjd. Blompallar är lösa pallar för en kruka var, som kan ställas bredvid varandra som en trappa.",
      },
    ],
  },

  bokhyllor: {
    intro: [
      "Här hittar du bokhyllor till vardagsrummet, kontoret och barnrummet: smala och låga hyllor, kubhyllor med öppna fack, bokhyllor i trädform, en roterande kubhylla och hyllor på hjul.",
      "De höga bokhyllorna levereras med tippskydd som fäster dem i väggen. En av dem har LED-belysning i sju färger på varje plan.",
      "Barnbokhyllorna har lutande plan eller fack där omslagen syns i stället för ryggarna, så att ett barn som inte läser än hittar sin bok. Flera har formen av moln, hus eller björn, och två har tyglådor.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket tål hyllplanen?",
        a: "Det skiljer sig mycket och står i beskrivningen: från 2 kg per plan i mediahyllan och 3 kg per plan i en barnbokhylla till 20 kg per plan i den öppna bokhyllan med stålram.",
      },
      {
        q: "Måste bokhyllan fästas i väggen?",
        a: "En hög eller smal hylla ska alltid fästas, och de flesta bokhyllorna levereras med tippskydd. Skruva i väggmaterialet, inte bara i gipsskivan.",
      },
      {
        q: "Finns det bokhyllor för barn?",
        a: "Ja, med lutande plan där omslagen syns, i form av moln, hus och björn, och en kubhylla med tyglådor. Flera har rundade kanter.",
      },
    ],
  },

  boxningssackar: {
    intro: [
      "Med en boxningssäck hemma tränar du när det passar dig. Här samlar vi fristående boxningssäckar, boxsäcksställ med eller utan säck, punchingbollar på fjädrande stång, boxställ med två speedballs och kickdyna, väggfästen för en säck du redan har och en sparkdyna för thaiboxning.",
      "De flesta fristående säckarna står på en fot som fylls med vatten, sand eller båda. Foten levereras tom och fylls först när säcken står på plats, och flera har sugproppar under foten som ger grepp mot ett slätt golv. Säckarna på 135 och 156 cm är i stället förfyllda och står på en platta med sugproppar, så de behöver ingen fyllning. Punchingbollarna och de flesta ställen går att höja och sänka, och höjderna går från 125 till 231 cm.",
      "Till flera punchingbollar följer boxhandskar med. En del boxsäcksställ levereras med säck, och till andra köper du säcken separat. Ställen bär en säck på mellan 25 och 120 kg, så kontrollera vad det ställ du väljer klarar. Väggfästena håller en säck på 60 eller 100 kg, det ena med en arm som dras ut från 45 till 65 cm och det andra 80 cm ut från väggen, och säcken köper du separat.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad fyller man foten med?",
        a: "Vatten, sand eller båda. Sand ger mest tyngd: i en av säckarna tar foten 120 kg sand eller 70 kg vatten. Sanden eller vattnet köper du själv, eftersom foten levereras tom. Säckarna på 135 och 156 cm är förfyllda och står på en platta med sugproppar, så de behöver ingen fyllning.",
      },
      {
        q: "Behöver jag borra i väggen?",
        a: "Nej, de fristående säckarna och ställen står på golvet. Bara väggfästena skruvas i väggen, och fästet med nio vinklar ska sitta i betong, tegel eller massivt trä.",
      },
      {
        q: "Vad är en speedball?",
        a: "En liten boll som sitter på en fjäder eller i ett ställ och studsar tillbaka när du slår, så att du tränar snabbhet och träffsäkerhet.",
      },
    ],
  },


  byraer: {
    intro: [
      "Här hittar du byråer till sovrummet, hallen och barnrummet: smala byråer från 20 cm bredd, breda byråer upp till 130 cm, en låg modell på 51,5 cm och höga byråer med fem lådor.",
      "Ungefär hälften har tyglådor på en stomme av stål, MDF eller bambu. Flera levereras med tippskydd som fäster byrån i väggen, och det står i beskrivningen vilka.",
      "Två byråer har eluttag och USB ovanpå, så att mobilen laddas på byrån. En byrå har ett skåp bredvid lådorna.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur djup är en smal byrå?",
        a: "Flera byråer är bara 29 eller 30 cm djupa och passar i hallen eller bredvid sängen. Djupet står alltid i måtten.",
      },
      {
        q: "Varför ska byrån fästas i väggen?",
        a: "En byrå med utdragna lådor kan välta framåt, till exempel om ett barn klättrar på den. Tippskyddet håller den mot väggen, och det följer med flera av byråerna.",
      },
      {
        q: "Behöver byrån monteras?",
        a: "Ja, byråerna levereras omonterade, med anvisning i kartongen.",
      },
    ],
  },


  "dekoration-prydnad": {
    intro: [
      "Här finns dekoration för väggar, golv och hörn: väggdekor i metall och 3D-tavlor, konstgjorda träd och buxbomar i kruka, LED-björkar med ljuset på grenarna, växtpiedestaler, växtställ och väggkrukor. Speglar och fler konstgjorda växter har egna sidor, Speglar och Konstväxter.",
      "Väggdekoren levereras med krokar och hänger nära väggen. Världskartan i svart metall består av tre paneler på 50 × 80 cm som tillsammans täcker 150 cm vägg och är 1,9 cm djupa, och dekoren med skålade cirklar i svart, blått och guld är ett enda stycke på 121 × 53 cm. 3D-tavlorna i vitt och ljusgrått är 80 × 80 cm var med laserskurna former i relief.",
      "De konstgjorda träden och buxbomarna levereras färdiga i kruka, och på många ligger cement i botten så att de står stadigt. Flera är UV-beständiga och kan stå ute vid entrén eller på balkongen, till exempel lavendelträden på 60 cm och cypresserna på 90 cm. LED-björkarna är 120 till 180 cm höga med 72 till 120 lampor, och flera är klassade IP44 för utomhus under tak.",
      "Växtpiedestalerna i svart stål är 50, 70 och 90 cm höga, och hörnblomstället har tre plan som bildar en trappa ut från hörnet. Väggkrukorna i svart stål har en front i akryl, så att jord och stenar syns.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur hänger jag upp väggdekoren?",
        a: "Väggdekoren levereras med krokar, och på flera sitter de redan på baksidan, så du behöver bara skruv eller spik i väggen. Världskartan hänger i tre delar, och avståndet mellan dem väljer du själv: tätt ihop blir det en sammanhängande karta, med glapp blir det tre tavlor. 3D-tavlorna levereras färdigmonterade med krokar på baksidan.",
      },
      {
        q: "Kan de konstgjorda träden stå utomhus?",
        a: "Många kan det. De UV-beständiga, som lavendelträden och cypresserna i kruka, står både inne och ute, och cementen i krukans botten ger tyngd så att de står kvar. LED-björkarna är gjorda för inomhus eller utomhus under tak.",
      },
      {
        q: "Hur mycket bär växtställen?",
        a: "Växtpiedestalerna bär 30 kg var, så även en stor kruka med jord får plats, och hörnblomstället bär också 30 kg. Växtstället på 60 cm har en kant runt det övre planet, så att krukorna inte glider av, och två dräneringshål i botten.",
      },
    ],
  },

  "elbilar-for-barn": {
    intro: [
      "En elbil ger barnet egen fart på gården, i parken och på uppfarten. Här samlar vi alla våra eldrivna åkfordon för barn: elbilar och terrängbilar, elfyrhjulingar, elmotorcyklar, Vespa-scootrar, eltraktorer med släp och elgokarts. Det finns modeller för barn från 18 månader upp till 12 år, och flera är licensierade modeller av riktiga bilar från Mercedes-Benz, Audi, BMW, Lamborghini och Toyota.",
      "Välj efter ålder och volt. 6 V passar de minsta: farten ligger oftast på 2,5–3 km/h, och de flesta motorcyklarna i klassen har stödhjul. 12 V är det vanligaste valet från tre år, med en toppfart på upp till 8 km/h, och nästan hälften av modellerna har en fjärrkontroll så att du kan styra tills barnet kör själv. 24 V ger mer kraft för äldre barn, upp till 18 km/h, och här finns också en tvåsitsig elfyrhjuling.",
      "En full laddning räcker till 30–70 minuters körning beroende på modell, underlag och barnets vikt, och laddningen tar oftast 8–12 timmar. Maxvikten går från 20 kg på de minsta fordonen till 65 kg på de största, och flera modeller har bälte, fjädring och mjukstart.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken elbil passar mitt barns ålder?",
        a: "För barn från 18 månader passar 6 V-fordon med låg fart, till exempel elfyrhjulingar och elmotorcyklar med stödhjul. Från tre år är 12 V det vanligaste valet, och för barn upp till 12 år finns 24 V-modeller med två hastighetslägen. Kontrollera åldersintervallet och maxvikten i produktbeskrivningen.",
      },
      {
        q: "Går det att styra elbilen med fjärrkontroll?",
        a: "Ja, nästan hälften av modellerna har en fjärrkontroll för föräldern. Med den styr du bilen tills barnet klarar det själv, och de flesta av de modellerna har dessutom bälte.",
      },
      {
        q: "Hur länge räcker batteriet?",
        a: "En full laddning ger 30–70 minuters körning, beroende på modell, underlag och barnets vikt. Laddningen tar oftast 8–12 timmar, så det enklaste är att ladda över natten.",
      },
    ],
  },

  "eldkorgar-eldstader": {
    intro: [
      "En eldkorg eller eldstad utomhus samlar sällskapet på uteplatsen, även när kvällarna blir kalla. Här samlar vi eldkorgar från Ø38 till Ø75 cm, rökfria modeller, eldkorgar med grillgaller och gnistkåpa, en eldkorg formad som ett torn, ett eldbord med bordsyta runt elden och ett fyrfat i stål.",
      "De rökfria eldkorgarna har sekundärförbränning, som bygger på lufthål i korgen. Täcks hålen slutar den att fungera, och den förutsätter torr ved: blöt ved ryker oavsett vad korgen gör.",
      "Flera eldkorgar har grillgaller och gnistskydd. Vad som ingår, till exempel gnistskydd, grillgaller och eldgaffel, står i produktbeskrivningen.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Varför ryker min rökfria eldkorg?",
        a: "Fuktig ved är den vanligaste orsaken – den ryker oavsett hur förbränningen är konstruerad. Elda med torr ved, och täck inte lufthålen, för då slutar den sekundära förbränningen att fungera.",
      },
      {
        q: "Kan jag grilla på eldkorgen?",
        a: "Ja, flera av eldkorgarna har ett grillgaller som läggs över elden. Vilka som har det står i produktbeskrivningen.",
      },
      {
        q: "Får jag elda när det är eldningsförbud?",
        a: "Under eldningsförbud gäller länsstyrelsens eller kommunens besked, och reglerna skiljer sig åt beroende på om du lagar mat eller bara eldar för värmen. Kontrollera vad som gäller där du bor innan du tänder.",
      },
    ],
  },

  elementskydd: {
    intro: [
      "Här hittar du elementskydd, också kallade radiatorskydd, som döljer elementet bakom en spjälad front. Fronten släpper igenom den varma luften, och ovansidan blir en hylla där du kan ställa lätta saker.",
      "Skydden är 60 till 201 cm breda, 18 till 19 cm djupa och 81 till 95,5 cm höga. Det vita på 60 eller 90 cm finns i två bredder, ett vitt skydd dras ut från 125 till 201 cm, och det på 172 cm täcker ett långt element under ett fönster.",
      "Elementskyddet i ekton har vågräta spjälor och två lådor i överkant, och gavlarna har ett förskuret urtag för golvlisten. Flera förankras i väggen med beslag, vältskydd eller väggclips som följer med.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mäter jag för ett elementskydd?",
        a: "Mät elementets bredd, höjd och djup, inklusive rör och termostat, och jämför med skyddets innermått. Det vita på 112 cm har till exempel innermåttet 106,8 × 16,8 × 80,3 cm.",
      },
      {
        q: "Minskar ett elementskydd värmen?",
        a: "Något, eftersom skyddet står framför elementet. Den spjälade fronten släpper ändå igenom den varma luften, så värmen når rummet.",
      },
      {
        q: "Hur mycket tål hyllan ovanpå?",
        a: "På det vita skyddet på 60 eller 90 cm tål toppskivan 5 kg. Ställ bara lätta saker där, som några böcker, och torka upp spill direkt, eftersom MDF inte tål väta.",
      },
    ],
  },

  elkaminer: {
    intro: [
      "En elkamin ger känslan av en brasa utan skorsten, ved eller aska. Lågorna är LED-ljus, och kaminen värmer rummet när du vill. Här samlar vi väggkaminer att hänga på väggen eller bygga in, fristående kaminer och konsolmodeller, en cylindrisk kamin och små elkaminer på ben.",
      "Effekten är 1200 till 2000 W, och de flesta har två värmelägen, så att du kan välja till exempel 1000 W en sval kväll och full effekt när det är kallt. De flesta går också att köra som ren flameffekt utan värme, och flera har fjärrkontroll, termostat, timer och överhettningsskydd.",
      "Väggkaminerna finns upp till 152 cm breda, och några är gjorda för att byggas in i en vägg eller nisch. Andra ska sitta utanpå väggen, och det står i beskrivningen. Ljudnivån ligger under 50 till 55 dB, alltså hörbar i ett tyst rum men inte påträngande.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Går elkaminen att använda utan värme?",
        a: "Ja, de flesta kan köras som ren flameffekt, så att du har lågorna året om utan att rummet blir varmt.",
      },
      {
        q: "Hur mycket värmer en elkamin?",
        a: "Effekten är 1200 till 2000 W, och de flesta har ett lägre läge. En av konsolmodellerna anges värma ett rum på upp till 30 kvadratmeter.",
      },
      {
        q: "Kan man bygga in en elkamin i väggen?",
        a: "Några väggkaminer är gjorda för inbyggnad, och det står i beskrivningen. Andra ska sitta utanpå väggen och ska inte byggas in i en nisch.",
      },
    ],
  },

  "forvaring-organisering": {
    intro: [
      "Här finns förvaring till hela hemmet: förvaringsskåp och köksskåp, byråer och hyllor, puffar med plats under locket, förvaringslådor och kistor, hurtsar på hjul, klädställningar, mediahyllor, smyckesskåp och shoppingvagnar. Förvaringslådor, Smyckeskrin & smyckesskåp, Shoppingvagnar och Kassaskåp har egna sidor.",
      "Förvaringspuffen i sammet rymmer 67 liter och fälls ihop till 7,5 cm när den inte behövs, och den i beige manchester har 97 liter under locket och bär 120 kg. Smyckesskåp finns för golvet, väggen och dörren, med lås och en spegel i helfigur.",
      "Till kontoret finns hurtsar i stål med tre lådor på samma lås, och på den med hjul tar bottenlådan hängmappar i A4. Till köket finns smala skåp, som ett på 40 cm bredd och 180 cm höjd för luckan mellan kylen och väggen, och en rullvagn som bara är 13 cm bred och ryms i glipor där inget annat får plats.",
      "Klädställningen på hjul ställs från 95 till 170 cm i höjd och från 86 till 160 cm i bredd, och mediahyllan på 175 cm rymmer upp till 640 cd. Till verkstaden och hobbyrummet finns stapelbara plastlådor, och till entrén paraplyställ och skohyllor.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket ryms i en förvaringspuff?",
        a: "De minsta tar en filt och några kuddar. Puffen i sammet rymmer 67 liter, den i gräddvitt 84 liter och den i beige manchester 97 liter. Mät facket under locket, inte puffens yttermått, om något bestämt ska få plats.",
      },
      {
        q: "Kan hurtsen låsas?",
        a: "Ja, flera hurtsar låses, och på stålhurtsarna med tre lådor låses alla lådor med samma nyckel. Hurtsen på hjul är 60 cm hög och rullar in under skrivbordet, och bottenlådan har skenor för hängmappar i A4.",
      },
      {
        q: "Var hittar jag byråer och bokhyllor?",
        a: "Byråer, Bokhyllor och Skoskåp & skobänkar ligger under Möbler, och Tvättkorgar under Badrum & tvätt i Hem & Inredning. På deras egna sidor kan du filtrera på mått, material och antal lådor.",
      },
    ],
  },

  "friluftsliv-resa": {
    intro: [
      "Här samlar vi utrustning för campingen, vandringen och resan: sovsäckar, liggunderlag och campingsängar, campingstolar och campingbord, vandringsryggsäckar och vandringsstavar, strandvagnar, metalldetektorer och resväskor. Kylboxarna finns under Camping & kylboxar, och tillbehören till husvagnen under Husbil & husvagn.",
      "Tält och Taktält har egna sidor. Mumiesovsäcken finns med komfort ned till plus 4 eller minus 5 °C.",
      "Resväskorna har hårt skal, TSA-lås och fyra snurrhjul, från handbagagekofferten på 56 cm och 40 liter till den stora på 77 cm som rymmer 103 liter. För barnen finns en resväska på 26 liter som de kan sitta och åka på. Vandringsstavarna i kolfiber väger 193 g styck och ställs mellan 62 och 135 cm.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilket tält ska jag välja?",
        a: "Utgå från hur ni tar er fram. Bär du tältet i ryggsäcken eller på cykeln är vikt och packmått viktigast, och tvåmanstältet på 1,44 kg packas ner till en rulle på Ø 13 × 40 cm. Står ni med bilen på campingen passar ett tunneltält med sovrum och vardagsrum, eller ett uppblåsbart tält som står på 10–15 minuter.",
      },
      {
        q: "Vilken sovsäck behöver jag?",
        a: "Titta på komforttemperaturen, alltså den temperatur där du sover bekvämt. Mumiesovsäcken finns i en version för sommar och tidig höst med komfort ned till plus 4 °C och en varmare med komfort ned till minus 5 °C. Dunsovsäcken i kuvertmodell öppnas helt och kan användas som filt.",
      },
      {
        q: "Hur stor resväska behöver jag?",
        a: "Handbagagekofferten på 56 cm rymmer 40 liter, mellanstorleken på 66 cm rymmer 68 liter och den stora på 77 cm rymmer 103 liter, vilket räcker till en längre resa eller en familjs packning. Kontrollera flygbolagets mått för handbagage innan du packar. Mellanstorleken och den stora går att expandera när det behövs mer plats.",
      },
    ],
  },

  garagetalt: {
    intro: [
      "Ett garagetält ger motorcykeln, cyklarna och trädgårdsredskapen tak över huvudet utan att du behöver bygga något. Här samlar vi våra garagetält, från 120 × 179 cm för två cyklar eller en motorcykel till ett tält på 300 × 300 cm med 9 m² golvyta, och ett förrådstält på 300 × 447 cm med 13,4 m², där du går upprätt över hela golvet. För motorcykeln finns också ett motorcykelgarage i Oxfordtyg på 345 × 135 cm med en front som skjuts bakåt över taket.",
      "De flesta har stomme i galvaniserat stål och duk i PE eller polyester, och dörren rullas upp eller öppnas med dragkedja. Förankring följer med, oftast markankare eller jordspett och spännlinor, så att tältet står stadigt. Titta på snölasten – den står för varje modell, till exempel 5 eller 10 kg per kvadratmeter – och borsta av taket efter snöfall.",
      "Ett tält på 162 × 221,5 cm är djupt nog för en motorcykel eller ett par cyklar efter varandra.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Klarar garagetältet snö?",
        a: "Snölasten står för varje modell, till exempel 5 eller 10 kg per kvadratmeter. Det räcker för ett lätt snölager, så borsta av taket efter snöfall.",
      },
      {
        q: "Vad får plats i ett garagetält?",
        a: "Tältet på 120 × 179 cm rymmer två cyklar, en motorcykel eller trädgårdsredskap. Tältet på 162 × 221,5 cm är djupt nog för en motorcykel eller ett par cyklar efter varandra, och det stora tältet på 300 × 300 cm har 9 m² golvyta. I förrådstältet på 13,4 m² får en motorcykel och ett hyllställ plats samtidigt.",
      },
      {
        q: "Hur förankras tältet?",
        a: "Förankring följer med, oftast markankare eller jordspett och spännlinor. Garagetältet på 190 × 230 cm har dessutom expanderskruvar och motorcykelgaraget expanderpluggar för betong och annat hårt underlag.",
      },
    ],
  },

  gnistskydd: {
    intro: [
      "Här hittar du gnistskydd, också kallade brasskärmar, som ställs framför den öppna spisen och fångar gnistor och glöd som flyger ut ur elden. De står fritt och flyttas undan när du lägger in ved.",
      "De flesta har tre paneler, där sidopanelerna vinklas bakåt så att skyddet står stadigt och täcker även åt sidorna. Bredden är 96 till 141 cm och höjden 50 till 85 cm, så mät spisens öppning innan du väljer.",
      "Ett gnistskydd är guldfärgat och har dubbeldörrar i mitten, och ett har handtag och en välvd mittpanel. Gnistskyddet i smidesdesign på 128 cm levereras färdigmonterat, och flera går att fälla ihop när de inte används.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stort gnistskydd behöver jag?",
        a: "Skyddet ska vara bredare och högre än spisens öppning, så att det täcker hela eldstaden. Ett tredelat skydd tar mindre bredd när det vinklas: det som är 114 cm brett utfällt spänner 108 cm vinklat.",
      },
      {
        q: "Vad är skillnaden mellan gnistskydd och brasskärm?",
        a: "Ingen, det är två namn på samma sak: en skärm av metall som ställs framför en öppen eld och tar emot gnistorna.",
      },
      {
        q: "Blir gnistskyddet varmt?",
        a: "Ja, metallen blir varm när den står nära elden. Låt skyddet svalna innan du flyttar det, och håll barn och husdjur borta från det medan det brinner.",
      },
    ],
  },

  golvlampor: {
    intro: [
      "En golvlampa ger ljus där taklampan inte når: bredvid soffan, vid läsfåtöljen eller i ett mörkt hörn. Här samlar vi båglampor, golvlampor med inbyggd LED, lysande pelare, lampor med skärm i tyg eller linnelook, golvlampor med hyllor och lampset där golvlampan har två bordslampor i samma stil.",
      "Lamporna är från 120 till 190 cm höga, och några går att höja och sänka. De flesta båglamporna har en tung fot i marmor som håller den långa armen stadig. Flera går att dimra, många har fjärrkontroll och de flesta har en fotbrytare, så att du tänder utan att böja dig.",
      "Titta på ljuskällan innan du beställer. I lamporna med inbyggd LED sitter ljuset fast, till några lampor med E27-sockel ingår lamporna och till andra köper du dem separat. Flera LED-lampor går att ställa om mellan varmt och kallt ljus, från 3000 till 6500 kelvin.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Ingår glödlampan?",
        a: "Det beror på lampan. I lamporna med inbyggd LED sitter ljuskällan fast. Till några lampor med E27-sockel ingår lamporna, till andra köps de separat, och det står i produktbeskrivningen.",
      },
      {
        q: "Vad är en båglampa?",
        a: "En golvlampa med en lång, böjd arm som når ut över soffan eller bordet, så att ljuset kommer ovanifrån. Foten är tung, ofta i marmor, så att lampan står stadigt.",
      },
      {
        q: "Kan jag ladda mobilen i lampan?",
        a: "Ja, i två av golvlamporna med hyllor. De har både USB-A, USB-C och ett vanligt eluttag. Golvlampan med två små bord i bambu har plats för mobilen men inget uttag.",
      },
    ],
  },

  "grill-utekok": {
    intro: [
      "Grillen är samlingspunkten på altanen. Här samlar vi gasolgrillar, kolgrillar och planchor, grillvagnar och campingbord, kylboxar och kylvagnar för drycken, och tillbehör som grilltält och eldstadsverktyg. Eldkorgarna har en egen sida under Eldkorgar & eldstäder.",
      "Gasolgrillarna har från två till fem brännare, och en plancha är en stekhäll som värms av gasolbrännare. Till både gasolgrillarna och planchorna följer regulator och slang med, så du behöver bara en gasolflaska. Kolgrillarna finns på vagn och på hjul, och som portabla och hopfällbara modeller.",
      "Två av kylboxarna håller kylan i upp till 72 timmar på is, den ena helt utan el, och flera kylboxar och kylvagnar står på hjul.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Ingår regulator och slang?",
        a: "Ja, till både gasolgrillarna och planchorna ligger regulator och slang i kartongen. Gasolflaskan köper du separat.",
      },
      {
        q: "Hur länge håller kylboxen kylan?",
        a: "Det beror på modell och på hur mycket is du lägger i. Den som håller längst klarar upp till 72 timmar på is, och tiden anges i produktbeskrivningen.",
      },
      {
        q: "Kan jag grilla på en eldkorg?",
        a: "Ja, flera av eldkorgarna har grillgaller. De finns under Eldkorgar & eldstäder.",
      },
    ],
  },

  "gunghastar-gungdjur": {
    intro: [
      "En gunghäst tränar balansen utan att barnet tänker på det. Här samlar vi bland annat klassiska gunghästar i trä, mjuka hästar i plysch på medar, gungdjur i form av olika djur och åkhästar på hjul.",
      "Kontrollera rekommenderad ålder och maxvikt i specifikationen på produktsidan, och följ dem. En klassisk gunghäst utan ryggstöd kräver att barnet kan sitta och hålla balansen själv, medan gungdjur med ryggstöd och säkerhetsbälte är gjorda för yngre barn.",
      "Trä är lätt att torka av med en fuktad trasa, medan plysch är mjukare och kan ha ljud eller melodier som drivs av batterier. En elektrisk åkhäst drivs av ett batteri som laddas enligt beskrivningen. Ställ gungdjuret på ett plant, fast underlag bort från trappor och kanter, och låt alltid en vuxen ha uppsikt när barnet gungar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Från vilken ålder passar en gunghäst?",
        a: "Det beror på modellen. Ett gungdjur med ryggstöd och säkerhetsbälte är gjort för yngre barn, medan en klassisk gunghäst utan ryggstöd kräver att barnet kan hålla balansen själv. Kontrollera rekommenderad ålder i specifikationen på produktsidan och följ den.",
      },
      {
        q: "Trä eller plysch?",
        a: "En gunghäst i trä är lätt att torka av med en fuktad trasa och tål mycket lek. En plyschhäst är mjukare och kan ha ljud eller melodier. Kontrollera i beskrivningen om klädseln går att ta av och tvätta.",
      },
      {
        q: "Hur mycket får barnet väga?",
        a: "Maxvikten skiljer sig mellan modellerna, så kontrollera den i specifikationen på produktsidan innan du köper.",
      },
      {
        q: "Behövs det batterier?",
        a: "Ett djur med ljud eller melodier drivs av batterier, och en elektrisk åkhäst har ett batteri som laddas. Kontrollera i beskrivningen vilka batterier som behövs och om de ingår.",
      },
    ],
  },

  halloweendekoration: {
    intro: [
      "Halloweendekoration gör entrén och trädgården till en del av kvällen. Här samlar vi två sorters figurer: uppblåsbara spöken, pumpor, skelett och portar för gräsmattan, och animerade häxor, zombier, clowner och liemän som rör sig, lyser och låter när någon kommer nära.",
      "De uppblåsbara figurerna reser sig av sig själva när du kopplar in fläkten och håller formen så länge den går. De lyser inifrån, och de flesta har en duk som är IP44-klassad för regn och stänk. Till de flesta följer markpinnar och linor med för att förankra figuren i gräset. Fläkten behöver ström, så ställ figuren nära ett uttag eller använd en förlängningssladd för utomhusbruk.",
      "De animerade figurerna drivs med batterier och behöver ingen sladd. De flesta startar av rörelse, ljud eller beröring och tänder ögonen, rör sig och skriker, ylar eller skrattar. Många är gjorda för att stå inne eller under tak, till exempel i hallen eller på verandan.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Tål de uppblåsbara figurerna regn?",
        a: "De flesta har en duk som är IP44-klassad, vilket täcker regn och stänk. Förankra figuren med markpinnarna och linorna, och ta in den vid storm – en hög duk tar mycket vind.",
      },
      {
        q: "Ingår batterier i de animerade figurerna?",
        a: "I de flesta gör de inte. Vilka batterier figuren behöver står i produktbeskrivningen, så köp dem samtidigt om figuren ska vara igång samma kväll som paketet kommer.",
      },
      {
        q: "Varför startar figuren av sig själv?",
        a: "Sensorn är känslig med flit, så att den reagerar på ett barn som kommer gående. Blåst och trafikbuller kan därför också starta den. Står figuren blåsigt kan du slå av den mellan besöken och slå på den igen när det ringer på.",
      },
    ],
  },

  "hamsterburar-gnagarburar": {
    intro: [
      "Här finns hamsterburar i trä, en dvärghamsterbur, hamsterburar med rörsystem och tunnlar och större gnagarburar för råtta, degu och chinchilla. En stor hamsterbur i trä på ben mäter 110 cm och har ett enda öppet plan, och gnagarburen på 128 cm med fyra plan står på hjul.",
      "Hamstrar gräver, så bäddens djup spelar roll. Hamsterburen i trä med djup bädd har 31 cm fri höjd i bottenplanet, nog för en bädd där djuret kan gräva riktiga gångar, och gnagarburen på hjul har en 26 cm djup underdel i härdat glas. I dvärghamsterburen ger bottenvåningen plats för ett ordentligt lager strö.",
      "Gnagarburen i akryl och aluminium ger 0,50 m² bottenyta i ett enda plan. Flera burar kommer med hus, löphjul, matskål och vattenflaska, och i dvärghamsterburen sitter löphjulet och vattenflaskan redan på plats.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilka burar har djup bädd för grävning?",
        a: "Hamsterburen i trä med djup bädd har 31 cm fri höjd i bottenplanet, och gnagarburen på hjul har en 26 cm djup underdel i härdat glas. Gnagarburen i akryl har ett djupt bottenkar i ett enda plan på 0,50 m².",
      },
      {
        q: "Finns det burar för råtta, degu och chinchilla?",
        a: "Ja. Gnagarburen på 128 cm har fyra plan, ramper och en hängmatta, är byggd för chinchillor, råttor och degus och står på fyra hjul. Maskavståndet är 2,5 cm.",
      },
      {
        q: "Vad följer med buren?",
        a: "Det varierar. Flera levereras med hus, löphjul, matskål och vattenflaska, och vad som ingår står i beskrivningen. Löphjulet på 13 cm som följer med några av burarna är för litet: en dvärghamster behöver minst 20 cm och en guldhamster minst 28 cm.",
      },
    ],
  },

  "hantlar-hantelset": {
    intro: [
      "Här hittar du hantlar för hemmagymmet: hantelset med ställ, justerbara hantlar, gummerade hexhantlar och enskilda hantlar på 15 och 20 kg. Här finns också en kettlebell på 10 kg, en skivstång med viktskivor och ett hantelställ i två hyllor som bär 270 kg.",
      "Justerbara hantlar sparar plats. Den justerbara hanteln går från 2 till 11 kg i fem steg, 4-i-1-paret ställs om mellan 1, 1,5, 2 och 2,5 kg, och två hantlar på 20 kg sammanlagt blir en skivstång när du sätter ihop dem med förbindelsestången.",
      "Hexhantlarna har sexkantiga huvuden, så de ligger stilla där du lägger dem i stället för att rulla i väg, och på de gummerade skonar gummit golvet. Hantelsetet på 36 kg har sex gummerade hexhantlar och ett kompakt ställ, och setet med väska har fyra färgkodade par från 0,5 till 2 kg.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Justerbara hantlar eller fasta hexhantlar?",
        a: "Justerbara hantlar tar mindre plats och låter dig öka vikten utan att köpa nya. Fasta hexhantlar går snabbare att byta mellan under ett pass, eftersom varje vikt redan ligger färdig.",
      },
      {
        q: "Kan hantlarna ställas direkt på golvet?",
        a: "De gummerade hexhantlarna skonar underlaget, och hanteln på 20 kg är gummiklädd för att kunna sättas ned på ett trägolv. För förvaringen finns hantelstället, där varje hylla bär 135 kg.",
      },
      {
        q: "Finns det skivstång?",
        a: "Ja, en justerbar skivstång med viktskivor på 20 kg, och ett set där två hantlar blir en skivstång med en förbindelsestång.",
      },
    ],
  },

  "har-rakning": {
    intro: [
      "Hår & Rakning har utrustning för den som klipper, färgar och behandlar, i salongen eller hemma: arbetsstolar och en sadelpall på hjul, en torkhuv på stativ, en frisörväska och en sminkväska med lås, och en IPL-apparat för hårborttagning.",
      "Arbetsstolen med rygg går mellan 50 och 64 cm och bär 120 kg, och ryggstödet skruvas loss om du hellre vill ha en pall. Sadelpallen går mellan 49 och 61 cm och saknar rygg, så att du sitter med bäckenet framåt när du arbetar lutad över kunden. Båda har gaslift, fem hjul och en sits som snurrar 360 grader.",
      "Torkhuven höjs mellan 115 och 165 cm, har timer på 0–60 minuter och värme upp till 70 °C, och den rullas undan på fyra hjul. Den passar för torkning efter tvätt och för färgning, permanent och inpackningar. Frisörväskan har kodlås och plats för 8 saxar och 4 trimmrar, och IPL-apparaten har upp till 999 000 blixtar och används på ansikte, armhålor, armar, ben och bikinilinje.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Ska jag välja sadelpall eller arbetsstol med rygg?",
        a: "Sadelpallen passar när du arbetar framåtlutad, eftersom sadelformen öppnar vinkeln mellan lår och bål. Den har ingen rygg och passar därför inte för långa pass av passivt sittande. Vill du kunna vila mot en rygg är arbetsstolen med ryggstöd bättre.",
      },
      {
        q: "Hur varm blir torkhuven?",
        a: "Värmen ställs steglöst upp till 70 °C, men det är maxläget, så börja lågt. Timern går till 60 minuter och stänger av torken när tiden har gått ut.",
      },
      {
        q: "Fungerar IPL-hårborttagning på alla?",
        a: "Resultatet varierar med hud- och hårfärg, och IPL fungerar bäst på mörkt hår och ljusare hud. Med upprepad användning kan hårväxten bli glesare över tid. Apparaten är uppladdningsbar och gjord för hemmabruk.",
      },
    ],
  },

  "honshus-honsgardar": {
    intro: [
      "Här hittar du hönshus i trä, hönsgårdar att gå in i, ett hönsrede och en automatisk hönslucka. Flera anger hur många höns de är gjorda för, från hönshus för två höns till hönsgården på 10 m² för 10–15 höns. Här finns också ett ankhus för tre ankor, en aktivitetsställning med sittpinnar för höns och en lekplats och ett ställ för små fåglar och papegojor.",
      "De flesta hönshus har både värprede och sittpinnar, och flera har en rastgård i samma stycke. Städningen går fortare med en utdragbar bricka eller bottenlåda, och på ett av husen fälls både taket och värpredet upp.",
      "Hönsgårdarna ger hönsen yta att röra sig på under dagen, från 3,07 m² med ståhöjd upp till 24 m². De stora är byggda av galvaniserat stålrör med tak av duk mot sol och regn. Den automatiska hönsluckan öppnar på morgonen och stänger på kvällen, och hönsredet i trä har sex fack på två plan.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur många höns får plats?",
        a: "Det beror på modellen. Hönshusen är gjorda för två till tio höns, och hönsgårdarna i stål rymmer från 4–6 höns på 4 m² upp till 10–15 höns på 10 m². De flesta beskrivningar anger antalet.",
      },
      {
        q: "Vad är skillnaden mellan hönshus och hönsgård?",
        a: "I hönshuset sover och värper hönsen, med sittpinnar och värprede. Hönsgården är en inhägnad rastgård där de rör sig under dagen, i trä eller galvaniserat stål och ofta med tak. Flera hönshus har en mindre rastgård i samma stycke.",
      },
      {
        q: "Hur fungerar den automatiska hönsluckan?",
        a: "Den öppnar på morgonen och stänger på kvällen av sig själv. Du styr den med timer eller den inbyggda ljussensorn och kan öppna den manuellt med fjärrkontrollen.",
      },
    ],
  },

  hornskrivbord: {
    intro: [
      "Här hittar du hörnskrivbord som tar vara på ett hörn i rummet. De flesta är L-formade med en stor och en mindre skiva, så att du har datorn på den ena och papper eller en andra skärm på den andra.",
      "Tre har eluttag och USB i bordet, så att datorn och telefonen laddas vid skrivbordet. Ett av dem har ett hylltorn med fem plan, ett har tre lådor, och gamingbordet har ett skärmställ för två skärmar upp till 42 tum. Flera har ett skärmställ som höjer skärmen.",
      "Två kan byggas om till raka skrivbord. Det ena blir 240 cm långt, och det andra blir 150 cm och vrids på stället mellan hörnläge och rakt läge. Hörnskrivbordet på 150 × 150 cm har två lika stora arbetsytor på 90 × 55 cm.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stort hörn behöver ett hörnskrivbord?",
        a: "Mät längs båda väggarna. Gamingbordet tar 128 × 128 cm, bordet med tre lådor 170 × 100 cm och bordet med lika långa sidor 150 × 150 cm. Det vridbara skrivbordet tar 105 × 85 cm i hörnläge.",
      },
      {
        q: "Hur mycket tål skrivbordet?",
        a: "Det skiljer mellan modellerna. Gamingbordet tål 45 kg totalt, och bordet med hylltorn tål 135 kg totalt och 50 kg per bordsskiva.",
      },
      {
        q: "Har hörnskrivborden förvaring?",
        a: "De flesta har det. Ett har ett hylltorn med fem plan, ett har tre lådor och fyra hyllor, ett har hyllor och ett datorställ, och det vridbara skrivbordet har också förvaring. Hörnskrivbordet på 150 × 150 cm har bara arbetsytor.",
      },
    ],
  },

  "hudvard-ansikte": {
    intro: [
      "Hudvård & Ansikte samlar det som hör till ansiktsrutinen: ett återfuktande hudvårdsset, två små kylar som håller serum och krämer svala och en hopfällbar LED-lampa som lyser över ansiktet.",
      "Hudvårdssetet har 5 delar: rengöring, toner, serum, ögonkräm och ansiktskräm, med hyaluronsyra, niacinamid och algextrakt. Det blir en rutin i fem steg för morgon och kväll, och ögonkrämen är gjord för den känsliga huden runt ögonen.",
      "Kosmetikkylen rymmer 6 liter på två plan och kyler till 2–17 °C, och hela dörren är en spegel med LED-ljus i tre steg. Minikylen på 4 liter kyler till 2–16 °C eller värmer till 50–65 °C, till exempel handdukar och ansiktsmasker. Båda har termoelement i stället för kompressor och låter 26 dB. LED-lampan har 7 ljusfärger och en timer på 5–60 minuter, och ett pass tar 15–20 minuter.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur kall blir kosmetikkylen?",
        a: "Kosmetikkylen kyler till 2–17 °C och minikylen till 2–16 °C. Båda kyler mot rumstemperaturen och är gjorda för rum mellan 10 och 30 °C, så i ett varmt rum blir det inte lika kallt.",
      },
      {
        q: "Hur använder man LED-lampan?",
        a: "Du lägger dig ner och låter ljusbågen vila över ansiktet, utan någon mask mot huden. Välj en av de 7 ljusfärgerna på panelen och ställ timern, och räkna med ett pass på 15–20 minuter. Efteråt viks lampan ihop.",
      },
      {
        q: "Vad ingår i hudvårdssetet?",
        a: "Rengöring på 100 g, toner på 100 ml, serum på 30 ml, ögonkräm på 20 g och ansiktskräm på 55 g. Hela ingrediensförteckningen står på förpackningen, och setet passar också som present.",
      },
    ],
  },

  "hundbaddar-hundsoffor": {
    intro: [
      "En egen bädd ger hunden en fast plats att vila på. Här samlar vi våra hundbäddar och hundsoffor: soffor med ben i furu eller björk och dynor med tvättbart överdrag, upphöjda hundsängar med nät för ute och inne, bäddar med tak och hopfällbara bäddar med bärväska. För katten och de minsta hundarna finns en korg med kattöron, en kattsäng på ben och små husdjurssoffor.",
      "En upphöjd bädd lyfter hunden från golvet. På hundsofforna lyfter benen bädden så att luften kommer åt underifrån, och på nätbäddarna cirkulerar luften under hunden så att den håller sig sval. Flera av nätbäddarna har tak som ger skugga, och på en av dem är taket vattenavvisande och skyddar också mot regn. En bädd med tak är i konstrotting och gjord för trädgården.",
      "Välj storlek efter hunden och jämför maxvikten, den kroppslängd som anges och liggytans mått för den bädd du tittar på. Bäddarna finns från små sängar på Ø40,5 cm för katter och de minsta hundarna till XL-bäddar på 122 × 92 cm. De minsta sofforna är gjorda för katter och små hundar upp till 4,5 kg, flera soffor och bäddar tar hundar upp till 25 eller 30 kg, och de största nätbäddarna och bädden i konstrotting bär 50 kg. Bädden med tak på 122 × 92 cm är gjord för hundar upp till 50 kg med en kroppslängd under 80 cm.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Varför välja en upphöjd hundbädd?",
        a: "En upphöjd bädd lyfter hunden från golvet så att luften kommer åt underifrån. På bäddar med nät cirkulerar luften under hunden så att den håller sig sval, och de hopfällbara modellerna med bärväska är lätta att ta med.",
      },
      {
        q: "Går överdraget att tvätta?",
        a: "På de flesta sofforna och bäddarna med dyna går överdraget eller dynan att ta av och tvätta. Tvättråden står i beskrivningen.",
      },
      {
        q: "Vilken storlek behöver min hund?",
        a: "Hunden ska kunna ligga utsträckt, så mät den från nos till svansrot och jämför med liggytans mått. Jämför också maxvikten och den kroppslängd som anges för bädden. De minsta sofforna är gjorda för katter och små hundar upp till 4,5 kg, och bädden med tak på 122 × 92 cm tar hundar upp till 50 kg med en kroppslängd under 80 cm.",
      },
    ],
  },

  hundburar: {
    intro: [
      "En hundbur ger hunden en egen plats hemma, i bilen och på resan. Här samlar vi våra hundburar: möbelburar i valnöt, ek och vitt som också fungerar som sidobord, en bur i metall med hjul och topplucka och mjuka burar i väv som viks ihop när de inte används.",
      "Mät hunden på längden, inte bara vikten: de flesta burarna anger både maxvikt och kroppslängd, oftast upp till 30 kg och 60 cm. Hunden ska kunna stå, vända sig och ligga utsträckt. En skjutdörr tar ingen plats framför buren, och möbelburarnas skiva ovanpå bär mellan 20 och 60 kg – plats för lampan och böckerna.",
      "Möbelburarna väger mellan 25,5 och 34,5 kg och monteras där de ska stå, medan den mjuka buren i väv viks ihop och följer med i bagageutrymmet. För två hundar finns en bur på 120 cm med mellanvägg och två skjutdörrar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor hundbur behöver min hund?",
        a: "Hunden ska kunna stå upp, vända sig och ligga utsträckt. Mät kroppslängden och jämför med burens innermått – de flesta burarna anger både maxvikt och kroppslängd, till exempel 30 kg och 60 cm.",
      },
      {
        q: "Vad är en möbelbur?",
        a: "En hundbur byggd som en möbel, med en hel skiva ovanpå som fungerar som sidobord. Den smälter in i rummet, och skivan bär mellan 20 och 60 kg.",
      },
      {
        q: "Vilken bur passar på resan?",
        a: "Den mjuka buren i väv finns 60, 76 och 90 cm lång och viks ihop till 42 × 20 × 20 cm i den minsta storleken, så den är lätt att ta med i bilen. Den hopfällbara buren i stål för små hundar viks ihop till 6,5 cm, och metallburen med hjul och bricka går också att fälla ihop.",
      },
    ],
  },

  hundkojor: {
    intro: [
      "En hundkoja ger hunden ett eget skydd mot regn, blåst och markfukt när den är ute på tomten. Här samlar vi våra hundkojor och hundhus i gran och plast för utomhusbruk, plus en koja i MDF för inomhus, i storlekar för hundar från 8 upp till 30 kilo.",
      "Välj storlek efter hunden: den ska kunna gå in, vända sig och ligga utsträckt, och de flesta kojorna anger hur stor hund de är byggda för. Ett upphöjt golv med luftspalt håller fukt och frost från marken borta, ett asfaltstak håller regnet ute och ett tak som fälls upp gör det lätt att göra rent. Några modeller har veranda framför dörren, och en har takterrass med trappa. Plastkojorna tar inte upp fukt och kan spolas rena.",
      "Utomhuskojorna är väderskydd, inte isolerade vinterbostäder. En hund som ska vara ute vintertid behöver en isolerad hydda.",
      "Du betalar tryggt med Klarna, med fri frakt över 499 kr och 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Klarar hundkojan svensk vinter?",
        a: "Inte som enda skydd. Kojorna skyddar mot regn, blåst och markfukt, men väggarna är oisolerade. En hund som ska vistas ute vintertid behöver en isolerad hydda.",
      },
      {
        q: "Hur stor hundkoja behöver min hund?",
        a: "Hunden ska kunna gå in, vända sig och ligga utsträckt. De flesta kojorna anger en maxvikt, från 8 kilo för de minsta till 30 kilo, och invändiga mått, så jämför med hundens längd och mankhöjd.",
      },
      {
        q: "Trä eller plast – vad ska jag välja?",
        a: "En koja i gran ger ett klassiskt hundhus, ofta med asfaltstak, veranda eller ett tak som fälls upp. Plast är lätt, tar inte upp fukt och kan spolas ren. Ingen av sorterna är isolerad.",
      },
    ],
  },

  hundvagnar: {
    intro: [
      "Här finns hundvagnar för allt från små hundar på upp till 4 kg till stora hundar på upp till 30 kg, och cykelvagnar för hund som bär upp till cirka 40 kg. Maxvikten står oftast redan i namnet, och flera anger också liggytan och hur lång hunden får vara.",
      "Flera är hopfällbara. En fälls i ett enda drag och lägger sig platt, och en annan blir bärväska: kabinen lossas från chassit och packas ned till 61 × 40 × 10 cm.",
      "Cykelvagnarna för hund dras efter cykeln, och modellerna 2-i-1 blir hundvagn när ni kommit fram: dragstaget hakas av och handtaget fälls upp. Joggingvagnen har ett låsbart framhjul, och på en vagn med tre hjul kan framhjulet svänga fritt eller låsas rakt fram.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor hund får plats i vagnen?",
        a: "Titta på maxvikten och liggytan. Vagnen med fyra hjul och sufflett för hundar upp till 4 kg har en liggyta på 52 × 32 cm, vagnen för mellanstora hundar har 93 × 52 cm liggyta och bär 25 kg, och de största hundvagnarna tar upp till 30 kg.",
      },
      {
        q: "Kan jag cykla med hundvagnen?",
        a: "Med cykelvagnarna för hund, ja. De dras efter cykeln, och på modellerna 2-i-1 hakas dragstaget av så att vagnen blir en hundvagn med handtag. Den hopfällbara cykelvagnen finns i en storlek för hundar upp till cirka 40 kg.",
      },
      {
        q: "Går vagnen att fälla ihop?",
        a: "Flera är hopfällbara, och det står i namnet. En vagn för hundar upp till 30 kg fälls i ett enda drag och lägger sig platt i 87 × 56 × 32 cm.",
      },
    ],
  },

  hushallsapparater: {
    intro: [
      "Här samlar vi apparater som tar hand om tvätten, strykningen, städningen och luften: små torktumlare för badrummet och tvättstugan, klädångare och en ångstation, ultraljudstvättar, en handhållen ångtvätt, sladdlösa dammsugare, en fönsterputsrobot, ozongeneratorer, kanalfläktar och en luftavfuktare. Här finns också socklar och ställ som lyfter tvättmaskinen från golvet.",
      "Torktumlarna tar 2,5, 4 eller 5 kg tvätt och är 48 eller 49 cm breda, så de ryms på en bänk eller ovanpå tvättmaskinen, och tre av dem kan hängas på väggen. De flesta värmer upp till 60 °C och stannar om luckan öppnas. Torkställ och torkvagnar har en egen sida, Torkställningar.",
      "Klädångaren på 1800 W har en tank på 1,4 liter och släter ut vecken medan plagget hänger på galgen, och ångstationen på 2800 W har en tank på 2 liter som räcker till upp till 40 minuters strykning. Ultraljudstvättarna finns från 2 till 15 liter, med värme upp till 80 °C och timer. Fönsterputsroboten håller sig kvar på rutan med 5600 Pa och passar rutor från 45 × 45 cm.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor torktumlare behöver jag?",
        a: "Kapaciteten gäller blöt tvätt: 5 kg blöt tvätt motsvarar 3 kg torr, och tumlaren på 2,5 kg tar ungefär tio t-shirts eller ett set sängkläder. Mät platsen innan du väljer, eftersom modellerna är 48 eller 49 cm breda och mellan 56 och 61 cm höga.",
      },
      {
        q: "Ska jag välja klädångare eller ångstation?",
        a: "Klädångaren släter ut plagget där det hänger och kräver ingen strykbräda, så den passar skjortor, blusar och klänningar. Ångstationen är ett strykjärn med separat vattentank och ger en ångpuff på upp till 100 g/min, som tar djupare veck.",
      },
      {
        q: "Vad kan man rengöra i en ultraljudstvätt?",
        a: "Smycken, glasögon, klockor, tandproteser, verktyg, förgasardelar och kretskort. Välj storlek efter det största föremålet: de minsta tankarna räcker till smycken, medan verktyg och förgasardelar behöver 10 eller 15 liter. Använd det skonsamma effektläget för ömtåliga smycken och glasögon.",
      },
    ],
  },

  juldekoration: {
    intro: [
      "Juldekoration utomhus sätter stämningen redan vid grinden. Här samlar vi uppblåsbara tomtar, snögubbar, pepparkaksgubbar, renar, pingviner och granar, ljusfigurer som renfamiljer och isbjörnar, lyktstolpar med LED, sjungande tomtar och figurer som rör sig till julmusik, och för inomhus julbyar i trä, girlanger och adventskalendrar.",
      "De uppblåsbara figurerna är från 100 till 300 cm höga, bland dem en tomte på 275 cm och en gran på 300 cm, och släden med tre renar är 319 cm lång. De reser sig när du kopplar in fläkten och lyser inifrån med LED, och de flesta är IP44-klassade, alltså skyddade mot stänk. Till de flesta följer markspett och linor med för att förankra figuren i gräsmattan, och vid kraftigt regn, snö eller hård vind tar du in den.",
      "Ljusfigurerna lyser med lysdioder – renfamiljen i tre delar har 283 stycken – och många är IP44-klassade för att stå ute. Flera har timer. För inomhus finns julbyar i trä med LED, ett pepparkakshus med musik, girlanger och adventskalendrar i trä med 24 lådor att fylla.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Tål de uppblåsbara figurerna regn och snö?",
        a: "De flesta är IP44-klassade och skyddade mot stänk, så lätt regn går bra. Vid kraftigt regn, snö eller hård vind ska figuren tas in, och den håller längre om den står inne i dåligt väder.",
      },
      {
        q: "Hur länge får fläkten gå?",
        a: "Figuren håller formen bara medan fläkten går, så den ska vara på så länge figuren står uppe. För en del figurer anger produktbeskrivningen hur länge fläkten får gå i sträck, till exempel högst åtta timmar.",
      },
      {
        q: "Ingår batterier i julbyarna och adventskalendrarna?",
        a: "Nej, batterierna ingår inte. Vilka som behövs står i produktbeskrivningen.",
      },
    ],
  },

  julgranar: {
    intro: [
      "En konstgjord julgran – eller plastgran, som många säger – ställer du upp varje december i många år, utan barr på golvet och utan vattning. Här samlar vi våra julgranar: från en minijulgran på 47 cm till granar på 225 cm för rum med högt i tak, och från smala pelarmodeller som bara är 46–54 cm breda till täta granar med över 2 000 grenspetsar. Här finns också en julgranskrage i trä som döljer granfoten.",
      "Välj efter rummet. Mät takhöjden och lämna plats för toppen, och tänk på bredden: en bred gran på 180 cm kan vara över en meter i diameter, medan en smal modell får plats bredvid soffan. Antalet grenspetsar säger hur tät granen blir – samma höjd finns från några hundra till flera tusen spetsar. Vill du ha en julgran med belysning finns granar där LED-lamporna redan sitter i grenverket, och de snötäckta modellerna ger vinterkänsla direkt.",
      "Du betalar tryggt med Klarna, frakten är fri över 499 kr och du har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur hög julgran ska jag välja?",
        a: "Utgå från takhöjden och dra av 20–30 cm för toppen och stjärnan. I ett rum med 2,4 meter i tak passar en gran på 180–210 cm. Har du ont om golvyta är en smal modell ofta rätt – en pelargran på 180 cm är bara 46 cm bred.",
      },
      {
        q: "Finns det julgranar med belysning?",
        a: "Ja. Flera av våra granar har LED-lampor som redan sitter i grenverket, så du slipper linda en ljusslinga runt granen själv. Det finns till exempel en minijulgran på 60 cm med 35 LED och en 210 cm hög gran med 700 varmvita LED. De flesta lyser varmvitt, och några lyser i flera färger.",
      },
      {
        q: "Hur förvarar jag en konstgjord julgran?",
        a: "Många av våra granar delas i sektioner, och flera har en fot som fälls ihop – då ryms granen i en kartong till nästa jul. Förvara den torrt och fluffa upp grenarna när du ställer upp den igen.",
      },
    ],
  },

  "kalas-fest": {
    intro: [
      "En fest blir till i detaljerna. Här finns det som förvandlar en lokal eller en trädgård: bakgrundsstativ och bågar till fotoväggen, vaser, ljuslyktor och blomsterställ i guld och glas, bordsdukar och stolsöverdrag till långborden, discokulor och en sockervaddsmaskin till kalaset. Partytält har en egen sida.",
      "Räkna borden först. Dukar till runda bord ska hänga ner ungefär lika långt runt om, så mät bordets diameter och lägg till det dubbla av hur långt duken ska falla. Stolsöverdrag i stretch passar de flesta bankettstolar, men mät ryggens höjd och sitsens bredd innan du beställer många.",
      "Sätt upp bakgrunden dagen innan. Ett stativ för bakgrund behöver sandsäckar på fötterna, särskilt ute, och tyget blir slätare om det ångas på plats. Ställ höga vaser så att gästerna ser varandra över eller under blommorna.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor duk behöver jag till ett runt bord?",
        a: "Mät bordets diameter och lägg till det dubbla av hur långt duken ska hänga ner. Är bordet 180 cm och fallet 60 cm blir det alltså 300 cm. Vill du att duken ska nå golvet räknar du med bordets höjd, oftast omkring 75 cm.",
      },
      {
        q: "Passar stolsöverdragen mina stolar?",
        a: "Överdrag i stretch töjer sig och passar de flesta bankettstolar och matstolar utan armstöd. Mät ryggens höjd, sitsens bredd och djup och jämför med måtten i beskrivningen. Till fällstolar finns egna överdrag, för de har en annan form.",
      },
      {
        q: "Hur får jag bakgrundsstativet att stå stadigt?",
        a: "Fäll ut fötterna helt och lägg en sandsäck på varje. Dra tyget jämnt och fäst det med klämmor i båda kanterna. Ute behövs dessutom linor bakåt, eftersom ett uppspänt tyg fångar vinden.",
      },
      {
        q: "Var hittar jag partytält?",
        a: "På sidan Partytält under Trädgård & Utemöbler. Där finns partytält med stålstomme, pop up-tält med väggar och uppblåsbara festtält, och råd om hur stort tält ni behöver.",
      },
      {
        q: "Hur fungerar en sockervaddsmaskin?",
        a: "Skålen i mitten värms upp och snurrar, och sockret slungas ut som tunna trådar som du fångar på en pinne. Låt maskinen bli varm först och häll i lite socker i taget. Torka ur skålen när den har svalnat, för varmt socker bränns.",
      },
    ],
  },

  "kaninburar-marsvinsburar": {
    intro: [
      "Här hittar du kaninburar och kaninhus för trädgården, burar på hjul, marsvinshyddor, smådjursstall med löpgård och hagar för kanin och marsvin. De flesta är gjorda för båda djuren, och vilka djur en bur passar för står i beskrivningen.",
      "Flera utomhusburar har tak av asfaltpapp eller bitumen, stomme i granträ och galler eller nät i galvaniserat stål. Många har två plan: ett stängt sovhus överst och en öppen rastgård under, med en ramp emellan. Smådjursstallen på 230 cm har löpgård åt båda håll och en tredje yta under själva huset.",
      "Hagarna utan botten ställs direkt på gräsmattan, så att djuren går på riktig mark och kan beta. För inomhus finns en modulhage av 47 trådpaneler som blir 175 × 105 cm och en modulär bur av 27 paneler. Den hopfällbara hagen på 110 × 105 cm viks ihop till 13,5 cm när den inte används.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Passar burarna både för kanin och marsvin?",
        a: "De flesta gör det, och flera av smådjursstallen nämner också råtta och degu. Vilka djur en bur är gjord för står i beskrivningen.",
      },
      {
        q: "Vad är skillnaden på en hydda och en hage?",
        a: "En hydda eller ett stall har tak och ett stängt sovhus, ofta med en rastgård bredvid eller under. En hage är en inhägnad där djuren rör sig, och flera har ett hus eller ett tak som fälls upp. Hagarna utan botten ställs på gräset, och modulhagarna för inomhus byggs av paneler.",
      },
      {
        q: "Hur ser jag hur stor buren är?",
        a: "Längd, djup och höjd står i beskrivningen, och flera anger bottenytan i kvadratmeter. Kaninhuset på 122 cm har en rastgård på 1,02 m², och modulhagen på 175 × 105 cm ger 1,84 m² på bottenplanet.",
      },
    ],
  },

  katthus: {
    intro: [
      "Ett katthus ger utekatten ett torrt och skyddat ställe att vila på, på balkongen, altanen eller i trädgården. Här samlar vi våra katthus i trä – från en kattstuga på 77 cm till hus i två och tre plan med balkong och fönster – ett upphöjt katthus i vattenavvisande väv, en kattgård med hus och rastgård och några katthus för inomhusbruk.",
      "Titta på tak, golv och öppning. Ett tak med asfalt eller takpapp leder bort regnet, och ett hus på ben med golvet några centimeter över marken slipper suga upp markfukt. Ett tak eller en lucka som fälls upp gör det lätt att göra rent, och ett hus med två plan ger katten både en skyddad sovplats och en utsiktsplats. Har du två katter finns också ett hus byggt för två, och kattgården på 191 cm är gjord för tre till fyra katter.",
      "I flera av utomhushusen ingår ingen bädd – lägg i halm, en filt eller en värmematta avsedd för djur.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Ingår det en bädd i katthuset?",
        a: "I flera av utomhushusen gör det inte. Lägg i halm, en filt eller en värmematta avsedd för djur. Några modeller, som det upphöjda katthuset på 62 cm, levereras med bädd.",
      },
      {
        q: "Hur gör jag rent katthuset?",
        a: "Flera av husen har ett tak eller en lucka som fälls upp, så du kommer åt hela insidan på en gång. Ett av husen har dessutom en botten som går att ta ur vid storstädningen.",
      },
      {
        q: "Finns det katthus för inomhusbruk?",
        a: "Ja, till exempel ett katthus i tv-design med kudde, en hopfällbar kattkoja med klöspelare i sisal, en katthåla i flätat rep och ett tipitält. Flera av trähusen kan också stå inne.",
      },
    ],
  },

  kattlador: {
    intro: [
      "En kattlåda ska vara lätt att hålla ren och stor nog för katten att vända sig och gräva i. Här samlar vi alla våra kattlådor: öppna lådor med höga kanter, täckta kattlådor med lock eller tak, lådor med toppingång och kattlådsskåp som döljer lådan i en möbel.",
      "Rostfritt stål är värt att titta på. Plast får med tiden repor från klor och skopa, och i reporna fastnar urin som luktar – ett kar i stål har ingen sådan yta och går att skura rent. Rostfria lådor finns här från 52 cm upp till en XXL-låda på 130 liter. En täckt låda eller en låda med toppingång håller mer av sanden kvar, och flera modeller har kolfilter eller luktfilter. En utdragbar låda gör det enklare att tömma.",
      "Kattlådsskåpen har en skiva ovanpå som tål vikt, så möbeln fungerar som sidobord eller hylla, och innermåtten står i beskrivningen så att du ser vilken låda som får plats.",
      "Du betalar tryggt med Klarna, frakten är fri över 499 kr och du har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Varför välja en kattlåda i rostfritt stål?",
        a: "Plast får med tiden repor från klor och skopa, och i reporna fastnar urin som luktar även efter rengöring. Rostfritt stål suger inte åt sig lukt på samma sätt och går att skura utan att ytan skadas.",
      },
      {
        q: "Hur stor kattlåda behöver min katt?",
        a: "Katten ska kunna vända sig och gräva utan att kliva ur. Jämför sandytans mått i beskrivningen med kattens längd – en stor katt eller flera katter behöver en XL- eller XXL-låda.",
      },
      {
        q: "Vad är ett kattlådsskåp?",
        a: "Ett kattlådsskåp är en möbel med plats för kattlådan inuti. Skivan ovanpå tål vikt, på en av modellerna 50 kg, och innermåtten står i beskrivningen, så att du ser vilken låda som får plats.",
      },
    ],
  },


  "kladhangare-hallmobler": {
    intro: [
      "Här hittar du klädhängare, klädställningar och hallmöbler: fristående klädhängare med krokar, klädställ på hjul, en öppen klädställning med tre stänger och hallmöbler som samlar krokar, bänk och skoförvaring i en och samma möbel. Klädställningar har en egen sida. Här finns också öppna garderober, ett paraplyställ med droppskål, skoskåp och skobänkar till hallen.",
      "Klädhängaren i furu har åtta krokar på olika höjder. Klädstället med paraplyställ tar bara 30,5 × 30,5 cm golv och har tolv krokar på tre höjder. Klädställningen på hjul ställs i höjd mellan 95 och 170 cm och i bredd mellan 86 och 160 cm.",
      "Hallmöblerna har bänk, skobänk eller en tygkommod med sju lådor under krokarna. Hallmöbeln 3-i-1 har en bänk som bär 110 kg och levereras med tippskydd. Till den som vill sitta ner och ta på skorna finns också hallbänkar och sittbänkar, en med rullade armstöd och flera med förvaring under sitsen. Bänkarna bär mellan 120 och 330 kg.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket klarar en klädhängare?",
        a: "Det står per krok och totalt i beskrivningen. Klädhängaren i furu tar 5 kg per krok och 30 kg totalt, och den trädformade klädhängaren för väggen tar 5 kg per krok och 40 kg totalt.",
      },
      {
        q: "Får långa rockar plats på klädstället?",
        a: "Klädstället i vit metall har 133 cm fritt hängrum, vilket räcker för långrockar utan att de nuddar golvet. Den öppna klädställningen har hänghöjder på 132 och 85 cm.",
      },
      {
        q: "Vilken hallmöbel passar en smal hall?",
        a: "Klädstället med paraplyställ tar 30,5 × 30,5 cm golv, och hallmöbeln med tygkommod är bara 30 cm djup. Hallmöbeln med stoppad sits är 72,5 cm bred.",
      },
    ],
  },

  klostrad: {
    intro: [
      "Ett klösträd ger katten ett eget ställe att klösa, klättra och sova på. Här samlar vi alla våra klösträd och kattträd, från ett litet klösträd på 46 cm till takhöga modeller som spänns fast mellan golv och tak och når 275 cm. Här finns också klöspelare, klöstunnor med hålor att gömma sig i och väggklösträd som monteras på väggen.",
      "Välj efter katten och bostaden. Katter sitter gärna högt med uppsikt över rummet, så ett högt träd med flera plan används ofta mer än ett lågt. Har du ont om golvyta tar ett takhögt träd eller ett väggklösträd mindre plats. De flesta träden har sisal på stammarna, som tål klor bra, medan andra har jute eller naturfiber som vattenhyacint och sjögräs. Höga träd bör fästas i väggen, och flera levereras med tippskydd.",
      "Titta också på plattformarnas mått, så att katten kan ligga utsträckt, och på hur mycket trädet bär – flera modeller bär upp till 30 kg totalt.",
      "Du handlar tryggt med Klarna, med fri frakt över 499 kr och 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur högt ska ett klösträd vara?",
        a: "Katter sitter gärna högt, så ett träd på 130 cm eller mer används ofta mer än ett lågt. Har du flera katter är fler plan och en grotta att dra sig undan i värt mycket, medan kattungar och äldre katter klarar sig bra med ett lägre träd.",
      },
      {
        q: "Hur sitter ett takhögt klösträd fast?",
        a: "Ett takhögt klösträd har en justerbar del som spänns mot taket, så trädet står stadigt i hela sin höjd. Mät takhöjden innan du beställer – varje takhög modell har ett höjdspann, till exempel 228–260 cm.",
      },
      {
        q: "Vad är skillnaden mellan klösträd, klöspelare och klöstunna?",
        a: "Ett klösträd har flera plan, ofta med grotta, hängmatta och bädd. En klöspelare är en ensam stam att klösa och sträcka sig mot, och den tar liten plats. En klöstunna är en sluten tunna med hålor där katten kan gömma sig, med klösytor av sisal eller naturfiber.",
      },
    ],
  },

  knastolar: {
    intro: [
      "En knästol, som också kallas balansstol, har en sits som lutar framåt och en knädyna där smalbenen vilar. Tyngden delas mellan sittbenen och smalbenen, och vinkeln mellan lår och rygg blir öppnare än på en vanlig stol. Här finns knästolar för skrivbordet i hemmakontoret, för den som pluggar och för meditation.",
      "De flesta gungar på böjda medar och följer med när du flyttar tyngden. Två har ryggstöd: en i böjd björk med två knästöd och en klädd i manchester med en knädyna på 48 × 25 cm. En gungande modell har sits och knädyna som ställs i sex lägen, och en knästol står på fyra hjul, varav två går att låsa.",
      "Knästolarna i björkplywood med två separata knädynor har 10 cm tjocka dynor och en sitthöjd på 51–58 cm. De är 51 cm breda och saknar hjulkryss, så de tar mindre golvyta än en kontorsstol. Klädseln är tyg, konstläder eller manchester, i grått, svart, blått och kräm.",
      "Alla knästolar här bär 120 kg, och flera är gjorda för skrivbord på 75–90 cm. En knästol använder andra muskler än en vanlig stol, så börja med korta pass och res dig var 15:e till 30:e minut i början. Alla levereras omonterade.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan en knästol och en kontorsstol?",
        a: "På en knästol lutar sitsen framåt och smalbenen vilar mot en knädyna, så att tyngden delas mellan sittbenen och smalbenen. Det ger en mer upprätt hållning, och många använder den omväxlande med en vanlig kontorsstol.",
      },
      {
        q: "Vilken knästol ska jag välja?",
        a: "Vill du sitta i rörelse väljer du en knästol som gungar på medar. Behöver du stöd för ryggen finns två med ryggstöd, och vill du kunna rulla undan stolen finns en på hjul. Knästolarna med två separata knädynor har 10 cm tjocka dynor och låter benen stå i sin naturliga bredd.",
      },
      {
        q: "Kan jag sitta på en knästol hela arbetsdagen?",
        a: "Börja med pass på 15–30 minuter och växla med en vanlig stol, eftersom knästolen använder andra muskler än du är van vid. En knästol utan ryggstöd passar bäst som omväxling, inte som enda stol under en hel arbetsdag.",
      },
      {
        q: "Hur mycket bär en knästol?",
        a: "Alla knästolar här bär 120 kg. Sits- och knädynorna är 6–10 cm tjocka, och knästolen på hjul har en ram i gummiträ medan de andra har stomme i björk eller plywood.",
      },
    ],
  },

  "koksmaskiner-apparater": {
    intro: [
      "Köksmaskiner & Apparater samlar maskinerna som står på bänken: espressomaskiner, kapselmaskiner och en kaffekvarn, köksmaskiner för bak, bordsdiskmaskiner, ismaskiner, yoghurtmaskiner, en torkapparat, en elektrisk pizzaugn, en fritös och en keramikhäll med grill. Kylar och frysar har flyttat till Kyl & frys, och vattenkokare, brödrostar och miniugnar finns också samlade på egna sidor.",
      "Espressomaskinerna har 15 till 20 bars pumptryck och ångrör för mjölkskum, och den med 58 mm bärare har ställbar bryggtemperatur på 90–95 °C och en tryckmätare på fronten. Kapselmaskinerna tar flera sorters kapslar och också malet kaffe. Köksmaskinerna har motor på 1300 eller 1400 W, sex hastigheter och puls och skålar i rostfritt stål på 4,5 till 7 liter, med degkrok, visp och stänkskydd.",
      "Bordsdiskmaskinerna tar 4 kuvert och har en tank på 6 liter, och den med snabbprogram på 29 minuter behöver ingen vattenledning, så den fungerar i husbilen eller sommarstugan. Ismaskinerna gör 12 eller 20 kg is per dygn. Pizzaugnen går upp till 430 °C med en keramiksten på 12 tum, och yoghurtmaskinerna har 7 eller 8 glasburkar på 180 ml och timer upp till 48 timmar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver bordsdiskmaskinen kopplas till vatten?",
        a: "Nej, tanken på 6 liter fylls uppifrån med en kanna, men slangar för anslutning till kranen ingår om du vill koppla in den fast. Maskinen mäter 45 × 44 × 45,8 cm, ungefär som en mikrovågsugn, och tar tallrikar upp till 20 cm i diameter.",
      },
      {
        q: "Vilken köksmaskin ska jag välja?",
        a: "Skålens storlek avgör hur stora satser du kan göra: 4,5, 5,5 eller 7 liter. Alla har sex hastigheter och puls och ett huvud som fälls upp. På flera tål skål och verktyg diskmaskin, men stänkskyddet ska diskas för hand.",
      },
      {
        q: "Hur mycket is gör ismaskinen?",
        a: "Den portabla ismaskinen gör upp till 12 kg per dygn, nio isbitar i taget, och den första omgången är klar efter 7 minuter. Den större gör 20 kg per dygn med 24 isbitar på 14–18 minuter. Du fyller vatten i tanken, och båda rengör sig själva.",
      },
    ],
  },

  "koksoar-koksvagnar": {
    intro: [
      "En köksö eller köksvagn ger köket mer arbetsyta och förvaring utan att du behöver bygga om. Här samlar vi köksöar med skåp och utfällbar skiva, köksvagnar med lådor och hyllor, smala vagnar med utdragskorgar och vagnar med kryddhylla eller vinställ. Här finns också ett mikrovågsugnsskåp och ett klaffbord med skåp, båda på hjul.",
      "Nästan alla står på hjul, och på de flesta har två av hjulen broms, så att vagnen står stilla när du arbetar och rullar undan när du städar. Köksöarna är från 113 till 129 cm breda, och de har en skiva som fälls ut eller brickor som dras ut när du behöver mer yta.",
      "Skivorna är av massivt gummiträ, furu eller i trälook och stenlook, och flera vagnar har kryddhylla, handdukshängare och plats för flaskor. Bärigheten står per modell och går upp till 112 kg på den största köksön. Vagnarna levereras omonterade med anvisning.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan en köksö och en köksvagn?",
        a: "Köksön är större, med skåp och en skiva som ger en ny arbetsplats mitt i köket. Köksvagnen är smalare och fungerar som extra förvaring och avlastningsyta som rullas åt sidan.",
      },
      {
        q: "Går hjulen att låsa?",
        a: "Ja, på de flesta köksöar och köksvagnar har två av hjulen broms. Lås dem när du skär eller kavlar på skivan, så att vagnen står still.",
      },
      {
        q: "Hur mycket tål skivan?",
        a: "Det står per modell. Den största köksön bär 112 kg totalt, och de smala vagnarna med utdragskorgar är gjorda för lättare saker som burkar och flaskor.",
      },
    ],
  },

  "koksredskap-tillbehor": {
    intro: [
      "Här samlar vi köksredskap och tillbehör för matlagning, förvaring och servering: ett kastrullset för alla spishällar, chafingdishar som håller buffén varm, lufttäta behållare för torrvaror och en hylla som ställs över mikrovågsugnen.",
      "Kastrullsetet har 17 delar med kastruller, stekpannor, sautépanna och gryta med glaslock. Botten är av 2,5 mm aluminium och magnetisk, så kärlen fungerar på induktion, gas och el, och non-stick-ytan i granitlook är fri från bly, kadmium och PFOA. Chafing dish-setet består av fyra rostfria dishar som rymmer ca 7,5 liter var och håller maten varm med vattenbad och bränslehållare. Utan värme fungerar de för kall servering.",
      "Förvaringsbehållarna för torrvaror rymmer 15 liter var och har lock med dubbel silikonpackning och hjul i botten, så att en full behållare med mjöl eller husdjursfoder går att rulla fram. Mikrovågsugnshyllan dras ut från 39,5 till 64 cm, har 40 cm fritt under sig och tre krokar för köksredskap och grytvantar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Fungerar kastrullsetet på induktionshäll?",
        a: "Ja. Kärlen har magnetisk botten och fungerar på alla spishällar, också gas och el. Botten är 2,5 mm aluminium som värms snabbt och jämnt.",
      },
      {
        q: "Hur många gäster räcker en chafing dish till?",
        a: "Varje dish rymmer ca 7,5 liter och räcker till minst 8 gäster. Med fyra dishar kan du ställa fram flera varma rätter samtidigt, och stället fälls ihop när festen är över.",
      },
      {
        q: "Hur mycket bär mikrovågsugnshyllan?",
        a: "Hyllan bär 15 kg. Under den är det 40 cm fritt, så mät höjden på din mikrovågsugn innan du beställer. Bredden dras ut från 39,5 till 64 cm, och ställbara fötter håller hyllan stadig på en ojämn bänkskiva.",
      },
    ],
  },

  konstvaxter: {
    intro: [
      "Konstväxter ger grönska där riktiga växter har det svårt, som i ett mörkt hörn eller vid en entré där ingen hinner vattna. Här samlar vi konstgjorda växter och träd i kruka, bland annat buxbom, cypresser, olivträd, monstera, bambu och palmer, samt kransar, rosor och häck på rulle som klär in ett staket eller en vägg.",
      "Växterna behöver varken vattnas, beskäras eller gödslas, och de klarar sig där det är mörkt. Det som håller en stor växt stadig är krukans vikt, så kontrollera i beskrivningen om krukan är fylld med cement eller om växten sätts på ett jordspett i marken.",
      "Ska växten stå ute, välj en som är UV-beständig, så att färgen inte bleks i solen, och läs i produktbeskrivningen att den är gjord för utomhusbruk. En växt för inomhusbruk kan blekna och bli spröd av sol, regn och kyla.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan konstväxterna stå ute?",
        a: "Det beror på växten. De som är UV-beständiga tappar inte färgen i solen och är gjorda för att stå ute, medan en växt för inomhusbruk kan blekna. Kontrollera i produktbeskrivningen vilket som gäller innan du ställer växten ute.",
      },
      {
        q: "Hur gör jag rent en konstväxt?",
        a: "Damma av bladen då och då med en mjuk borste eller en lätt fuktad trasa. En växt som tål det kan sköljas försiktigt med ljummet vatten – låt den torka efteråt.",
      },
      {
        q: "Välter växten om det blåser?",
        a: "En kruka med cementfylld botten håller växten stadig, och en växt på jordspett sätts ner i marken. Står växten ute på en blåsig plats kan du ställa krukan skyddat, till exempel intill en vägg.",
      },
    ],
  },

  "kropp-valbefinnande": {
    intro: [
      "Här hittar du hjälpmedel för kropp och vardag: hopfällbara rollatorer med sits, duschpallar och en duschstol, en toalettförhöjning med armstöd, en ljusterapilampa, en ergonomisk sittdyna och en hopfällbar massagebänk.",
      "Båda rollatorerna har fyra hjul och sits, fälls ihop och bär 136 kg. Den ena har fjädring i chassit, handbroms i båda handtagen och hjul på 20 cm. Den andra har korg och bricka, och handtagen ställs mellan 82 och 97 cm.",
      "För badrummet finns duschpallar i aluminium och bambu och en duschstol med ryggstöd och armstöd. Aluminiumpallarna ställs i höjd med fjäderknappar, från 34,8 till 56,5 cm, och bär 135 eller 150 kg, och duschstolen bär 158 kg. Den runda pallen på 32,5 cm i diameter passar i en trång duschkabin, och pallen med U-formad sits har ett stödhandtag med vakuumfäste. Toalettförhöjningen höjer sitsen 9 cm och har vadderade armstöd.",
      "Ljusterapilampan ger upp till 10 000 lux och har tre färgtemperaturer, fem ljusstyrkor och timer. Sittdynan är av memoryskum med ett urtag för svanskotan och mäter 44 × 39 × 13 cm.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken höjd ska en duschpall ha?",
        a: "Rätt höjd är den där fötterna når golvet och knäna ligger ungefär i höjd med höfterna, eftersom det gör det lättast att resa sig. Pallarna i aluminium ställs mellan 34,8 och 56,5 cm. Ska du sätta dig från badkarskanten räcker det översta läget på 56,5 cm för ett badkar med kanthöjd runt 55 cm.",
      },
      {
        q: "Hur högt ska handtagen på en rollator sitta?",
        a: "En vanlig tumregel är att handtagen ska vara i höjd med handleden när du står rak med armarna hängande. På rollatorn med korg och bricka ställs handtagen mellan 82 och 97 cm, och rollatorn med fjädring passar en brukare på 160 till 190 cm.",
      },
      {
        q: "Vad betyder 10 000 lux?",
        a: "Lux mäter hur mycket ljus som når en yta, och värdet sjunker ju längre från lampan du sitter. 10 000 lux är den ljusstyrka som brukar användas vid ljusterapi. Lampan har fem ljusstyrkor, så den kan också användas svagare.",
      },
    ],
  },

  "lek-tillbehor-for-husdjur": {
    intro: [
      "Ett djur som får använda kroppen är ett lugnare djur. Här finns agilityset och agilityhinder till trädgården, hundluckor för dörr och vägg, kattkojor, katthyllor, katthjul och kattunnlar, hundtoaletter till balkongen och filter till akvariet. Hundtrappor & hundramper har en egen sida.",
      "Agility kräver ingen egen bana. Börja med låga hopphinder och en rak tunnel, belöna mycket och höj först när hunden är säker. Hinder med fötter som fylls med vatten eller sand står stadigt på gräset. Låt inte valpar hoppa högt, för deras leder är inte färdigväxta.",
      "Till en hundlucka mäter du hunden: bredden över bröstet och höjden från golvet till ryggen, plus några centimeter. Till ett katthjul är det kattens längd som avgör. Den ska kunna springa utan att svanka, annars blir det aldrig använt.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad ingår i ett agilityset?",
        a: "Hopphinder, tunnel, hoppring och slalomkäppar i olika kombinationer. Ett litet set räcker för att prova. Till en hund som redan kan grunderna är ett set med tunnel och slalom roligare. Kontrollera att det följer med en väska om ni ska ta det med er.",
      },
      {
        q: "Vilken storlek på hundlucka ska jag välja?",
        a: "Mät hunden där den är bredast och högst och lägg till ungefär fem centimeter. Mät sedan dörrens tjocklek, för luckan är gjord för ett visst mått. Sätt den så att underkanten hamnar i höjd med hundens mage, så att den kan kliva igenom utan att huka sig.",
      },
      {
        q: "Hur vänjer jag katten vid ett katthjul?",
        a: "Låt hjulet stå still första dagarna och lägg godis i det. Använd sedan en leksak eller en ljuspunkt som katten följer, några minuter i taget. En del katter springer första kvällen, andra behöver flera veckor. Tvinga aldrig upp den.",
      },
      {
        q: "Var hittar jag hundtrappor och ramper?",
        a: "På sidan Hundtrappor & hundramper under Husdjur. Där finns trappor till soffan och sängen, ramper till bilen och råd om vad som passar en liten, tung eller gammal hund.",
      },
    ],
  },

  "leksaker-spel": {
    intro: [
      "Här samlar vi leksaker för barn i olika åldrar: gåbilar, sparkbilar och trehjulingar för de minsta, springcyklar och balanscyklar, trampgokarts och grävmaskiner att sitta på, klätterställningar, rutschkanor och skumklossar för lek inomhus, staffli och rittavlor, tågbanor i trä, byggsatser, lasertag och fotbollsspel.",
      "Rekommenderad ålder står på varje leksak, och den är viktig både för smådelar och för att barnet ska klara leken. Gåbilarna för 12–36 månader har skjutstång, så att du kan styra medan barnet sitter, och balanscykeln med tre hjul har en sitthöjd på 26,5 cm. Klätterställningarna i trä och skumklossarna är gjorda för lek inomhus, och flera fälls ihop efteråt. Trampgokartsen har pedaler och passar barn från 2 till 8 år.",
      "För större barn finns byggsatser från 478 till 4 706 delar, bland dem motorcyklar, stridsvagnar och skepp i skala, tågbanor i trä med upp till 133 delar och lasertag för fyra spelare. Elbilar, sparkcyklar, gunghästar, leksakskök och sandlådor har egna kategorier.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan gåbil, sparkbil och trampbil?",
        a: "En gåbil har en skjutstång så att en vuxen kan skjuta på, en sparkbil drivs framåt med fötterna och en trampbil har pedaler. Gåbilarna och sparkbilarna passar från 12 till 36 månader, och trampbilarna från 3 år.",
      },
      {
        q: "Vilken springcykel passar mitt barn?",
        a: "Springcyklarna finns för barn från 1 till 5 år. Balanscykeln med tre hjul är gjord för 12–36 månader och har en sitthöjd på 26,5 cm, och springcykeln i trä passar 3–5 år. Välj en där barnet når marken med hela foten när det sitter.",
      },
      {
        q: "Kan klätterställningarna stå inomhus?",
        a: "Ja, flera är gjorda för inomhusbruk, bland dem klätterställningen 7-i-1 och klätterställningen 6-i-1 i trä med nät, ringar och rutschkana. Klätterställningen 3-i-1 i trä fälls ihop efter leken. Lägg en mjuk matta under där barnet klättrar.",
      },
    ],
  },

  leksakskok: {
    intro: [
      "I ett leksakskök lagas låtsasmat, diskas och dukas. Här samlar vi våra leksakskök och barnkök för barn från tre år: kök i trä och MDF med ugn och diskho, kök i plast med ljud och ljus, ett hörnkök och en leksaksdiskmaskin.",
      "Några av köken har rinnande vatten: en batteridriven kran pumpar upp vatten ur diskhon så att det går runt i kretslopp. Andra har en diskho med kran men utan vatten, och det står i beskrivningen vilket som gäller. Kök med ljud, ljus och vatten drivs med AA-batterier, som inte alltid ingår.",
      "Titta också på höjden och tillbehören – köken kommer med allt från några få tillbehör upp till 92 delar. Köken i MDF tål avtorkning men inte blötläggning, så torka upp vattenspill direkt.",
      "Du betalar tryggt med Klarna, frakten är fri över 499 kr och du har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Har leksaksköken riktigt vatten?",
        a: "Några har det. I dem pumpar en batteridriven kran upp vatten ur diskhon så att det rinner i kretslopp. Andra har en diskho med kran men utan vatten – det står i beskrivningen.",
      },
      {
        q: "Från vilken ålder passar ett leksakskök?",
        a: "De flesta köken är gjorda för barn från tre år, och flera upp till sex eller åtta år. Följ åldersrekommendationen i beskrivningen.",
      },
      {
        q: "Behöver köket batterier?",
        a: "Kök med ljud, ljus eller rinnande vatten drivs med AA-batterier, som inte alltid ingår. Kök utan elektronik behöver inga batterier.",
      },
    ],
  },

  "massage-aterhamtning": {
    intro: [
      "Här hittar du massage för hemmet: uppresningsfåtöljer och reclinerfåtöljer med massage, massagefåtöljer med fotpall, massagestolar med utdragbart fotstöd, en gungstol och en schäslong med massage, hopfällbara massagebänkar och massage för ben och fötter med luftkompression.",
      "En uppresningsfåtölj lyfter och tippar sitsen framåt, så att det blir lättare att resa sig. De flesta här lyfts elektriskt 45 grader, en lyfter 60 grader och en har hydraulisk lyft. Alla har värme och massage i åtta punkter, och ryggen fälls till mellan 135 och 155 grader. Två har uttag för USB-A och USB-C, och den cremevita behöver bara 35 cm fritt mot väggen. Alla uppresningsfåtöljer finns också samlade på sidan Uppresningsfåtöljer.",
      "De flesta massagefåtöljer har åtta eller tio vibrationspunkter fördelade över rygg, ländrygg, lår och ben, ryggen fälls till 135 eller 145 grader, och de bär 120 till 160 kg. Flera har en fristående fotpall. Reclinerfåtöljerna fälls till 135 eller 150 grader och har massage i åtta punkter och ländvärme.",
      "Massagestolarna har sex vibrationspunkter, fyra knådpunkter eller tvåpunktsmassage i ländryggen, de flesta har utdragbart fotstöd, och sitthöjden går från 41 till 68 cm. Massagebänkarna har ansiktsöppning, ställs i höjd mellan 59 och 92 cm och bär 130 till 250 kg. Fot- och vadmassagen och benmassagern har luftkompression och värme i tre program och tre styrkor.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är en uppresningsfåtölj?",
        a: "En fåtölj med uppresningshjälp: sitsen lyfts och tippas framåt, så att du kommer upp utan att ta spjärn. De flesta här lyfts av en motor, medan en har en hydraulisk lyft som arbetar tyst utan elmotor. Alla fälls också bakåt till liggläge.",
      },
      {
        q: "Hur mycket plats behöver en uppresningsfåtölj?",
        a: "Räkna med utrymme både bakåt och framåt. Den ljusgrå med 155 graders liggläge är 165 cm lång utfälld, och den hydrauliska reser sig till 142 cm i lyft läge. Den cremevita behöver bara 35 cm fritt mot väggen och reclinerfåtöljen med 28 cm ryggdyna 45 cm.",
      },
      {
        q: "Hur hög ska en massagebänk vara?",
        a: "Bänken ska stå så att den som masserar arbetar med raka armar utan att böja ryggen, ungefär i höjd med handlederna när armarna hänger. Bänkarna här ställs mellan 59 och 92 cm. Behöver den som ligger mer plats för armarna finns bänkar med 70 cm bred liggyta.",
      },
    ],
  },

  massagebankar: {
    intro: [
      "Här hittar du hopfällbara massagebänkar, som också kallas massagebord, massagesäng eller behandlingsbänk. De fälls ihop till ett platt paket och passar både för behandling hemma och för hembesök hos kunden.",
      "Stommen är av trä, aluminium eller stål. Träbänken med bärväska bär 250 kg, och väskan följer med i kartongen. På bänkarna med tre zoner fälls rygg, mitt och ben var för sig, och två av dem kan ställas i halvsittande läge.",
      "Liggytan är 60 cm bred, och två bänkar har en liggyta på 70 cm som ger mer plats för armarna. Med ansiktsstödet på är de flesta 210 till 215 cm långa, och höjden går att ställa på alla. Den 70 cm breda med armstöd och handbrädor har en 9 cm tjock dyna.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken höjd ska en massagebänk ha?",
        a: "En tumregel är att bänken ska nå ungefär till knogarna när du står bredvid den med armarna rakt ner. Höjden går att ställa på alla bänkarna här. Är du lång, titta efter en bänk som går högt: träbänken med bärväska går upp till 92 cm.",
      },
      {
        q: "Trä eller aluminium?",
        a: "Titta hellre på maxlast, bredd och höjd än på material. Aluminiumramen är lätt att bära och stabil att arbeta på, och tvåzonsbänken med träställ väger 13 kg.",
      },
      {
        q: "Hur mycket bär en massagebänk?",
        a: "Det skiljer mellan modellerna. Där maxlasten står ligger den mellan 130 och 250 kg: den 70 cm breda bänken med armstöd och handbrädor bär 130 kg, flera bänkar bär 225 kg och träbänken med bärväska 250 kg.",
      },
    ],
  },

  massagestolar: {
    intro: [
      "En massagefåtölj är en fåtölj att vila i, med vibration och värme i ryggen och ett fotstöd som fälls upp. Här samlar vi massagefåtöljer för vardagsrummet och massagestolar, där flera är kontorsstolar med massage i ryggen för dig som sitter länge vid skrivbordet.",
      "De flesta har både värme och vibration, och några har knådande massage i stället för vibration. Massagen och värmen styrs med en fjärr- eller handkontroll, och flera har timer som stänger av av sig själv. Många går att vrida runt, några har gungfunktion och flera har mugghållare och sidofickor för kontrollen.",
      "Några fåtöljer har uppresningshjälp: en elmotor lyfter sitsen och hjälper dig upp när du ska resa dig. Fåtöljerna bär upp till 160 kg, och klädseln är konstläder, mikrofiber, sammet, chenille eller tyg i linnelook. Kör massagen i korta pass i stället för i timmar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan en massagestol och en massagefåtölj?",
        a: "Massagefåtöljen är en vilfåtölj med fotstöd och ryggläge. Flera av massagestolarna är kontorsstolar, med vibration eller knådning i ryggen, som du sitter i vid skrivbordet.",
      },
      {
        q: "Finns det massagefåtöljer som hjälper en upp?",
        a: "Ja, några har uppresningshjälp. Samma handkontroll styr uppresningen, liggläget och massagen.",
      },
      {
        q: "Hur mycket bär en massagefåtölj?",
        a: "Det står per modell. De flesta bär 120 kg, flera 135 eller 150 kg, och en modell, som finns i fyra färger, är byggd för 160 kg.",
      },
    ],
  },

  "mat-vattenskalar": {
    intro: [
      "Mat- och vattenskålar samlar matplatsen för hund och katt: matskåp och matställ med skålar i rostfritt stål, foderautomater som serverar på fasta tider och vattenfontäner för katt. Till resan finns en hundväska med två foderbehållare och en hopfällbar skål.",
      "Matskåpen är 60 × 30 cm och mellan 34 och 46 cm höga, med två rostfria skålar på 2 liter infällda i skivan och förvaring under för foder, koppel och godis, från 21 till 50 liter. Välj höjd efter hunden: skåpen är gjorda för en mankhöjd från 50–60 cm upp till 60–75 cm, och det står i varje beskrivning. För mindre hundar och valpar finns ställ där höjden ställs steglöst mellan 11 och 33 cm, eller i fyra lägen mellan 13 och 31,5 cm.",
      "Foderautomaterna rymmer 4 eller 6 liter torrfoder och styrs från en display eller från mobilen över wifi, och de har batterier som reserv vid strömavbrott. Vattenfontänerna i rostfritt stål rymmer 2,5 och 3,2 liter och håller vattnet i rörelse, vilket får de flesta katter att dricka oftare. Den mindre räcker en katt i upp till fem dagar och den större i ungefär en vecka.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken höjd ska matskålen ha?",
        a: "Utgå från hundens mankhöjd. Varje matskåp och matställ anger vilken mankhöjd det är gjort för, till exempel 50–60 cm för skåpet som är 36 cm högt. Ett ställ som ställs steglöst mellan 11 och 33 cm kan följa med en valp som växer.",
      },
      {
        q: "Går skålarna att diska i maskin?",
        a: "Skålarna är i rostfritt stål och lyfts ur uppifrån, och i flera matskåp och ställ tål de maskindisk. På foderautomaterna tas lock, behållare och skålar loss och rengörs var för sig.",
      },
      {
        q: "Hur länge räcker en foderautomat?",
        a: "Behållaren på 4 liter rymmer omkring 16 koppar torrfoder, och för en katt räcker det över en långhelg. Automaten på 6 liter delar varje portion i två skålar och ställs på 1–10 mål per dag. Alla har batterier som reserv, så att schemat gäller även vid ett strömavbrott.",
      },
    ],
  },

  matgrupper: {
    intro: [
      "Här hittar du matgrupper, alltså matbord som säljs tillsammans med stolar. De flesta är tredelade med ett bord och två stolar, och flera är femdelade med ett bord och fyra stolar. En grupp har bord, bänk och två stolar, och ett barbordset har ett högt bord med tre sidohyllor och två barstolar.",
      "De små grupperna passar i köket eller i en liten lägenhet: kvadratiska bord från 60 × 60 till 75 × 75 cm, rektangulära bord på 80 × 60 och 90 × 47 cm och ovala bord på 80 cm med en hylla under skivan. Klaffbordet fälls ut från 70 till 110 cm, och i flera grupper har stolarna stoppad sits, klädd i konstläder eller i tyg med linnelook.",
      "Grupperna för fyra har bord på 100 till 120 cm i MDF och metall, i glas med stolar i konstläder och i massiv furu. Gruppen med bänk är också av furu, med ett bord på 108 × 65 cm.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket plats behöver en matgrupp?",
        a: "Räkna med bordets mått plus utrymme att dra ut stolarna. För glasbordet för fyra anges en golvyta på 180 × 170 cm, för gruppen med bänk 1,8 × 2 m och för furugruppen för två 1,3 × 2 m.",
      },
      {
        q: "Hur höga är bordet och stolarna?",
        a: "Matborden är 74,5 till 76,5 cm höga och sitthöjden är 43,5 till 48 cm där den anges. Det är vanlig höjd för ett matbord. Barbordsetet är högre: bordet är 90,5 cm högt och barstolarna har 59 cm sitthöjd.",
      },
      {
        q: "Hur mycket bär stolarna?",
        a: "Mellan 100 och 130 kg per stol där maxlasten anges, och de flesta bär 120 kg. Bänken bär 200 kg, och borden tål mellan 20 och 80 kg.",
      },
    ],
  },

  "miniugnar-airfryers": {
    intro: [
      "Här hittar du miniugnar och bänkugnar för köksbänken, och miniugnar med frityrkorg som fungerar som airfryer. De rymmer från 9 till 46 liter och tar mindre plats än en vanlig ugn, så de passar i ett litet kök eller som en extra ugn.",
      "Sju av ugnarna har frityrkorg och varmluft. Maten ligger i korgen och den varma luften cirkulerar runt den, så att den blir krispig med betydligt mindre olja än i en vanlig fritös. Ugnarna med frityrkorg rymmer från 10 till 36 liter.",
      "De vanliga miniugnarna har timer och flera har tre värmelägen: övervärme, undervärme eller båda. Två bänkugnar har två kokplattor ovanpå, så att du kan koka och baka samtidigt, och fyra ugnar har grillspett.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Är en varmluftsfritös samma sak som en airfryer?",
        a: "Ja, varmluftsfritös är det svenska ordet för airfryer. Här är funktionen inbyggd i en miniugn: maten ligger i en frityrkorg och varm luft blåser runt den. Samma ugn bakar också, och flera av dem kan grilla.",
      },
      {
        q: "Hur stor miniugn behöver jag?",
        a: "Titta på innermåttet och på bakplåten. Ugnen på 9 liter tar en bakplåt på 25 × 20 cm, medan ugnarna på 36 liter har en bakplåt på 37,8 × 28 cm. Innermåtten står i varje beskrivning.",
      },
      {
        q: "Hur varm blir en miniugn?",
        a: "Upp till 230 °C på de ugnar där temperaturen anges, och flera börjar redan på 80 eller 90 °C. Timern går upp till 60 minuter på de flesta.",
      },
    ],
  },


  motionscyklar: {
    intro: [
      "Här hittar du motionscyklar för träning hemma: liggande modeller där du sitter tillbakalutad, hopfällbara modeller med ryggstöd och motionscyklar med Bluetooth för träningsappar. Det finns också en spinningcykel, pedaltränare som ställs på golvet framför en stol eller soffa och en mini-crosstrainer som du använder sittande.",
      "Motionscyklarna har magnetiskt motstånd och en LCD-display, och de flesta ställs i 8 steg. Flera har Bluetooth och kan kopplas till träningsappar, bland dem en modell med remdrift som går under 40 dB. Maxvikten skiljer sig mellan modellerna och är 110, 120 eller 135 kg. Spinningcykeln har filtbroms och steglöst motstånd, bär 100 kg och har en sadel som ställs mellan 78 och 93 cm över golvet.",
      "Pedaltränarna används sittande och tränar både armar och ben, med steglöst motstånd och en display som visar bland annat tid och kalorier. En av dem har handvevar upptill som ställs i 6 höjdlägen, och pedaltränaren i silver eller svart ställs på golvet för benen eller på ett bord för armarna. Mini-crosstrainern drivs med el och har tre program, ett manuellt läge och fjärrkontroll, och den bär 50 kg vid sittande användning.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur tung får jag vara?",
        a: "Det beror på modellen, så kontrollera maxvikten för den du väljer. De liggande och de hopfällbara cyklarna bär 110, 120 eller 135 kg, motionscyklarna med Bluetooth 120 kg och spinningcykeln 100 kg. Pedaltränarna bär 60, 114 eller 120 kg, och mini-crosstrainern 50 kg vid sittande användning.",
      },
      {
        q: "Finns det motionscykel med ryggstöd?",
        a: "Ja. På de liggande motionscyklarna sitter du tillbakalutad med stöd för ryggen. Flera av de hopfällbara cyklarna har också ryggstöd, och på en av dem fälls ryggstödet undan när du vill sitta upprätt.",
      },
      {
        q: "Vad är en pedaltränare?",
        a: "En liten trampmaskin som du använder sittande, framför en stol eller soffa. Den tränar både ben och armar, och motståndet ställs steglöst.",
      },
    ],
  },

  "motorcyklar-for-barn": {
    intro: [
      "En motorcykel för barn är ofta det första egna fordonet med gas och styre. Här samlar vi elmotorcyklar för barn från 18 månader upp till 12 år, bland dem licensierade modeller av BMW och Honda. För de allra minsta finns också ett sparkfordon och två trehjulingar i motorcykelform, som drivs med fötterna eller med pedaler.",
      "Välj efter ålder. För barn på 18–36 månader finns elmotorcyklar på 6 V med en toppfart på 2,4–3 km/h, antingen med två avtagbara stödhjul eller med tre hjul som står stadigt utan stödhjul. För 3–8 år finns modeller på 12 V med stödhjul, flera med fjädring, som går i upp till 5 till 8 km/h.",
      "Elmotorcykeln på 24 V är gjord för 8–12 år och kräver att barnet redan kan cykla: den har två farter, 8 och 16 km/h, luftfyllda bakdäck och en maxlast på 65 kg. En laddning räcker i 30 minuter till en timme beroende på modell, och laddningen tar oftast 8–12 timmar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Från vilken ålder passar en elmotorcykel?",
        a: "De minsta modellerna på 6 V är gjorda för barn från 18 månader och går i 2,4–3 km/h. Från tre år passar modellerna på 12 V, och för barn på 8–12 år finns en elmotorcykel på 24 V. Rekommenderad ålder står i varje produktbeskrivning, och på de flesta också maxvikten.",
      },
      {
        q: "Går stödhjulen att ta bort?",
        a: "Ja, på de flesta modellerna med stödhjul skruvas de av när barnet håller balansen själv. Elmotorcyklarna med tre hjul har inga stödhjul, eftersom de står stadigt ändå.",
      },
      {
        q: "Hur länge räcker batteriet?",
        a: "Mellan 30 minuter och en timme per laddning, beroende på modell, underlag och barnets vikt. Laddningen tar oftast 8–12 timmar, så det enklaste är att ladda över natten.",
      },
    ],
  },

  nattduksbord: {
    intro: [
      "Nattduksbordet håller lampan, mobilen och boken inom räckhåll från sängen. Här hittar du nattduksbord och sängbord med lådor, öppna fack och hyllor, svävande modeller som skruvas fast i väggen och smala bord för trånga sovrum.",
      "Flera säljs två och två, så att båda sidorna av sängen matchar. Två sängbord har inbyggda eluttag och USB-uttag, och ett nattduksbord har RGB-belysning dold i en springa.",
      "De svävande borden sitter på väggen utan ben, så golvet under dem blir fritt. Maxlasten står i beskrivningen, till exempel 20 kg per bord.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Är nattduksbord och sängbord samma sak?",
        a: "Ja, det är två namn på samma möbel: det lilla bordet bredvid sängen. Vi använder båda namnen.",
      },
      {
        q: "Hur högt ska ett nattduksbord vara?",
        a: "Ungefär i höjd med madrassens överkant, så att du når lampan och mobilen när du ligger. Mät sängen innan du väljer, höjden står i beskrivningen.",
      },
      {
        q: "Hur sätts ett svävande nattduksbord upp?",
        a: "Det skruvas fast direkt i väggen, med skruv och plugg som passar väggens material. Kontrollera maxlasten i beskrivningen innan du ställer tunga saker på det.",
      },
    ],
  },

  odlingslador: {
    intro: [
      "En odlingslåda gör det enkelt att odla grönsaker, kryddor och blommor även utan trädgårdsland, på gräsmattan, uteplatsen eller balkongen. Här samlar vi odlingslådor och planteringslådor i galvaniserad metall, trä, träkomposit, plast och konstrotting, från lådor som står direkt på marken till upphöjda odlingsbord.",
      "Flera lådor i metall och plast har öppen botten och ställs direkt på marken, så att rötterna når jorden under. Metallådan på 241 × 90,5 cm kan också byggas som en kortare låda på 126 cm av samma delar, och du väljer formen när du monterar. Flera av lådorna i trä har en fiberduk på insidan.",
      "Vill du slippa böja dig finns upphöjda lådor och odlingsbord, några på hjul eller med skåp eller hylla under. Andra har spaljé för klätterväxter, en foliekåpa som rullas upp eller ett nät som håller fåglarna borta.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver odlingslådan en botten?",
        a: "Nej, inte om den står på marken. Flera av lådorna har öppen botten, så att rötterna når jorden under. På altanen eller balkongen passar en låda med botten och dräneringshål bättre, till exempel de upphöjda lådorna med vattenmagasin eller lådan på hjul.",
      },
      {
        q: "Vilket material ska jag välja?",
        a: "Galvaniserad metall och träkomposit ruttnar inte och står ute år efter år. Trä ger ett varmare intryck men behöver skötas, och plast är lätt. Flera av lådorna i plast monteras utan verktyg.",
      },
      {
        q: "Hur mycket jord går det åt?",
        a: "Räkna längd gånger bredd gånger djup på odlingsytan. Odlingsbordet med drivbänk rymmer cirka 75 liter jord och lådan med skåp 131 liter, och för de andra står odlingsytans mått i beskrivningen.",
      },
    ],
  },

  oronlappsfatoljer: {
    intro: [
      "Här hittar du öronlappsfåtöljer, fåtöljer med hög rygg och sidostycken i huvudhöjd som ger stöd när du lutar dig åt sidan. Här finns också en gungstol och en uppresningsfåtölj med samma rygg.",
      "Tre av fåtöljerna har samma form: 102 cm höga, 74 cm breda, med knappad rygg och en maxlast på 160 kg. Tillsammans finns de i grått, grå sammet, cremevit flanell, blått, mörkgrönt, mörkgrått och brunt. På den mörkgrå och den bruna går klädseln att ta av och tvätta, och på den blå går sitsdynans överdrag att tvätta.",
      "Tre fåtöljer har ländkudde: den med fotpall i grått eller gult, den beige i linnelook, som är 110 cm hög och står på ben i gummiträ, och den i manchester med 18 cm tjock sits. Gungstolen i fleece har fotpall, nackkudde och ryggkudde, och uppresningsfåtöljen har två motorer och fälls till 155 grader.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är en öronlappsfåtölj?",
        a: "En fåtölj med hög rygg och sidostycken i överkant, öronlapparna, som ger stöd åt huvudet när du lutar dig åt sidan. Öronlappsfåtöljerna här är 78 till 110 cm höga.",
      },
      {
        q: "Hur mycket bär en öronlappsfåtölj?",
        a: "De med knappad rygg bär 160 kg. De andra fåtöljerna, gungstolen och uppresningsfåtöljen bär 120 kg.",
      },
      {
        q: "Går klädseln att tvätta?",
        a: "På den mörkgrå och den bruna öronlappsfåtöljen går klädseln att ta av och tvätta i maskin, och på den blå går sitsdynans överdrag att tvätta. Hur de andra sköts står under Användning och skötsel i varje beskrivning.",
      },
    ],
  },

  pallar: {
    intro: [
      "Här hittar du pallar till hela hemmet: stegpallar, pianopallar och pianobänkar, rullpallar och sadelpallar på hjul, salongspallar, sminkpallar, stoppade pallar och stapelbara sittpallar i fyrpack. Det finns också verkstadspallar med verktygsfack eller verktygsbricka och en trädgårdspall på hjul.",
      "Pianopallarna ställs i höjd mellan 45 och 58 cm, och pianopallen med notförvaring har ett fack under sitsen. Pianobänken för två har två sitsar som ställs i höjd var för sig och bär 220 kg. Rullpallarna, sadelpallarna och salongspallarna är höj- och sänkbara, de flesta med gaslyft, från 43 upp till 73 cm, och flera har ryggstöd eller fotring. För ståbordet finns en ståpall som gungar och snurrar och en pendelpall med vippande sits.",
      "Stegpallen i stål fälls ihop med ett knapptryck och bär 150 kg, och till barnen finns stegpallar med två och tre steg. De stapelbara pallarna kommer i fyrpack, och de flesta bär 120 kg per pall. Verkstadspallarna har en fast sitthöjd på 35 och 37 cm, för arbete nere vid golvet.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken höjd ska en pianopall ha?",
        a: "Underarmarna ska vara ungefär vågräta när fingrarna vilar på tangenterna. Pianopallarna här ställs i höjd mellan 45 och 58 cm, så sitsen kan följa den som spelar. På pianobänken för två ställs sitsarna var för sig, mellan 48 och 58 cm.",
      },
      {
        q: "Vad är skillnaden på en sadelpall och en rullpall?",
        a: "En sadelpall har en sits formad som en ridsadel, högre fram och i sidorna och nedsänkt i mitten, så att du sitter med bäckenet framåtlutat. En rullpall har en rund sits, och flera har ryggstöd eller fotring.",
      },
      {
        q: "Vilken sitthöjd ska en rullpall ha?",
        a: "Utgå från bordet eller bänken du ska arbeta vid, så att underarmarna vilar ungefär i bordshöjd. Rullpallarna här går från 43 till 67 cm och sadelpallarna upp till 71 cm. Den snurrbara pallen med förvaring ställs mellan 49 och 65 cm och passar bänkar och bord på 80 till 99 cm.",
      },
    ],
  },

  projektordukar: {
    intro: [
      "Här hittar du projektordukar på 84 till 120 tum: motoriserade dukar som körs upp och ner med fjärrkontroll, manuella dukar som dras ner för hand och låser sig där du släpper dem, och dukar på stativ som ställs upp utan att något skruvas i väggen.",
      "Dukarna finns i tre bildformat. 16:9 är formatet för film, tv och spel, 4:3 passar presentationer och äldre material, och en kvadratisk duk i 1:1 kan visa båda, eftersom bilden då bara fyller en del av höjden.",
      "De motoriserade dukarna går på 230 V och drar 25 W, och fjärrkontrollen är trådlös. Både de motoriserade och de manuella skruvas i vägg eller tak och är gjorda för inomhusbruk. Stativduken på 84 tum står på ett trebent stativ och flyttas mellan rummen, och 120-tumsduken förankras med markankare och stormlinor i gräsmattan.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor projektorduk behöver jag?",
        a: "Utgå från rummet och avståndet. I projektorns manual står hur bred bilden blir på ett visst avstånd, och det avgör var projektorn ska stå för att fylla duken. Dukarna här är 152 till 263 cm breda, och ingen av dem har egen elektronik som behöver matcha projektorn.",
      },
      {
        q: "Vad betyder 84 tum?",
        a: "Tum anger dukens diagonal, alltså avståndet från hörn till hörn. En duk på 84 tum i formatet 4:3 är 171 cm bred och 128 till 131 cm hög, och duken på 120 tum i 16:9 är 263 × 148 cm.",
      },
      {
        q: "Kan duken användas utomhus?",
        a: "Duken på 120 tum kan det. Den ställs upp på gräsmattan och förankras med markankare och stormlinor, medan duken på trebent stativ är gjord för att flyttas mellan rummen. De motoriserade och de manuella dukarna skruvas i vägg eller tak och är gjorda för inomhusbruk.",
      },
    ],
  },

  "redskapsbodar-forrad": {
    intro: [
      "En redskapsbod ger gräsklipparen, cyklarna och trädgårdsredskapen ett eget tak. Här samlar vi bland annat redskapsbodar och skjul i plåt, plast och trä, trädgårdsskåp för spadar, krattor och annat redskap, och cykeltält när du behöver skydda cyklar.",
      "Börja med yta och höjd. Mät platsen där boden ska stå och lämna utrymme för dörrarna: skjutdörrar behöver ingen plats framför boden, medan dörrar som slår ut behöver fri yta. Vill du kunna gå in, titta på nockhöjden och dörröppningens höjd i beskrivningen. Kontrollera också om golv ingår: en bod utan golv ska stå på ett plant, bärande underlag, till exempel en gjuten platta eller en ram i tryckimpregnerat virke.",
      "Välj material efter hur mycket underhåll du vill ha. Galvaniserat stål har ett zinkskikt som skyddar mot rost, plast rostar inte och behöver inte målas, och obehandlat trä behöver ett lager träskydd, så läs i beskrivningen om virket redan är ytbehandlat. Förankra boden i underlaget så att den inte blåser iväg, och kontrollera taklutning och snölast om du bor där det snöar mycket.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver jag bygglov för en redskapsbod?",
        a: "Mindre bodar kan ofta byggas som friggebod utan bygglov, men storlek, höjd och avstånd till tomtgränsen styrs av plan- och bygglagen och Boverkets regler, och kommunen kan ha egna bestämmelser. Kontrollera alltid med din kommun innan du beställer.",
      },
      {
        q: "Ingår golv i redskapsboden?",
        a: "Det beror på modellen. En bod utan golv ska stå på ett plant, bärande underlag, till exempel en gjuten platta eller en ram i tryckimpregnerat virke. Läs i beskrivningen om golv eller golvfundament ingår.",
      },
      {
        q: "Redskapsbod, cykeltält eller trädgårdsskåp?",
        a: "En redskapsbod är ett litet hus som du kan gå in i. Ett cykeltält har en duk över en stomme och skyddar cyklar mot regn och damm. Ett trädgårdsskåp är smalt och har hyllor och fack för redskap, vilket passar när ytan är liten.",
      },
      {
        q: "Hur förankrar jag en bod?",
        a: "Skruva fast boden i plattan eller ramen enligt monteringsanvisningen, så att den inte blåser iväg i storm. Förankringssatser och fundament ingår inte alltid, så läs i beskrivningen vad som medföljer.",
      },
    ],
  },

  sandlador: {
    intro: [
      "En sandlåda med tak ger skugga under leken och kan skydda sanden mellan gångerna. Här samlar vi våra sandlådor i barrträ för barn från tre år: låga sandlådor med lekkök och diskho, sandlådor med soltak, justerbart tak eller lekstugetak och sandlådor formade som ett piratskepp och en bil.",
      "Titta på tak och botten. På flera modeller täcker duken hela sandytan, och på en kan taket sänkas ända ner till 18 cm så att det fungerar som lock – det håller regn, löv och katter borta. Sandlådan med soltak har fiberduk i botten och sandlådan med lekstugetak en duk som släpper igenom vatten, medan piratskeppet saknar botten så att regnvattnet rinner undan.",
      "Sandytan och djupet avgör hur mycket sand som går åt: sandlådan med höjdjusterbart tak tar ungefär fyra säckar om 30 kg, och sandlådan med soltak omkring 300 kg. Sand ingår inte. Måla eller olja träet en gång om året.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver sandlådan ett lock?",
        a: "Ett lock eller ett skynke håller löv, regn och katter borta när ingen leker, och torr sand är trevligare att gräva i. På en av lådorna sänks taket ner till 18 cm och fungerar som lock.",
      },
      {
        q: "Hur mycket sand behövs?",
        a: "Det beror på sandytan och djupet. Sandlådan med soltak har en sandyta på 104 × 96 cm som är 20 cm djup och rymmer omkring 300 kg sand, och lådan med lekstugetak rymmer upp till 113 kg. Sandytans mått står i beskrivningen.",
      },
      {
        q: "Vilken ålder passar sandlådorna för?",
        a: "De är gjorda för barn från tre år, och sandlådan med lekstugetak och piratskeppet för 3–7 år. Den låga sandlådan med lekkök och två sandfack är så låg att ett treårigt barn kliver i själv.",
      },
    ],
  },

  "selar-koppel-transport": {
    intro: [
      "Här samlar vi det som behövs när hunden ska följa med i bilen, på cykeln eller på ryggen: hundgaller och bagagerumsgaller, en hundtrappa och en hundramp till bakluckan, cykelkärror och cykelvagnar för hund, hundvagnar, en hopfällbar hundbur, en transportbox i tyg och en hundryggsäck. Selar och promenadkoppel säljs inte separat här, men i flera cykelvagnar och hundvagnar sitter en säkerhetslina eller ett innerkoppel som du fäster i hundens sele eller koppel.",
      "Hundgallren skiljer bagageutrymmet från kupén utan att något borras i bilen. De låga hakas fast i nackstöden och dras ut från 90 till 120 cm eller från 91 till 152 cm, och de som spänns mellan golv och tak ställs mellan 87 och 150 cm på bredden och mellan 60 och 124 cm på höjden. Mät höjden i bilen: gallret för 60–105 cm passar de flesta kombi- och halvkombimodeller, och det för 85–120 cm är gjort för SUV, minibuss och höga kombimodeller. Maskorna är 5 × 5 cm eller rören 9 cm isär, så att hunden inte tar sig igenom.",
      "Hundtrappan har tio steg, når en lastkant på upp till 82 cm och bär 25 kg, och hundrampen på 155 cm har konstgräs och bär upp till 90 kg. Cykelvagnarna 2-i-1 kopplas bakom cykeln och blir hundvagnar när ni kommit fram, för hundar upp till 20 eller 30 kg och cyklar med 24 till 29 tums hjul. Hundryggsäcken bär upp till 10 kg och har en sida som fälls ut till en liggdel. Hundvagnarna finns också samlade under Hundvagnar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilket hundgaller passar min bil?",
        a: "Mät bredden mellan sidorna och höjden från golv till tak där gallret ska sitta. Galler som hakas i nackstöden passar de flesta kombibilar och SUV:ar, och galler som spänns mellan golv och tak finns för höjder från 60 till 124 cm, så jämför måtten för det galler du väljer. Inget av dem kräver borrning.",
      },
      {
        q: "Ska jag välja hundtrappa eller hundramp till bilen?",
        a: "Trappan har plana steg för en hund som går säkert i trappor, och den bär 25 kg. Rampen på 155 cm ger en jämn lutning som skonar lederna och bär upp till 90 kg, så den passar äldre och tyngre hundar. Båda fälls ihop på mitten och får plats i bagageutrymmet.",
      },
      {
        q: "Hur stor hund får plats i cykelvagnen?",
        a: "Titta både på maxvikten och på hundens längd för den vagn du väljer. Flera cykelvagnar och cykelkärror är gjorda för hundar upp till 20 kg, och för några anges också en kroppslängd, till exempel under 50 cm mätt från bröstbenet till svansroten. Den större 2-i-1-vagnen tar hundar upp till 30 kg i en kabin på 85 × 62 × 63 cm, och den hopfällbara cykelvagnen finns i två storlekar, för hundar upp till cirka 30 eller 40 kg.",
      },
    ],
  },


  "serveringsvagnar-rullvagnar": {
    intro: [
      "En vagn på hjul tar det du behöver dit du behöver det och rullar undan efteråt. Här samlar vi serveringsvagnar för kök och vardagsrum, barvagnar för glas och flaskor och smala rullvagnar som ger förvaring i glipan mellan kylen och skåpet, bredvid tvättmaskinen eller i badrummet.",
      "Serveringsvagnarna har tre plan, och på den ena går mittplanet att flytta i höjdled. De flesta barvagnarna har flaskställ eller flaskplatser, och den runda barvagnen i konstrotting har en bricka som lyfts av och bärs in. Barvagnen i gran är gjord för uteplatsen, med en arbetsyta på 88 × 61 cm som bär 50 kg per hylla, och barvagnen i bambu fälls ihop när festen är över.",
      "Rullvagnarna är 13 till 26,5 cm djupa och har korgar i metallnät, utdragslådor eller hyllplan med kant, och de bär 9 till 15 kg totalt. De flesta vagnarna har fyra hjul, där två har broms som håller vagnen på plats.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan en serveringsvagn och en rullvagn?",
        a: "En serveringsvagn har hela plan att ställa brickor, tallrikar och glas på och används för att servera. En rullvagn är oftast smal, med korgar eller lådor, och används som förvaring i trånga utrymmen i kök, badrum och tvättstuga.",
      },
      {
        q: "Får en rullvagn plats mellan kylen och väggen?",
        a: "Ofta, ja. Rullvagnen med fem plan är bara 13 cm på den smala sidan, och flera andra är 20 till 24 cm djupa. Mät glipan och jämför med måtten i beskrivningen.",
      },
      {
        q: "Har vagnarna broms?",
        a: "De flesta har fyra hjul, varav två med broms. Barvagnen i gran för uteplatsen har två hjul i ena änden och ett handtag i den andra, så den rullas som en skottkärra och står still när den ställs ner.",
      },
    ],
  },

  "sideboards-vitrinskap": {
    intro: [
      "Här hittar du sideboards, skänkar och vitrinskåp: sideboards i vitt, högglans, metall och flätad rotting, en skänk med guldfärgade ben, köksskänkar och höga köksskåp med arbetsyta, flera i lantstil och med glasdörrar, och vitrinskåp för väggen och golvet.",
      "Sideboardsen och skänkarna är 68,6 till 140 cm breda, och de flesta har både lådor och skåp. Flera har dörrar med soft close, och ett har eluttag, USB-portar och en LED-list som lyser i sju färger. Flera levereras med tippskydd eller tippband.",
      "Vitrinskåpen för väggen är 9,5 cm djupa, har glasdörrar och hyllplan som kan flyttas och passar samlarfigurer och modeller. Det fristående vitrinskåpet är 139 cm högt med fyra fack och luckor i akryl som fälls upp och glider in ovanför facket.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden på ett sideboard och en skänk?",
        a: "Orden betyder i stort sett samma sak: en låg förvaringsmöbel med lådor och skåp. Skänk är det svenska ordet och sideboard det engelska. De flesta sideboards och skänkar här är 74 till 86 cm höga, medan köksskåpen är 159 till 182,5 cm.",
      },
      {
        q: "Hur mycket tål skivan?",
        a: "Det står i beskrivningen. Skänken med guldben tål 94 kg ovanpå, och sideboardet på 120 cm med tre lådor och tippskydd tål 30 kg på skivan och 65 kg totalt. Hyllplanen i vitrinskåpen för väggen tål 2 kg vardera.",
      },
      {
        q: "Hur sätter jag upp ett vitrinskåp på väggen?",
        a: "Med skruv och plugg som passar väggen. Det fristående vitrinskåpet har ett väggfäste som ingår, så att det står säkert även när facken är fulla.",
      },
    ],
  },

  sidobord: {
    intro: [
      "Ett sidobord håller lampan, koppen och mobilen nära där du sitter. Här hittar du runda sidobord i metall, rotting, stenlook och marmorlook, sidobord i industristil med hylla eller skåp och C-formade bord som ställs tätt intill soffan.",
      "Av de C-formade borden står fyra på hjul, och flera skjuts in under soffan eller sängen, så att skivan hamnar där du sitter. Två av dem på hjul går att höja, mellan 68 och 78 cm respektive 72 och 82 cm, och fungerar också som sängbord eller litet rullbord.",
      "Fyra sidobord har eluttag och USB, så att mobilen laddas där den ligger, och flera runda bord av metall och rotting klarar både inne och ute. De runda borden är 32 till 50 cm i diameter.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur högt ska ett sidobord vara?",
        a: "Ungefär i höjd med soffans armstöd, så att du når koppen utan att luta dig fram. Sidoborden här är 35 till 82 cm höga, och höjden står i beskrivningen.",
      },
      {
        q: "Är sidobord och avlastningsbord samma sak?",
        a: "Ja, det är två ord för samma möbel: ett litet bord bredvid soffan, fåtöljen eller sängen.",
      },
      {
        q: "Går borden att ha ute?",
        a: "Några av de runda borden i metall och rotting passar både inne och ute. Det står i beskrivningen vilka.",
      },
    ],
  },

  "sittpuffar-fotpallar": {
    intro: [
      "Här hittar du sittpuffar, fotpallar och puffar med förvaring. De är klädda i sammet, manchester, chenille, teddyfleece eller sherpa, och en sittpuff är flätad i vattenhyacint. Här finns också sittbänkar med förvaring under sitsen, 100 till 120 cm långa.",
      "De flesta har ett förvaringsfack under locket, från 13,5 liter i den minsta förvaringspallen till 97 liter i den största förvaringspuffen. På flera är locket vändbart, med en mjuk sida att sitta på och en hård sida som fungerar som bricka eller avlastningsbord.",
      "Fotpallarna är 45 till 70 cm breda, och fyra av de fem bär 120 kg, så de går också att sitta på. En fotpall och en sittpuff har plats för katten inuti, och till setet med två sittpallar hör förvaring i den stora.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden på en sittpuff och en fotpall?",
        a: "En fotpall är oftast avlång och gjord för att vila benen på, medan en sittpuff oftast är rund eller oval. Fyra av fotpallarna här bär ändå 120 kg, så de går lika bra att sitta på.",
      },
      {
        q: "Hur mycket får plats i en förvaringspuff?",
        a: "Från 13,5 liter i den minsta förvaringspallen till 97 liter i förvaringspuffen på 60 cm i diameter. Det räcker till filtar, leksaker eller ett par kuddar.",
      },
      {
        q: "Går det att sitta på puffen?",
        a: "De flesta puffar och pallar bär 120 kg, och förvaringspallen i sammetslook med lock som blir bricka bär 150 kg. Fotpallen med kattbädd är gjord för benen och bär 30 kg ovanpå, och sittpuffen i vattenhyacint bär 80 kg.",
      },
    ],
  },

  "skarmtak-entretak": {
    intro: [
      "Här hittar du skärmtak och entrétak som monteras på väggen ovanför ytterdörren eller ett fönster och skyddar mot regn. Takskivan är av polykarbonat, en slagtålig plast, eller på ett av entrétaken av härdat glas, och på de flesta är den genomskinlig så att entrén inte blir mörk.",
      "De minsta är 100 till 122 cm breda och passar över en enkeldörr eller ett fönster. Entrétaket på 195 cm räcker över en dubbeldörr, och de två längsta är 295 och 303 cm. Entrétaket i glas finns 150 och 200 cm brett och hålls uppe av dragstag i rostfritt stål.",
      "Entrétaken på 122 och 195 cm har en takskiva av hålkammarplast på 5 mm och levereras med expanderbultar och täckproppar. Skärmtaket på 110 × 60 cm hänger på två väggkonsoler utan stolpe, klarar en snölast på 5 cm och ska sitta minst 30 cm ovanför öppningen.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur brett skärmtak ska jag välja?",
        a: "Välj ett tak som är bredare än dörren, så att det skyddar även när du står och letar efter nycklarna. För en enkeldörr finns tak på 100 till 122 cm, och för en dubbeldörr entrétaket på 195 cm.",
      },
      {
        q: "Hur monteras ett skärmtak?",
        a: "Det skruvas fast i väggen med konsoler eller fästen. Till entrétaken i polykarbonat följer expanderbultar med, till glastaket skruvar och pluggar för betongvägg, och monteringen kräver att du borrar i fasaden. Skärmtaket på 110 × 60 cm ska sitta minst 30 cm ovanför dörr- eller fönsteröppningen.",
      },
      {
        q: "Vad är polykarbonat?",
        a: "En slagtålig plast som väger mycket mindre än glas, så att taket kan hänga på väggkonsoler. Skärmtaket för dörr och fönster på 100 × 75 cm har ett UV-skikt som skyddar skivan mot solen.",
      },
    ],
  },

  "skoskap-skobankar": {
    intro: [
      "Skor vid ytterdörren blir snabbt en hög. Här samlar vi skoskåp med tippfack eller luckor, skobänkar att sitta på medan du knyter skorna, öppna skohyllor och skoställ, och hallmöbler där skohylla, sittplats och krokar sitter ihop.",
      "Skoskåpen rymmer från 8 till 30 par, och de smalaste är bara 15 till 26 cm djupa, så att de får plats i en trång hall. I ett skåp med tippfack står skorna lutade bakom en lucka som fälls ut, och flera skåp har spegeldörrar, så att hallen får en stor spegel på köpet.",
      "Skobänkarna har sittyta, flera med dyna eller stoppad sits, och bär mellan 120 och 220 kg. De höga skoskåpen levereras med tippskydd som ska fästas i väggen, och de flesta möbler monteras efter anvisningen i paketet. Den hopfällbara skohyllan i bambu behöver ingen montering alls.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur många par skor rymmer ett skoskåp?",
        a: "Det står per modell, från 8 par i de smalaste skåpen till 30 par i det största. Stövlar och stora storlekar tar mer plats än antalet par räknar med.",
      },
      {
        q: "Vad är ett tippfack?",
        a: "Ett fack där skorna står snett bakom en lucka som fälls ut nedtill. Det gör att skåpet kan vara grunt, och skorna tar liten plats i djupled.",
      },
      {
        q: "Passar ett skoskåp i en smal hall?",
        a: "Ja, välj efter djupet. Det smalaste skoskåpet är 15 cm djupt och flera andra är 24 till 26 cm. Mät väggen och räkna med plats att fälla ut luckan.",
      },
    ],
  },

  snurrfatoljer: {
    intro: [
      "Här hittar du snurrfåtöljer som vrids 360 grader, på ben eller på en fot i mitten. Många har en fotpall, och flera är reclinerfåtöljer vars rygg fälls bakåt, några också med gungfunktion.",
      "Tre snurrfåtöljer i linnelook har gaslyft, så att sitsen ställs mellan 45 och 57 cm, och de står på en rund kromad fot utan hjul. Fåtöljen med lös fotpall på rund stålfot bär 150 kg, och på den snurrar sitsen ovanpå foten. Snurrfåtöljen med knappad rygg är 60 cm bred och passar där det är ont om plats.",
      "En armlös snurrfåtölj i chenille har en 35 cm tjock sittdyna, och på fåtöljen med höjdjusterbar fotpall snurrar både stolen och pallen. En reclinerfåtölj i konstläder har en rygg som låses i önskad vinkel med ett vred.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket plats behöver en snurrfåtölj?",
        a: "Eftersom stolen vrids behövs utrymme runt om, inte bara framför. Fåtöljen med lös fotpall på stålfot tar 71 × 69 cm i golvyta men blir 93 cm djup när ryggen fälls, och en reclinerfåtölj med snurrfot behöver 80 cm fritt bakom sig.",
      },
      {
        q: "Hur mycket bär en snurrfåtölj?",
        a: "De flesta bär 120 kg. Snurrfåtöljerna i linnelook med gaslyft bär 136 kg, flera reclinerfåtöljer och fåtöljen med lös fotpall på stålfot 150 kg, och en reclinerfåtölj i konstläder och papasanfåtöljen i konstrotting 160 kg.",
      },
      {
        q: "Kan fåtöljen fällas bakåt?",
        a: "Flera kan det. Reclinerfåtöljerna fälls till mellan 130 och 150 grader, en av dem låses med ett vred i den vinkel du vill ha, och fåtöljen med lös fotpall på stålfot har ett bakåtlutat läge.",
      },
    ],
  },

  "solskydd-paviljonger": {
    intro: [
      "Solskydd för dagen på stranden, gräsmattan och campingen. Här samlas det som ger skugga: strandtält och strandtak som hålls på plats av sandsäckar, skärmtält med nät runt om, kupoltält med öppna sidor, solskyddsduk att spänna upp och presenningar. Parasoller, Markiser, Pergolor, Paviljonger och Partytält har egna sidor, och de varorna ligger också här.",
      "Till stranden är packmåttet och solskyddet viktigast. Fyll sandsäckarna på plats och spänn linorna snett utåt, så ligger taket still även när det blåser in från havet. Ställ öppningen bort från vinden, och ta ner tältet när vinden tar i.",
      "Ett skärmtält är ett rum av nät. Det släpper igenom luften men inte myggen, och passar runt ett bord på campingen eller i trädgården. Titta på ståhöjden och hur många stolar som får plats. Låt tyget torka innan du packar ihop det, annars möglar det.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad betyder UPF 50?",
        a: "Det är ett mått på hur mycket av solens UV-strålning som tyget stoppar. UPF 50 släpper igenom högst en femtiondel, alltså två procent. Skuggan skyddar inte mot ljus som studsar från sand och vatten, så använd solkräm också i tältet.",
      },
      {
        q: "Vad är skillnaden mellan strandtält och skärmtält?",
        a: "Ett strandtält är öppet framåt, lätt att bära och gjort för skugga och lä några timmar. Ett skärmtält är högre, har nät runt om och dragkedja i öppningen, och kan stå hela helgen på campingen. Vill du sova i det behöver du ett vanligt tält med golv och regnskydd.",
      },
      {
        q: "Hur fäster jag ett soltak i sanden?",
        a: "Med sandsäckar i stället för pinnar. Fyll dem helt, gräv ner dem en bit och låt linorna gå snett ut från hörnen. På gräs är vanliga tältpinnar bättre. Känn efter i linorna då och då, för sanden ger efter när vinden rycker.",
      },
      {
        q: "Var hittar jag parasoll, markis och paviljong?",
        a: "De har egna sidor under Trädgård & Utemöbler: Parasoller, Markiser, Pergolor, Paviljonger och Partytält. Där finns råd om storlek, montering och hur de förankras. Reservdelar som takdukar, sidoväggar och parasollfötter ligger på samma sida som varan.",
      },
    ],
  },

  soptunnor: {
    intro: [
      "Här hittar du soptunnor för köket: sensortunnor som öppnar locket när du håller handen över dem, pedaltunnor med mjukstängande lock, sopsorteringskärl med två eller tre fack och utdragbara sopsorterare som sitter i köksskåpet.",
      "Sensortunnorna rymmer från 20 till 68 liter och finns i rostfritt stål eller i svart. De flesta går på fyra AA-batterier och några på fyra D-batterier, och batterierna ingår inte. På flera går locket också att öppna med en knapp. Sopsorteringstunnan med sensor har ett stort fack på 47 liter och två mindre under.",
      "Sopsorteringskärlen har två fack på 15 till 30 liter eller tre fack på 15 eller 20 liter, och på flera har varje fack en egen pedal. Flera har ett fack för doftblock eller luktfilter i locket. Behöver du en smal tunna finns en som är 40 cm bred och en som är 30 cm djup. De utdragbara sopsorterarna har två eller tre fack och dras ut ur köksskåpet.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur fungerar en soptunna med sensor?",
        a: "En sensor i locket känner av handen och öppnar locket, och efter några sekunder stänger det sig självt. Räckvidden är 15 till 20 centimeter på de tunnor där den anges. Tunnan går på batterier som inte ingår, så köp dem samtidigt.",
      },
      {
        q: "Hur många fack behöver jag för sopsortering?",
        a: "Två fack räcker för matavfall och restavfall, och med tre fack får förpackningarna ett eget. Facken är ofta lika stora medan soporna inte är det, så det fack som fylls först bestämmer hur ofta du tömmer. Den utdragbara sopsorteraren med tre fack har ett stort fack på 15 liter och två på 8 liter.",
      },
      {
        q: "Ryms en utdragbar sopsorterare i mitt köksskåp?",
        a: "Mät skåpets insida och jämför med ramens mått i beskrivningen. Ramen är 47 × 33 × 32 cm på den med tre fack och 52 × 26 × 40,8 cm på dem med 20 plus 10 liter. Tre av dem levereras förmonterade, och den med tre fack skruvas fast i skåpbotten med skruvarna som följer med.",
      },
    ],
  },

  "sparkcyklar-for-barn": {
    intro: [
      "En sparkcykel med stora hjul tar sig lätt över trottoarkanter och grus och passar både skolvägen och cykelbanan. Här samlar vi alla våra sparkcyklar för barn: modeller med hjul på 12–16 tum för barn från fem år, sparkcyklar med korg och stänkskärmar och trehjuliga sparkcyklar för de minsta, från 18 månader.",
      "Välj hjul efter var barnet åker. Luftdäck dämpar skarvar, grus och kullersten men behöver pumpas då och då, medan massiva EVA-hjul aldrig punkterar och aldrig behöver pumpas. Nästan alla har broms – handbroms, bakbroms eller broms på båda hjulen – och styret går att justera på nästan alla, så sparkcykeln växer med barnet.",
      "Maxvikten är 50 kg på modellerna för 5–12 år och 100 kg på de större, och flera har stödben så att sparkcykeln står själv.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Från vilken ålder passar en sparkcykel?",
        a: "För de minsta, från 18 månader, finns en trehjulig sparkcykel med sits och föräldrahandtag. De flesta modellerna med stora hjul är gjorda för barn från fem år, och flera upp till tolv år.",
      },
      {
        q: "Luftdäck eller massiva hjul?",
        a: "Luftdäck dämpar skarvar och grus bättre men tappar tryck när sparkcykeln står still, så de behöver pumpas. Massiva EVA-hjul punkterar aldrig och behöver aldrig pumpas, men ger en hårdare åktur på ojämn mark.",
      },
      {
        q: "Hur vet jag vilken storlek som passar?",
        a: "Utgå från barnets ålder och vikt: modellerna för 5–12 år bär 50 kg och de större 100 kg. Styrets höjd står i beskrivningen, till exempel 80–88 cm, och går att justera på nästan alla.",
      },
    ],
  },

  speglar: {
    intro: [
      "En spegel gör små rum ljusare, hjälper dig se hur kläderna sitter och är samtidigt en dekoration. Här hittar du speglar till hela hemmet: helkroppsspeglar och golvspeglar som står eller lutas mot väggen, väggspeglar i olika former och ramar, fönsterspeglar med spröjs, sminkspeglar med belysning och LED-speglar.",
      "En helkroppsspegel ska vara tillräckligt hög för att du ska se dig själv från huvud till fot, och en golvspegel behöver ett stöd eller ett stativ som håller den stadigt. En väggspegel hänger du upp med skruv och plugg som passar både väggen och spegelns vikt, som du kontrollerar i beskrivningen. Placera spegeln där ljuset kommer in från sidan eller framifrån, så får du en klar spegelbild.",
      "Ramens material och färg, till exempel svart metall, guld eller trä, avgör hur spegeln passar in i rummet. Ska spegeln hänga i badrummet finns speglar med LED-belysning och antiimma samlade på sidan Badrumsspeglar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor spegel behöver jag för att se hela mig?",
        a: "En plan spegel behöver vara ungefär hälften så hög som du för att du ska se hela kroppen, om den sitter på rätt höjd. Jämför spegelns höjd i beskrivningen med din egen längd, och välj gärna en högre spegel för mer marginal.",
      },
      {
        q: "Hur hänger jag upp en tung spegel?",
        a: "Med skruv och plugg som passar väggen, och skruvarna ska sitta i väggmaterialet, inte bara i gipsskivan. Kontrollera spegelns vikt i beskrivningen och välj fästen som tål mer än vikten. Be någon hålla spegeln medan du markerar hålen.",
      },
      {
        q: "Kan spegeln hängas både stående och liggande?",
        a: "Det beror på modellen. Står det att spegeln hängs stående eller liggande har den fästen för båda lägena. Annars hänger du den så som fästena på baksidan är gjorda för.",
      },
      {
        q: "Går det att ha en spegel i badrummet?",
        a: "Ja. En spegel med el ska ha en IP-klass som passar badrummet, till exempel IP44 som tål vattenstänk. Speglar med LED och antiimma för badrum finns på sidan Badrumsspeglar.",
      },
    ],
  },

  terrarier: {
    intro: [
      "Här finns terrarier i glas från 24 till 140 liter: kuber på 30 × 30 × 30 cm, ett lågt och ett högre terrarium på 50 × 30 cm och ett terrarium på 86 liter med skjutdörrar. Terrariet på 140 liter står på egna träben i stället för på ett bord. För sköldpaddan finns sköldpaddshus i trä, och här finns också ett akvarium på 41 liter och en reptilinkubator.",
      "Välj efter hur djuret lever. Det låga terrariet på 50 × 30 × 25 cm har samma golvyta som 48-litersmodellen på 50 × 30 × 35 cm men lägre höjd och passar en art som lever på marken, medan det högre ger plats för klättring. Terrariet på 86 liter har 60 × 45 cm golvyta och glas på alla fyra sidor.",
      "Flera öppnas framifrån, med skjutdörrar eller en frontlucka med knapplås som ett djur inte kan trycka upp, och de har lock av galler eller nät. Två modeller har en strukturerad bakvägg som djuret kan klättra på.",
      "Sköldpaddshusen är 81 till 120 cm långa, med ett skyddat rum och en del under nät eller helt öppen ovansida, och flera har en hållare för värme- eller UV-lampa. Reptilinkubatorn på 25 liter både kyler och värmer, mellan 5 och 42 °C.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilka djur passar terrarierna för?",
        a: "Terrarierna i glas är gjorda för ödlor, ormar, spindlar och grodor, och terrariet på 86 liter räcker för mindre arter som leopardgecko och dvärggecko. Sköldpaddor hör hemma i sköldpaddshusen. Välj höjd efter om djuret klättrar eller lever på marken och golvyta efter hur stort det är.",
      },
      {
        q: "Går terrarierna att låsa?",
        a: "Flera gör det. Terrariet på 86 liter har två lås, ett på dörren och ett på ovansidan, och flera av de mindre har en frontlucka med knapplås.",
      },
      {
        q: "Hur stor sköldpadda räcker sköldpaddshuset till?",
        a: "Det beror på golvytan. Husen på 81, 91 och 104 cm räcker till en landsköldpadda med en skallängd upp till 15 cm, och huset på 120 cm med 0,53 m² till en på upp till 20 cm. Skallängden mäts rakt från främre till bakre skalkant.",
      },
    ],
  },

  "terrassvarmare-infravarmare": {
    intro: [
      "En terrassvärmare gör altanen och balkongen användbar även en sval kväll. Här samlar vi elektriska värmare: en terrassvärmare på stativ på 2500 W, en terrassvärmare med oscillering och infravärmare för vägg, en av dem med stativ som alternativ.",
      "Karbonfiberröret på stativvärmaren värmer 10–15 m², och infravärmaren för vägg eller stativ 15–20 m². Effekten ställs i steg, upp till nio, med vred, touchpanel, fjärrkontroll eller app, och stativvärmaren och infravärmaren med app har timer på upp till 24 timmar.",
      "Tre av värmarna är IP65-klassade, och till båda infravärmarna följer ett skyddshölje för vintern. Infravärmaren med app bygger bara 8 cm ut från väggen och passar därför också på en smal balkong.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor yta värmer en terrassvärmare?",
        a: "Det beror på effekt och placering. Stativvärmaren med karbonfiberrör värmer 10–15 m² och infravärmaren för vägg eller stativ 15–20 m².",
      },
      {
        q: "Tål värmarna väder?",
        a: "Tre av dem är IP65-klassade, och till båda infravärmarna följer ett skyddshölje för vintern. Terrassvärmaren med oscillering är IP45-klassad och tål vattenstrålar men är inte dammtät.",
      },
      {
        q: "Hur styr jag värmen?",
        a: "Med vred, touchpanel, fjärrkontroll eller app beroende på modell. Infravärmaren för vägg med app ställs i nio steg från telefonen, och den och stativvärmaren har timer på upp till 24 timmar.",
      },
    ],
  },

  "tradgardsdekor-belysning": {
    intro: [
      "Här samlar vi belysning och dekor för trädgården, uteplatsen och balkongen: solcellslampor och solcellslyktor, en pollarlampa och en ljusslinga, trädgårdsfontäner, konstgjorda buxbomsklot, cypresser och häckar på rulle, spaljéer och en rosenbåge, fågelmatare, en trädgårdsbro, en vedförvaringshylla och plattor av konstgräs och akacia att lägga på altanen.",
      "Solcellslamporna laddas av solen och tänds själva när det skymmer, så de behöver ingen elkabel. De finns från små lyktor i konstrotting på 35 och 45 cm till lyktstolpar på 195 cm, flera med planteringskruka i foten. Lyktorna i konstrotting ger 15 lumen stämningsljus och lyser i åtta timmar efter fem timmar i sol, medan de starkaste stolparna ger 200 lumen på högsta läget. Pollarlampan på 90 cm är klassad IP65, och ljusslingan på 18 m har 50 LED-lampor.",
      "Trädgårdsfontänen på 60 cm har fyra skålar och en pump som för vattnet runt. De konstgjorda kloten och träden står på spett i gräsmattan eller i kruka, och häckarna på rulle, 300 cm långa och 100 eller 150 cm höga, blir insynsskydd på balkongräcket eller staketet. Rosenbågen är 240 cm hög och förankras med fyra markspett.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur länge lyser en solcellslampa?",
        a: "Det beror på modellen och på hur mycket sol panelen får. Lyktorna i konstrotting lyser i åtta timmar efter fem timmar i sol, och ett par solcellslyktor lyser i sex timmar på full laddning. På vintern är dagarna för korta för en full laddning, så räkna med kortare kvällar då. Ställ lampan där panelen får sol mitt på dagen.",
      },
      {
        q: "Tål solcellslamporna regn?",
        a: "Ja, lyktorna i konstrotting är klassade IP44 och tål regn och snöglopp från alla håll, men de ska inte stå i vatten. Pollarlampan är klassad IP65 och tål vattenstrålar.",
      },
      {
        q: "Var hittar jag figurer för jul och halloween?",
        a: "De ligger under avdelningen Jul & Högtider, i Juldekoration och Halloweendekoration. Där finns uppblåsbara tomtar, snögubbar och spöken med LED för trädgården och entrén.",
      },
    ],
  },

  "tradgardsskotsel-bevattning": {
    intro: [
      "Här samlar vi det som håller trädgården i ordning: slangvagnar och en väggmonterad slangvinda för bevattningen, en kompostbehållare på 240 liter, gödselspridare och gräsmattsluftare, batteridriven lövblås, häcksax och gräsklippare, en högtryckstvätt, en sopmaskin, en hopfällbar vattentank och trädgårdsskåp för redskapen. Inför vintern finns snöskyfflar och snökäppar för infarten.",
      "De batteridrivna maskinerna slipper sladd. Lövblåsen levereras med två batterier, medan gräsklipparen är gjord för ett 36 V-batteri, så kontrollera vad som ingår innan du beställer.",
      "Trädgårdsskåpen finns också under Redskapsbodar & förråd, där bodarna och förrådstälten ligger.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Ingår slang i slangvagnen?",
        a: "En av slangvagnarna levereras med 45 m slang och munstycke, och den väggmonterade slangvindan rymmer 10 m. Kontrollera i produktbeskrivningen om slang ingår i den modell du väljer.",
      },
      {
        q: "Hur luftar jag gräsmattan?",
        a: "Med en gräsmattsluftare som du rullar över gräsmattan, så att piggarna gör hål som släpper ner luft, vatten och näring till rötterna. Luftaren med spikvals har trettio piggar och 45 cm arbetsbredd, och den med spikvält är 42,5 cm bred. Hösten är en bra tid att lufta.",
      },
      {
        q: "Ingår batteri till maskinerna?",
        a: "Till lövblåsen följer två batterier på 20 V och en laddare, och häcksaxen levereras med ett 20 V-batteri och laddare. Gräsklipparen levereras utan batteri och laddare och tar ett 36 V-batteri.",
      },
    ],
  },

  "traning-gym": {
    intro: [
      "Här samlar vi utrustning för hemmagymmet: gymstationer och multigym med viktblock, en smithmaskin, chinsstänger och dipsställningar, stepbrädor, plyoboxar, pilatesbrädor, roddmaskiner, steppers, vibrationsplattor, inversionsbänkar och små studsmattor för träning. Här finns också gymnastikmattor, balansbommar och gymnastikräck för barn. Hantlar, träningsbänkar, motionscyklar och boxningssäckar ligger både här och på egna sidor.",
      "Den fristående chinsstången ställs i 12 höjdlägen mellan 176 och 227 cm och bär 120 kg, och den väggmonterade är chinsstång och dipsställning i ett. Stepbrädorna ställs i tre höjder, från 10 till 25 cm beroende på modell, och de största bär 250 kg. Pilatesbrädan Reformer i trä är 165 cm lång och har motståndsband. Vibrationsplattorna har upp till 120 hastigheter.",
      "Gymstationerna har viktblock på 45 eller 65 kg, och den kompakta på 162 × 162 cm samlar latsdrag och butterfly på liten yta. Smithmaskinen med power rack är 215 cm hög och har dubbla kabeldrag. Roddmaskinerna finns med vattentank på 6–11 liter eller med hydrauliskt motstånd i 12 nivåer, och steppers och ministeppers bär 100 kg.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken chinsstång passar mig?",
        a: "Den fristående kräver inga hål i väggen, ställs i 12 höjdlägen mellan 176 och 227 cm och har dips. Den väggmonterade tar mindre golvyta och har dipsställning i samma fäste, men den ska skruvas i en bärande vägg.",
      },
      {
        q: "Vad passar om jag har lite plats?",
        a: "Den väggmonterade chinsstången, stepbrädorna och steppers tar lite golvyta, och flera redskap fälls ihop efter passet, som inversionsbänken, magtränaren och pilatesbrädan med tillbehör. Den kompakta gymstationen samlar flera övningar på 162 × 162 cm.",
      },
      {
        q: "Var hittar jag hantlarna och träningskläderna?",
        a: "Hantlar, träningsbänkar, motionscyklar och boxningssäckar har egna sidor under Sport & Fritid och finns också här. Yogabyxor, sport-bh och andra träningskläder finns under Träningskläder.",
      },
    ],
  },

  traningsbankar: {
    intro: [
      "Här hittar du träningsbänkar för hemmagymmet: hopfällbara bänkar med justerbart ryggstöd, bänkar med benrullar och bensträckare, bänkar med skivstångsställ och specialbänkar som scottbänk och sit-up-bänkar, och en bänk i trä med hantelfack.",
      "Ryggstödet ställs i tre till sju lägen på de flesta. En bänk har i stället en plan, fast dyna och ett fristående ställ, och många fälls ihop mellan passen så att de går att ställa undan.",
      "Den vita bänken med skivstångsställ, bröstpress och benpress har ställ i sex höjder mellan 107,5 och 130 cm och ett armstöd för bicepscurl. På scottbänken vilar armarna mot en lutande dyna, och du curlar uppåt för biceps eller pressar nedåt för triceps. Maxvikten för användaren är oftast 120 kg.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket klarar bänken?",
        a: "Maxvikten för användaren är oftast 120 kg och som mest 150 kg. Bänken med benrullar och gummiband tål 350 kg total belastning, alltså du och vikterna tillsammans.",
      },
      {
        q: "Går bänken att fälla ihop?",
        a: "Många gör det, och det står i namnet eller beskrivningen. Bänken med fristående ställ fälls ihop i två delar, var för sig.",
      },
      {
        q: "Vad är en scottbänk?",
        a: "En bänk för armträning där överarmen vilar mot en lutande dyna. Scottbänken här är 2-i-1: du curlar uppåt för biceps och pressar nedåt för triceps.",
      },
    ],
  },

  "tv-bankar": {
    intro: [
      "En tv-bänk ska bära tv:n, gömma sladdarna och ge plats för spelkonsol, router och fjärrkontroller. Här samlar vi tv-bänkar från 80 till 200 cm, en väggmonterad bänk som svävar över golvet, en liten bänk på hjul och bänkar med lådor, luckor och öppna fack. Här finns också två tv-stativ på hjul för tv från 32 till 75 tum, där tv:n hängs på en stolpe som höjs och sänks.",
      "Titta på tv:ns storlek och vikt. Flera bänkar anger vilken tv som får plats, upp till 82 tum, och bärigheten står per modell, upp till 100 kg för hela bänken. Bänken på hjul har kabelhål i bakstycket, och under bänkar med ben kan sladdarna dras i stället för bakom.",
      "Stommarna är av spånskiva eller MDF, i vitt, svart, högglans eller ektoner, och några har ben i metall. Tre bänkar har luckor som stängs mjukt, och en har RGB-LED och glashylla. De flesta levereras omonterade med anvisning.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor tv passar på bänken?",
        a: "Det står i produktbeskrivningen. Den väggmonterade bänken på 180 cm tar en tv på upp till 82 tum och flera andra upp till 75 tum, och bärigheten för skivan anges för sig.",
      },
      {
        q: "Finns det tv-bänk att hänga på väggen?",
        a: "Ja, en tv-bänk på 180 cm är gjord för väggmontering och har tre nedfällbara luckor med mjukstängande gångjärn.",
      },
      {
        q: "Hur mycket bär en tv-bänk?",
        a: "Det står per modell, och skivan och hyllorna anges var för sig. Den som bär mest klarar 100 kg totalt, varav 50 kg på skivan.",
      },
    ],
  },

  tvattkorgar: {
    intro: [
      "Här hittar du tvättkorgar med lock i bambu och vide, tvättsorterare med två, tre eller fyra fack och två tvättskåp där korgarna tippas ut.",
      "I en tvättsorterare hamnar vitt, kulört och mörkt i olika fack redan när tvätten läggs i. De flesta har en påse som lyfts ur och bärs till maskinen, och på flera kan påsen tvättas.",
      "Volymen går från 64 till 144 liter. En tvättsorterare på 108 liter står på fyra hjul, två med broms, och tvättskåpen i vit MDF har tippbara korgar, det höga skåpet också lådor och hyllor.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är en tvättsorterare?",
        a: "En tvättkorg med två eller flera fack, så att vitt, kulört och mörkt sorteras redan i korgen. Här finns sorterare med två, tre och fyra fack.",
      },
      {
        q: "Kan påsen tvättas?",
        a: "Ja, på flera modeller kan innerpåsen tas ur och tvättas. Se respektive produktbeskrivning.",
      },
      {
        q: "Hur sköter jag en tvättkorg i bambu?",
        a: "Torka av den med en fuktad trasa och torka torrt, och låt inte blöta handdukar bli liggande i korgen.",
      },
    ],
  },

  "utelek-spel": {
    intro: [
      "Det behövs inte mycket för att barnen ska stanna ute: något att klättra på, något att hoppa i och något att köra. Här finns klätterkupoler och klätterställningar, hoppborgar med fläkt, trampbilar, gokarts och dragvagnar, linbanor och lekstugor. Klätterställningar, Hoppborgar, Lekstugor & lektält, Studsmattor, Gungställningar, Rutschkanor och Sandlådor har egna sidor.",
      "Börja med platsen och åldern. En klätterkupol behöver fritt runt om och ett mjukt underlag, gräs eller bark, eftersom barn hoppar ner från den. En hoppborg behöver en plan gräsmatta utan stenar och ett uttag i närheten till fläkten, som ska vara igång hela tiden.",
      "Titta på maxvikten och på hur många barn som får leka samtidigt, för det är den gränsen som håller leken säker. Var med när små barn leker i vatten eller hoppar, och töm och ta in det som är uppblåsbart när det blåser upp.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur förankrar jag en hoppborg?",
        a: "Med de pinnar och sandsäckar som följer med, i alla fästen och inte bara i hörnen. Slå ner pinnarna snett utåt i gräset. En hoppborg fångar vinden lätt, så släpp ut barnen och luften när det blåser upp. På asfalt används fyllda sandsäckar i stället för pinnar.",
      },
      {
        q: "Vilket underlag passar under en klätterställning?",
        a: "Gräs räcker till en låg ställning. Blir den högre är bark, sand eller gummiplattor bättre, eftersom gräset nöts bort där barnen landar. Ställ den aldrig på sten eller trall, och håll fritt minst två meter åt alla håll.",
      },
      {
        q: "Var kan barnen köra trampbil och gokart?",
        a: "På asfalt, plattor eller en hårt packad grusgång rullar den lätt. I gräs blir det tungt att trampa, särskilt för de minsta. Kör aldrig nära en väg, en trappa eller en pool, och låt barnet ha hjälm. Åldern och maxvikten står i produktbeskrivningen.",
      },
      {
        q: "Kan leksakerna stå ute på vintern?",
        a: "Plast blir spröd i kyla och metall rostar där färgen har släppt. Ta in det som är uppblåsbart eller av tyg, och ställ trampbilar och dragvagnar i förrådet. En klätterkupol kan stå kvar, men kontrollera skruvarna på våren innan barnen klättrar igen.",
      },
    ],
  },

  utemobler: {
    intro: [
      "Utemöbler gör altanen, balkongen och trädgården till ett rum till. Här samlar vi loungeset och matgrupper, trädgårdsbord och trädgårdsstolar, trädgårdsbänkar i trä, metall och konstrotting, hängstolar och gungbänkar, solsängar och solstolar, hammockar och dynboxar för dynorna.",
      "De flesta möblerna tål att stå ute, men de får längre livslängd om du skyddar dem vid hårt väder och förvarar dem skyddat vintertid. Det finns skyddsöverdrag både för utemöbler och för hammock.",
      "Solsängar & solstolar, Hammockar och Hängmattor & hängstolar har egna sidor. Kontrollera maxvikten i produktbeskrivningen, och läs också vad som följer med: till en del loungeset och solsängar ingår dynor, medan andra möbler är gjorda för att användas utan.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan utemöblerna stå ute hela året?",
        a: "De tål att stå ute, men de håller längre om du skyddar dem vid hårt väder och förvarar dem skyddat vintertid. Det finns skyddsöverdrag för utemöbler och för hammock.",
      },
      {
        q: "Ingår dynor?",
        a: "Det varierar. Till en del loungeset och solsängar följer dynor med, medan andra möbler har flätad sits och används som de är. Vad som ingår står i produktbeskrivningen.",
      },
      {
        q: "Var förvarar jag dynorna?",
        a: "I en dynbox. Vi har dynboxar i stål på 295 och 350 liter, och förvaringsboxar på 93 och 253 liter.",
      },
    ],
  },

  "valphagar-hundhagar": {
    intro: [
      "En valphage ger valpen en egen plats att leka och vila på, utan att den kommer åt sladdar, skor och trappor. Här samlar vi valphagar och hundhagar i metall, en hundgård med tak för utomhusbruk och hopfällbara hagar, för både inomhus och utomhus. Några passar också för katt, kanin och marsvin.",
      "Valphagarna och hundhagarna i metall är 60 till 91 cm höga och har en dörr eller en grind. Panelerna går att vinkla efter rummet, till exempel till en åttkant mitt på golvet, en rektangel längs väggen eller en rak avspärrning, och de flesta fälls ihop när hagen inte används. Hagarna på 366 och 488 cm har en grind som svänger 180 grader och stänger sig själv. Hundgården på 141 × 141 cm är 151 cm hög och har en vridbar hållare med två matskålar som fylls på utifrån.",
      "Välj höjd efter hunden, eftersom en hund som når överkanten med framtassarna tar sig över förr eller senare. Valphagen på 91 cm är gjord för hundar med en mankhöjd upp till 46 cm. Hundhagen i metall med tak har ett tak av Oxfordväv och nät som öppnas med dragkedja, och av de hopfällbara hagarna har den ena, i väv, soltak och myggnät runt om och den andra nätfönster, två dörrar och en topplucka.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur hög valphage behöver jag?",
        a: "Hagen ska vara så hög att hunden inte når överkanten med framtassarna. Valphagarna och hundhagarna i metall är 60 till 91 cm höga och hundgården med tak 151 cm, och i de flesta beskrivningar står vilken mankhöjd hagen är gjord för, till exempel upp till 46 cm för valphagen på 91 cm.",
      },
      {
        q: "Kan hagen stå utomhus?",
        a: "Ja, flera är gjorda för både inne och ute. Till dem ingår markpinnar eller markkrokar som förankrar hagen i gräsmattan, så att den varken glider eller lyfter när hunden trycker mot sidan.",
      },
      {
        q: "Passar hagen för andra djur än hund?",
        a: "Några gör det. Hundhagen i metall med tak passar också katt, kanin och marsvin, flera metallhagar fungerar för kanin och marsvin, och de hopfällbara hagarna är gjorda för både hund och katt.",
      },
    ],
  },

  varmeflaktar: {
    intro: [
      "En värmefläkt ger snabb värme där elementen inte räcker: i hallen, i ett kallt sovrum eller i hemmakontoret. Här samlar vi värmefläktar som sitter på väggen och tornmodeller som står på golvet, alla med termostat och överhettningsskydd och de flesta med timer. Här finns också ett elelement på 1500 W för vägg eller golv, som styrs med en app via wifi.",
      "Värmefläktarna ger 2000 W, och de två tornen på 73 cm ger 2200 W. Du väljer mellan flera effektlägen, till exempel 1000 eller 2000 W, och fläkten sveper fram och tillbaka så att värmen sprids i rummet. De flesta har ett värmeelement av keramik och styrs med fjärrkontroll.",
      "Flera väggmodeller har veckotimer, så att värmen går på när du behöver den, och fönstervakt som stänger av när du vädrar. Flera av tornmodellerna har vältskydd som bryter strömmen om de välter. Kapslingsklassen står i varje produktbeskrivning, och den avgör var värmefläkten får sitta.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Får värmefläkten sitta i badrummet?",
        a: "Det beror på modell och placering. Kapslingsklassen står i varje produktbeskrivning, och i badrummet finns regler för hur nära dusch och badkar en elapparat får sitta. Fråga en elektriker om du är osäker.",
      },
      {
        q: "Vad gör fönstervakten?",
        a: "Den stänger av värmen automatiskt när du vädrar, så att du inte värmer upp luften som går ut genom fönstret.",
      },
      {
        q: "Hur stort rum värmer en värmefläkt?",
        a: "Det står per modell. Väggmodellen på 50 cm anges för 20 till 25 kvadratmeter.",
      },
    ],
  },


  "vattenkokare-brodrostar": {
    intro: [
      "Här hittar du vattenkokare, brödrostar och frukostset där vattenkokaren och brödrosten har samma färg och form. Seten finns i bland annat svart, grått, gräddvitt, rosa och rostfritt, och flera har bikakemönster eller vågmönster.",
      "De flesta vattenkokarna rymmer 1,7 liter, och i några frukostset rymmer kokaren 1,5 liter. Flera har temperaturval, till exempel mellan 40 och 100 °C, och flera håller vattnet varmt i upp till två eller tre timmar. Det passar till te, som ofta ska ha lägre temperatur än kokande vatten.",
      "Brödrostarna tar två eller fyra skivor, de flesta har sju rostlägen, och ett set har också en äggkokare för sex ägg.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket rymmer vattenkokarna?",
        a: "De flesta rymmer 1,7 liter, och kokaren i några frukostset rymmer 1,5 liter. Volymen står vid varje produkt, och på flera ska det vara minst 500 ml i kannan när den slås på.",
      },
      {
        q: "Varför välja temperaturval?",
        a: "Grönt och vitt te blir bäst under kokpunkten, medan svart te vill ha kokande vatten. Med temperaturval stannar kokaren vid den temperatur du valt.",
      },
      {
        q: "Vad ingår i ett frukostset?",
        a: "En vattenkokare och en brödrost i samma utförande. Ett set har dessutom en äggkokare.",
      },
    ],
  },

  "vaxthus-odling": {
    intro: [
      "Växthus & Odling samlar det du behöver runt odlingen: drivbänkar, växthusplast, ersättningsdukar, värmare, växtlampor och spaljéer. Växthusen har också egna sidor. Under Växthus ligger miniväxthus, väggväxthus och växthus i aluminium, och under Tunnelväxthus ligger foliehus och odlingstunnlar.",
      "En drivbänk är en låg låda med genomskinligt lock som fångar solvärmen. Ställ den i sol och lä med den låga sidan mot söder, så kommer mer ljus in tidigt på våren. Locket ska gå att ställa på glänt, för det är oftare värmen än kylan som skadar de tidiga plantorna.",
      "Har duken på växthuset gått sönder räcker det ofta att byta den. Mät ramens längd, bredd och höjd och jämför med måtten på ersättningsduken. Växthusplast på rulle klipper du till själv och fäster med klämmor eller lister. Skivor av polykarbonat, som också kallas kanalplast, skär du till för tak och väggar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är en drivbänk?",
        a: "En låg låda med genomskinligt lock, där du sår och drar upp plantor tidigt på våren innan de planteras ut. Den skyddar mot nattkyla och fåglar. En drivbänk utan botten ställs direkt på jorden, och en drivbänk på ben ger en bekvämare arbetshöjd.",
      },
      {
        q: "När kan jag börja så i en drivbänk?",
        a: "När jorden har tinat, ofta i mars eller april beroende på var i landet du bor. Börja med sallat, rädisor och spenat. Öppna locket soliga dagar och stäng det till kvällen. Vänj plantorna vid luften utanför innan de flyttar ut, genom att ha locket öppet längre för varje dag.",
      },
      {
        q: "Vilken ersättningsduk passar mitt växthus?",
        a: "Mät stommens längd, bredd och höjd, och jämför med måtten i beskrivningen. Duken är sydd för en viss form, så en duk till ett välvt tak passar inte på ett sadeltak. Stommen ingår inte. Stämmer inget mått kan du klippa till växthusplast på rulle i stället.",
      },
      {
        q: "Hur håller jag växthuset frostfritt?",
        a: "Täta springor först. Ställ sedan en växthusvärmare på ett plant underlag med fri luft runt om, en bra bit från duk och plast. Välj en som tål fukt, till exempel med kapslingsklass IPX4, och läs i bruksanvisningen hur den får användas.",
      },
    ],
  },

  "vedstall-vedbodar": {
    intro: [
      "Här hittar du vedställ för brasveden vid kaminen, större vedställ med vattentätt överdrag och vedförråd för trädgården. I ett vedställ ligger veden på en ram i stället för direkt på golvet eller marken, vilket skyddar den mot fukt underifrån, och flera är gjorda för både inne och ute.",
      "De flesta vedställ i svart stål bär 100 kg. De stora ställen med överdrag rymmer 0,33 eller 0,6 m³ ved och håller den torr, och det mindre av dem har en bärväska i canvas. Flera vedställ levereras med eldstadsverktyg, till exempel skyffel, eldgaffel, tång och borste på krokar längs sidan.",
      "Vedboden är av galvaniserat stål med lutande tak och upphöjd botten för luftcirkulation, och den finns 150 och 213 cm bred med 0,77 respektive 1,12 m² golvyta. Redskapsskåpet i trä med vedförråd har ett skåp för redskapen och ett vedförråd som är öppet framtill och bär 50 kg ved.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan vedstället stå ute?",
        a: "Flera kan det. Vedstället på 60 × 100 cm och det smala på 40 × 100 cm är gjorda för både inne och ute, och de stora ställen har ett vattentätt överdrag. Vedboden och redskapsskåpet med vedförråd har lutande tak.",
      },
      {
        q: "Hur mycket ved rymmer ett vedställ?",
        a: "De stora ställen med överdrag rymmer 0,33 och 0,6 m³ ved. För de andra står måtten och hur mycket de bär, oftast 100 kg.",
      },
      {
        q: "Ingår eldstadsverktyg?",
        a: "Till några vedställ, ja: skyffel, eldgaffel, tång och borste som hänger på krokar. Vad som ingår står i produktnamnet eller beskrivningen.",
      },
    ],
  },

  // ── Möbler (2026-09-23) ──────────────────────────────────────────────────
  "verktygsvagnar-verktygslador": {
    intro: [
      "En verktygsvagn samlar verktygen på ett ställe och rullar dit du jobbar, i garaget, verkstaden eller förrådet. Här samlar vi verktygsvagnar med lådor, verkstadsvagnar med öppna plan, verktygsskåp på hjul och för väggen, verktygslådor att ställa på vagnen eller bänken och en låsbar låda för lastbilsflak.",
      "Vagnarna är av pulverlackerat stål och har upp till 16 lådor. I många modeller löper lådorna på kullagerskenor, och flera har inlägg i lådorna som skyddar verktygen. De flesta vagnar och skåp går att låsa, och på de flesta vagnar går två av hjulen att låsa, så att vagnen står still när du arbetar.",
      "Bärigheten står per modell och går upp till 150 kg på vagnarna. Några har en arbetsyta på toppen, en av dem utdragbar från 70 till 130 cm, och verktygsskåpen med hålplatta ger plats för det som ska hänga synligt.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Går lådorna att låsa?",
        a: "På de flesta modeller, ja. Vagnarna har nyckellås eller cylinderlås, och verktygslådorna har nyckellås eller öglor för hänglås. Vilket lås det är står i produktbeskrivningen.",
      },
      {
        q: "Hur mycket bär en verktygsvagn?",
        a: "Upp till 150 kg, beroende på modell. Maxlasten per låda och per plan är lägre och står i produktbeskrivningen.",
      },
      {
        q: "Behöver vagnen monteras?",
        a: "Ja, de flesta levereras omonterade. Skruva ihop stommen på ett plant golv och montera hjulen sist.",
      },
    ],
  },

  "vinstall-vinkylar": {
    intro: [
      "Här hittar du vinställ, vinhyllor och vinkylar: stapelbara vinställ i metall och bambu, vinställ för väggen i svart stålrör, en vinhylla med glashållare och köksmöbler med inbyggt vinställ, som ett köksskåp, en köksvagn, en köksö och ett barbord.",
      "Vinställen tar från sex flaskor på väggen till 72 flaskor i stället i bambu, som staplas i moduler och monteras på ungefär fem minuter utan verktyg. Vinhyllan på 148 cm har plats för 12 flaskor och 9 glas.",
      "Vinkylarna rymmer 12, 16, 18 eller 20 flaskor på 75 cl. Tre av dem ställs mellan 5 och 18 °C och den för 12 flaskor mellan 8 och 18 °C. Vinkylen för 12 flaskor är 26,5 cm bred, och den för 16 flaskor är 56,5 cm hög och får plats under en bänk.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken temperatur ska vin förvaras i?",
        a: "För lagring brukar en jämn temperatur runt 10 till 14 °C rekommenderas, och det viktigaste är att den inte svänger. Vinkylarna här ställs mellan 5 eller 8 och 18 °C, så samma kyl kan både lagra vin och hålla vitt vin kallt.",
      },
      {
        q: "Hur mycket el drar en vinkyl?",
        a: "Det står i beskrivningen. Vinkylarna här drar 75 till 133 kWh om året. Den för 12 flaskor har energiklass E, och de tre andra har energiklass G.",
      },
      {
        q: "Hur mycket bär ett vinställ?",
        a: "Vinstället i bambu för 16 flaskor bär 75 kg och det i metall för 16 flaskor 32 kg. I köksvagnen tar varje vinfack 3 kg, vilket räcker för en vanlig flaska.",
      },
    ],
  },

  kontorsstolar: {
    intro: [
      "Här finns kontorsstolar för hemmakontoret och arbetsplatsen: stolar med nätrygg och nackstöd, stoppade stolar i linnelook, bouclé och konstläder, chefsstolar med utdragbart fotstöd och kontorsstolar med massage och värme. För den som vill variera sittställningen finns ritstolar med fotring för höga bänkar. Rullpallar, sadelpallar och sadelstolar har en egen sida, Arbetsstolar & sadelstolar. Knästolar har en egen kategori.",
      "Börja med sitthöjden. Kontorsstolarna ställs med gaslyft, och spannet börjar på 40 cm på de lägre modellerna, så jämför med bordshöjden och med att fötterna når golvet. Ritstolarna går upp till 87 cm och har en fotring som flyttas i höjd, till exempel mellan 18 och 46 cm, så att fötterna har stöd vid ett ståbord.",
      "De flesta stolar bär 120 kg, och flera är byggda för 135 till 220 kg. Titta då också på sitsen: stolen som bär 220 kg har en sits på 62 × 56 cm, medan de flesta kontorsstolar ligger runt 50 × 46 cm. För den som är kortare finns en liten skrivbordsstol med nätrygg, gjord för upp till 170 cm.",
      "På stolarna med fotstöd fälls ryggen till mellan 135 och 160°, och en av dem blir då 173 cm lång. Massagestolarna har upp till sju vibrationspunkter med fjärrkontroll, och flera har värme i ländryggen.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken sitthöjd behöver jag?",
        a: "Sitt med fötterna i golvet och knäna i ungefär rät vinkel, med armbågarna i höjd med skrivbordsskivan. Jämför sitthöjdens spann med ditt bord: vid ett vanligt skrivbord räcker en kontorsstol, vid ett ståbord eller en hög bänk behövs en ritstol med fotring. Ritstolarna går upp till 87 cm.",
      },
      {
        q: "Vad är skillnaden mellan vippfunktion och fällbar rygg?",
        a: "Vippfunktionen är ett fjädrande bakåtläge som du gungar i medan du sitter. En fällbar rygg låses i en vinkel, antingen steglöst eller i fasta lägen som 105°, 120° och 135°. På en del stolar går vippfunktionen och liggläget inte att använda samtidigt.",
      },
    ],
  },

  fatoljer: {
    intro: [
      "Här finns fåtöljer att luta sig bakåt, gunga eller bara sitta bra i: reclinerfåtöljer och tv-fåtöljer med fotstöd, gungstolar, vilstolar i böjd björk, golvfåtöljer, loungefåtöljer och fåtöljer med lös fotpall. Hit hör också fåtöljer med motor för uppresning och massage, och barnfåtöljer för 3–5 år.",
      "På en reclinerfåtölj fälls ryggen bakåt, ofta till 135° och på biofåtöljen med fjäderkärna ända till 160°, medan fotstödet fälls ut ur framkanten. Räkna med golvytan: tv-fåtöljen som är 96 cm djup upprätt blir 165 cm djup tillbakalutad, och ryggen behöver 30 till 80 cm fritt mot väggen beroende på modell. Många snurrar 360°, och några gungar också när ryggen står upprätt.",
      "Gungstolarna finns i manchester, chenille, teddy och linnelook, flera på medar i böjd bok, och bär 120 till 150 kg. Ställ en gungstol med minst 20 cm fritt bakom, så att medarna kan rulla. Vilstolarna har ram i böjd björk och ett fotstöd i fem lägen, och golvfåtöljen på tygklädd sockel har 37 cm sitthöjd och vrider ett helt varv.",
      "Uppresningsfåtöljerna lyfter och tippar sitsen framåt med en knapptryckning, de flesta 45° och en 60°, så att du nästan står när du reser dig, och en av dem bär 200 kg. Massagefåtöljerna har upp till tio massagepunkter och styrs med fjärrkontroll. Fler modeller finns på sidorna Gungstolar, Uppresningsfåtöljer, Snurrfåtöljer, Öronlappsfåtöljer, Bäddfåtöljer och Massagestolar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket plats tar en reclinerfåtölj?",
        a: "Mer än den gör upprätt. Tv-fåtöljen som är 96 cm djup upprätt blir 165 cm djup med ryggen fälld och fotstödet ute, och biofåtöljen går från 86 till 161 cm. Ryggen behöver dessutom 30 till 80 cm fritt mot väggen, så mät från väggen och fram.",
      },
      {
        q: "Vad är en uppresningsfåtölj?",
        a: "En fåtölj med elmotor som lyfter och tippar sitsen framåt, så att det blir lättare att resa sig. Samma fjärrkontroll fäller ryggen bakåt till liggläge. Den passar den som är äldre eller återhämtar sig efter en skada.",
      },
      {
        q: "Kan man gunga med ryggen fälld bakåt?",
        a: "Nej, fäll upp ryggen först och gunga sedan. Med ryggen fälld ligger tyngden längre bak än gungningen är gjord för.",
      },
    ],
  },

  "soffor-baddsoffor": {
    intro: [
      "Här finns soffor för vardagsrummet och gästrummet: tvåsitssoffor för små rum, raka tresitssoffor, hörnsoffor med vändbar schäslong, modulsoffor i U-form, bäddsoffor och golvsoffor som blir säng, reclinersoffor och djupa schäslonger. Klädslarna är manchester, chenille, linnelook, sammet, sherpafleece och konstläder.",
      "Tvåsitssofforna börjar på 110 cm i bredd och passar i en etta, ett sovrum eller en hall. Tresitssofforna är upp till 260 cm breda, och modulsofforna i U-form 294 till 369 cm. Hörnsofforna har en schäslong som monteras på höger eller vänster sida, och på flera finns förvaring under schäslongen eller i ottomanen.",
      "Bäddsofforna fälls ut på olika sätt: sitsen dras fram på hjul och ryggen fälls ner, eller så viks moduler och dynor ut till en liggyta. Bäddarna går från 160 × 93 cm, som räcker för en, till 188 × 140 cm och mer, och modulsoffan på 369 cm blir en liggyta på 248 × 187 cm. Titta också på längden: en bädd på 190 cm räcker för en gäst som är 185 cm lång.",
      "En vanlig soffdyna är 15 till 20 cm tjock, men de ramlösa sofforna har sittdynor på upp till 42 cm, och flera av dem kräver ingen montering. På reclinersoffan lutas varje sits för sig, upp till 145°. Tresitssofforna bär 240 till 450 kg.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor blir bädden i en bäddsoffa?",
        a: "Det varierar, så jämför med en säng. En bädd på 160 × 93 cm är gjord för en person, medan 140 cm bredd räcker för två, som bäddsoffan med en bädd på 188 × 140 cm. Längden spelar lika stor roll, för är du längre än bädden hamnar fötterna utanför.",
      },
      {
        q: "Går schäslongen att flytta till andra sidan?",
        a: "På hörnsofforna med vändbar schäslong monteras den på höger eller vänster sida, och på flera går den att flytta senare. På hörnsoffan med lös schäslongmodul står modulen intill soffan och kan dras undan helt.",
      },
      {
        q: "Får soffan plats genom dörren?",
        a: "Mät dörröppningar, trapphus och hiss på vägen in, inte bara väggen där soffan ska stå. Flera soffor levereras i två kartonger, och den böjda soffan på 260 cm kommer komprimerad och behöver inte monteras.",
      },
    ],
  },

  "matbord-stolar": {
    intro: [
      "Här finns det som behövs runt matbordet: matbord i trä och glas, runda köksbord för två, klaffbord och utdragbara bord som växer när gästerna kommer, matstolar i 2- och 4-pack, fällstolar, matbänkar, stapelbara pallar och barstolar till köksön. Färdiga set med bord och stolar finns på sidorna Matgrupper och Barbord.",
      "Räkna med 55 till 60 cm bordskant per kuvert. De runda borden går från Ø70 cm, som är ett bord för två, till Ø120 cm för fyra. De utdragbara borden går från 120 till 200 cm, och på flera förvaras iläggsskivan under bordsskivan. Klaffborden står mot väggen när de inte används, och ett av dem är 23 cm djupt hopfällt men tar sex personer utfällt.",
      "Matstolarna har en sitthöjd på 45 till 50,5 cm och bär oftast 120 kg. Fällstolarna är 9 cm tjocka hopfällda, och matbänken i massiv furu på 150 cm har plats för tre och bär 330 kg. Barstolarna ska passa en annan höjd: en köksö ligger oftast på 90 till 92 cm, och de höj- och sänkbara barstolarna ställs med gaslyft, till exempel mellan 59 och 79 cm, så att samma stol passar både köksö och barbord.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur många får plats vid bordet?",
        a: "Räkna med 55 till 60 cm bordskant per kuvert. Ett runt bord på Ø70 cm är gjort för två, ett på Ø120 cm ger fyra gott om plats, och de utdragbara borden tar sex till åtta när de är utdragna. Ett klaffbord ger fler platser för varje klaff som fälls upp.",
      },
      {
        q: "Vilken sitthöjd ska barstolen ha?",
        a: "Mellan sitsen och bänkskivans undersida bör det vara drygt två decimeter, så en stol med 67 cm sitthöjd passar en köksö på 90 till 92 cm. Barstolen med 60,2 cm sitthöjd är gjord för bord på 89 till 99 cm, och till en bardisk på 105 till 110 cm behövs en högre stol. De höj- och sänkbara barstolarna täcker båda, till exempel från 62 till 83 cm.",
      },
      {
        q: "Säljs matstolarna styckvis?",
        a: "De flesta matstolar säljs i 2- eller 4-pack, och antalet står i produktnamnet. Priset gäller hela förpackningen.",
      },
    ],
  },

  skrivbord: {
    intro: [
      "Här finns skrivbord för hemmakontoret, läxorna och spelhörnan: elektriska höj- och sänkbara skrivbord, ståbord på hjul, fällbara skrivbord och väggskrivbord för små rum, raka skrivbord med lådor och hyllor, gamingbord med LED och eluttag och ett barnskrivbord som växer med barnet. Fler bord i L-form finns på sidan Hörnskrivbord.",
      "De elektriska skrivborden har skivor från 120 × 60 till 140 × 70 cm och går mellan 72 och 116 eller 118 cm. Panelen sparar tre eller fyra höjder, och borden bär 70 kg. Har du redan en skiva finns ett stativ med dubbelmotor för skivor som är 120 till 200 cm breda.",
      "Ståborden på hjul höjs med gaslyft utan sladd, till exempel mellan 71 och 107 cm, och på ett av dem lutar skivan upp till 90° och blir ett läsställ. De hopfällbara skrivborden viks ihop till 9,5 cm, och ett annat blir en 30 cm djup bokhylla när skivan fälls ner. Väggskrivbordet sitter som ett väggskåp på 60 × 16 cm tills du fäller ned skivan.",
      "Gamingborden har LED, eluttag och skärmhylla, och det L-formade på 165 cm bär 120 kg. För en lång rak arbetsyta finns skrivbord på 180 och 200 cm, och skrivbordet med två klaffar går från 100 till 170 cm. Barnskrivbordet höjs mellan 53 och 71 cm och har en skiva som lutar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken höjd ska ett skrivbord ha?",
        a: "Underarmarna ska vila vågrätt på skivan med axlarna avslappnade, både när du sitter och när du står. De fasta skrivborden är 71,5 till 76 cm höga, och ett elektriskt bord som går mellan 72 och 116 cm täcker både sittande och stående arbetshöjd för de flesta.",
      },
      {
        q: "Vad betyder minnesfunktion?",
        a: "Panelen sparar förinställda höjder, till exempel din sitt- och ståhöjd, så att bordet åker till rätt läge med en knapptryckning. De elektriska skrivborden sparar tre eller fyra höjder. Kollisionsskyddet stoppar rörelsen om något kommer i vägen.",
      },
      {
        q: "Får ett skrivbord plats i ett litet rum?",
        a: "Ja, välj ett fällbart skrivbord eller ett på hjul. De hopfällbara viks till 9,5 cm och ställs undan, väggskrivbordet sitter som ett väggskåp på 60 × 16 cm, och det elektriska skrivbordet på 120 × 60 cm är gjort för rum där ett fullstort bord inte får plats.",
      },
    ],
  },

  "soffbord-smabord": {
    intro: [
      "Här finns de mindre borden till vardagsrummet, hallen och sovrummet: soffbord med förvaring, lyftbar eller skjutbar skiva och LED, satsbord i glas, marmorlook och trä, runda brickbord, bord i C-form på hjul, konsolbord för hallen och sängbord att ställa på golvet eller hänga på väggen.",
      "På de lyftbara soffborden lyfts skivan med en dämpad mekanism, på flera 14 cm, så att den hamnar i bekväm höjd för laptopen eller middagen i soffan, och under skivan finns dolda fack för filtar och fjärrkontroller. På andra glider skivan isär eller ut på metallskenor. Soffborden med LED har en ljuslist i flera färger som styrs med fjärrkontroll.",
      "Satsborden är två eller tre bord där de mindre skjuts in under det största, till exempel Ø70 och Ø54 cm i glas och svart stål, eller tre bord från 34 till 45 cm i trämönster. Borden i C-form på hjul har foten på ena sidan och rullas in under soffan eller sängen, och ett av dem ställs mellan 68 och 78 cm i höjd.",
      "Konsolborden är 24 till 30 cm djupa och gjorda för hallen eller bakom soffan, och ett av dem dras ut från 48 till 240 cm och blir ett matbord för åtta. Bland sängborden finns vägghängda modeller som lämnar golvet fritt, smala sängbord på 25 cm och sängbord med eluttag och USB-C.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur fungerar ett lyftbart soffbord?",
        a: "Skivan lyfts upp och fram, på flera modeller 14 cm, så att den hamnar i bekväm höjd för dator eller middag i soffan. Soffbordet i vit högglans går från 40 till 54,5 cm med en gaslyft som bär 30 kg. Under skivan finns ett dolt förvaringsfack.",
      },
      {
        q: "Vilken höjd ska soffbordet ha?",
        a: "Ett soffbord sitter bäst ungefär i höjd med soffans sits eller något lägre. Flera av soffborden är 42 till 45 cm höga, och de lyftbara går att höja när du äter eller arbetar.",
      },
      {
        q: "Vad är ett satsbord?",
        a: "Två eller tre bord i olika storlek och höjd, där de mindre skjuts in under det största när de inte används. Ihopskjutna tar de ett bords golvyta, och isärdragna blir de extra avställningsytor vid soffan eller fåtöljerna.",
      },
    ],
  },

  "sangar-sovrum": {
    intro: [
      "Här finns det som hör sovrummet till: sängramar i furu och metall, stoppade sängramar med ställbar gavel, en sängram med lådor, en lös sänggavel, madrasser, sängbänkar och förvaringsbänkar för fotändan och extrasängar som fälls ihop när gästerna har åkt. Nattduksbord har en egen sida.",
      "Sängramarna finns för madrasser från 90 × 190 till 160 × 200 cm, och ramen ska ha exakt madrassens mått. På metallramarna är det upp till 31,6 cm fritt under sängen, så att lådor och korgar får plats, och sängramen i furu med två lådor på hjul har förvaringen inbyggd. Maxlasten går från 120 kg på sängramen i furu till 300 kg på de stoppade sängramarna.",
      "De stoppade sängramarna i 140 × 200 cm har en gavel som ställs i höjd, till exempel mellan 110 och 115 cm för madrasser som är 25 till 30 cm tjocka. Sänggaveln i grå sammet för 135 och 140 cm breda sängar ställs i tre höjder: 106, 116 och 126 cm.",
      "Sängbänkarna är 80 till 138 cm långa, och på många är sitsen ett lock med förvaring under, till exempel 65 liter i bänken i teddyfleece. Extrasängen på 80 × 200 cm har en madrass på 10 cm, bär 150 kg och rullas undan hopfälld, och gästsängen 4-i-1 blir säng, vilfåtölj, fåtölj eller pall. Madrassen på 140 × 200 cm är 20 cm hög med 4 cm gelmemoryskum överst.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Ingår madrass i sängramen?",
        a: "Nej, sängramarna säljs utan madrass, men här finns madrasser i 90 × 200 och 140 × 200 cm. Välj en madrass i exakt samma mått som ramen. Extrasängen och den hopfällbara sängen levereras med madrass.",
      },
      {
        q: "Behöver jag en resårbotten?",
        a: "Inte till ramarna med ribbor. På de stoppade sängramarna ligger madrassen direkt på 12 ribbor av plywood, och flera metallramar har ribbor i metall. Gaveln ska sitta rätt i förhållande till madrassen, och därför går den att ställa i höjd på flera modeller.",
      },
      {
        q: "Hur mycket förvaring får jag under sängen?",
        a: "Det beror på ramen. Metallramarna har upp till 31,6 cm fritt under, fururamen med spjälgavel 23 cm och de stoppade ramarna 15 cm. Sängramen i furu med lådor har två lådor på hjul som är 86 × 42 × 12,5 cm invändigt.",
      },
    ],
  },

  rumsavdelare: {
    intro: [
      "En rumsavdelare skärmar av en del av rummet utan att du behöver bygga något: en arbetshörna i vardagsrummet, en avskild sovplats i en etta eller en skärm framför det som inte ska synas. Här finns vikbara skärmväggar med tre till åtta paneler i bambuväv, flätad bambu, polypropenväv på tallram, pappersrep och tyg, och en konstgjord bambu i avlång kruka som blir en grön vägg när flera står i rad.",
      "Bredden räknas utfälld i rak linje och går från 120 till 320 cm. Panelerna är oftast 40 eller 45 cm breda, så antalet paneler avgör bredden: fyra paneler på 40 cm täcker 160 cm och åtta täcker 320 cm. Höjden är 170 till 182 cm, så sittande ser man inte över kanten.",
      "De flesta skärmar kommer färdigmonterade, och du viker bara ut dem. Flätningen och väven bryter blicken men släpper igenom ljus, och på flera är ovankanten svängd i en båge över varje panel. Skärmen i furu har vit tygfyllning bakom ett galler av smala trälister, och den i svart polyester har tre paneler på 84 cm, står på egna bågformade fötter och skruvas ihop.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Står en rumsavdelare stadigt utan att fästas?",
        a: "Ja, en vikskärm bär sig själv på formen. Utvikt i en mjuk sicksack står den stadigt, gärna med ena änden mot en vägg, men rakt utdragen har den inget stöd i sidled. Den är en avskärmning och ska inte användas för att stänga inne barn eller djur.",
      },
      {
        q: "Släpper rumsavdelaren igenom ljus?",
        a: "Ja, de flätade och vävda panelerna bryter blicken men släpper igenom ljus, så i motljus anas konturer. De skymmer insyn men mörklägger inte. Skärmen i vävt pappersrep är dessutom öppen upptill och nedtill, så att luften cirkulerar.",
      },
      {
        q: "Hur bred rumsavdelare behöver jag?",
        a: "Utgå från ytan du vill skärma av och lägg till lite, eftersom skärmen blir kortare när den står i vinkel. Fyra paneler täcker 160 till 180 cm i rak linje, och för en längre sträcka finns sex paneler på 240 cm och åtta på 320 cm. Hopfälld är skärmen i furu bara 40 cm bred.",
      },
    ],
  },

  "bil-slap": {
    intro: [
      "Här samlar vi utrustning för släpet, bilen, traktorn och motorcykeln. Till lasten finns spännband, kätting med spännare och skenor att fästa remmar i. Till kopplingen finns dragkrokar, dragkrokslås och trepunktsfästen, och till släpet lådor, ramper, flyttare och hjulklossar. Här finns också kranar till flaket, dieselvärmare och starthjälp.",
      "Lasten ska sitta fast även när du bromsar hårt eller väjer. Räkna ihop bandens tillåtna arbetslast, skydda dem mot vassa kanter och dra åt igen efter en stunds körning. Till maskiner och tunga fordon används kätting med spännare i stället för band.",
      "Ett dragkrokslås gör det svårare att ta släpet. Mät kulkopplingen innan du väljer. I Sverige är dragkulan 50 mm, medan amerikanska kopplingar anges i tum.",
      "Domkrafter, takräcken, vinschar och dieselvärmare har fått egna sidor med större urval. De ligger i samma avdelning, Bil & Garage.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilket dragkrokslås passar mitt släp?",
        a: "Mät kulkopplingen och jämför med måtten i beskrivningen. Ett lås med stift går genom kopplingens handtag, och ett lås med bygel täcker själva kulskålen. Låset ska tas bort innan du kopplar släpet till bilen.",
      },
      {
        q: "Hur många spännband behöver jag?",
        a: "Så många att arbetslasten tillsammans räcker för lasten med god marginal, och aldrig färre än två. En hög eller rund last behöver fler. Transportstyrelsen har tabeller för hur last ska säkras.",
      },
      {
        q: "Vad är en släpvagnsflyttare?",
        a: "En kärra med dragkula som lyfter släpets koppling, så att du kan rulla släpet för hand på gården. Kontrollera att den klarar släpets vikt och trycket på kulan, och använd den på plant underlag.",
      },
    ],
  },
  bollsport: {
    intro: [
      "Här samlar vi utrustning för bollspel på gräsmattan, uppfarten och i källaren: fotbollsmål, studsnät och returnät, basketkorgar för vägg, basketställ, ett basketspel med två korgar och en bollretur till basketkorgen, ett volleybollnät med stolpar, nät och racketar för badminton och pickleball, tennisbollsvagnar och träningsnät för baseboll.",
      "Fotbollsmålen finns från hopfällbara minimål på 90 × 36 × 60 cm (bredd × djup × höjd) och pop-up-mål som reser sig själva ur väskan, till mål på 240 × 160 och 300 × 200 cm för villatomten. Flera av de större har ramrör klädda i skum under ett PVC-överdrag, och de förankras med markpinnar. Flera studsnät och returnät har ställbar vinkel, och ett studsnät är dubbelsidigt, så två spelare kan träna skott och mottagning samtidigt.",
      "Basketkorgarna för vägg har en genomskinlig ryggplatta på 110 × 70 eller 113 × 73 cm och en ring på Ø45 cm, och en av dem har en fjädrande ring som ger efter vid en dunk. Det finns också en ring på Ø46 cm med nät som sätts direkt på väggen. Basketställen skiljer sig mest i korghöjd: från ett ställ med darttavla för barn, där korgen sitter mellan 97,5 och 148 cm, till ställ för vuxna som ställs upp till 3,05 m, samma höjd som på en riktig basketplan. Foten fylls med vatten eller sand, och de flesta står på hjul. Volleybollnätet ställs i tre höjder, från 2,26 m för damer till 2,44 m för herrar, och tennisbollsvagnarna rymmer från 120 till 200 bollar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilket fotbollsmål passar i trädgården?",
        a: "Mät gräsmattan först och lämna plats bakom målet. Minimålen på 90 × 36 × 60 cm och pop-up-målen är träningsmål som viks ihop, och målen på 240 × 160 och 300 × 200 cm passar en villatomt. Förankra målet med de medföljande markpinnarna, så att det inte välter när någon hänger i ribban.",
      },
      {
        q: "Basketkorg på väggen eller ett flyttbart ställ?",
        a: "En korg på väggen tar ingen markyta men kräver en stadig vägg av betong, tegel eller trä. Ett ställ på hjul rullas dit där ni spelar, och korghöjden ställs efter spelarna: ställen för barn och ungdomar har lägre korg, och ställen för vuxna går upp till 3,05 m. Fyll foten med vatten eller sand, eftersom en tyngre fot gör att stället står stilla.",
      },
      {
        q: "Går volleybollnätet att ställa i rätt höjd?",
        a: "Ja, nätet har tre lägen: cirka 2,26 m för damer, 2,38 m för mixat spel och 2,44 m för herrar. Stolparna är av stål och kopplas ihop utan verktyg, och allt packas i en bärväska.",
      },
    ],
  },
  "elbilsladdning-solenergi": {
    intro: [
      "Här samlar vi det som laddar bilen och det som ger egen el: portabla elbilsladdare och en laddkabel med Typ 2-kontakt, solpaneler för husbil, båt och fritidshus, en hopfällbar solpanel för mobilen och en hybridväxelriktare för ett eget elsystem.",
      "De portabla laddarna ansluts till ett vanligt jordat vägguttag och laddar med upp till 3,7 kW. Laddströmmen ställs mellan 6 och 16 A, så att du kan anpassa den efter uttaget, och den ena har en timer på 1–12 timmar för laddning på natten. Laddkabeln har Typ 2 i båda ändar och är till för laddbox och publika laddstolpar, med upp till 22 kW trefas. Kablarna är 5 eller 7,5 m långa, och alla tre tål väder enligt IP65 eller IP66.",
      "Den stela solpanelen är gjord för 12V-batterisystem och finns från 100 till 260 W, och laddningsregulatorn beställs som egen artikel. Den hopfällbara panelen ger 20 W via USB och räcker till telefon, powerbank eller GPS. Hybridväxelriktaren på 5–12 kW samlar solcellsregulator, växelriktare och batteriladdare i en enhet för fritidshus, verkstad eller gård.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan jag ladda elbilen i ett vanligt vägguttag?",
        a: "Ja, med de portabla laddarna, som har stickpropp för jordat vägguttag och Typ 2-kontakt mot bilen. Sänk laddströmmen om uttaget är gammalt eller delar säkring med annat, eftersom strömmen går att ställa mellan 6 och 16 A. Laddkabeln med Typ 2 i båda ändar behöver däremot en laddbox eller en laddstolpe.",
      },
      {
        q: "Vilken solpanel passar husbilen eller båten?",
        a: "Den stela monokristallina panelen är gjord för 12V-batterisystem och finns från 100 till 260 W, med fästen och kablar. Välj effekt efter förbrukningen och ytan på taket, och beställ en PWM-laddningsregulator på 10, 20 eller 60 A som egen artikel.",
      },
      {
        q: "Kan jag sälja el med hybridväxelriktaren?",
        a: "Nej, den är fristående och kan inte mata ut överskott på elnätet. Den är gjord för att försörja ett eget elsystem och arbetar mot en batteribank på 24 eller 48 V, eller direkt på sol och nät utan batteri.",
      },
    ],
  },
  gamingstolar: {
    intro: [
      "En gamingstol har hög rygg, går att luta långt bakåt och har ett fotstöd för pauserna, så att du sitter rakt när du spelar och kan vila mellan passen. Här finns stolar i klassisk racingform i svart och rött eller rosa och vitt, och stolar med kattöron eller kaninöron. Alla snurrar och rullar på hjul, och de flesta har en nackkudde och en ländkudde som går att ta av.",
      "På de flesta fälls ryggen bakåt till 135 grader, och på flera följer armstöden med så att armarna behåller sin vinkel. Stolen i svart och rött går till 170 grader, vilket är i praktiken plant. Fotstödet fälls ned framåt på racingstolen i rosa och vitt och dras ut under sitsen på de andra, så att det inte tar plats när du sitter upp.",
      "Välj efter sitthöjd och sits. Höjden ställs mellan 44 och 55 cm över golvet, och sitsen är från 50 × 48 cm på stolen med kaninöron till 55 × 53 cm på stolen som fälls till 170 grader. Alla bär 120 kg, och de flesta är klädda i konstläder som är lätt att torka av.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur högt ska en gamingstol gå att ställa?",
        a: "Sitsen ska stå så högt att fötterna vilar plant på golvet och knäna är i ungefär rät vinkel. Stolarna här ställs mellan 44 och 55 cm. Stolarna med kattöron och kaninöron går ner till 44 cm och passar den som är kortare.",
      },
      {
        q: "Vad är skillnaden på 135 och 170 graders lutning?",
        a: "Vid 135 grader lutar du dig bakåt för en paus, vid 170 grader ligger du i praktiken ner. Stolen som fälls till 170 grader har ett fotstöd som sitter 38 cm under sitsnivån, alltså i höjd med underbenen när du lutar dig bakåt.",
      },
      {
        q: "Hur mycket bär en gamingstol?",
        a: "Alla stolar här bär 120 kg. Racingstolen i rosa och vitt väger själv 17,6 kg och stolen som fälls till 170 grader väger 22 kg. Båda levereras omonterade.",
      },
    ],
  },
  "garderober-kladstall": {
    intro: [
      "En garderob behöver inte vara inbyggd. Här finns tyggarderober och modulgarderober i plast som ger ett helt hängutrymme där det saknas en fast garderob, en öppen garderob med spegel i trä, ett låsbart klädskåp i svart metall och klädställ, en klädhängare och en väggarderob för hallen.",
      "Tyggarderoberna har ett överdrag i tyg som stängs med dragkedja och rullas upp med kardborreband när du vill ha öppet, och de flesta har en stomme av stålrör. De är från 103 till 212 cm breda och 42,5 till 45 cm djupa. De svarta och mörkgrå på hjul har två hängutrymmen och tio fack, rullar på tio hjul varav fem med broms och bär 50 kg.",
      "Modulgarderoberna byggs av plastpaneler som fogas ihop med kopplingar, så att du kan bygga en låg rad längs väggen eller en smal pelare. De är 111 cm breda och 145 eller 183 cm höga, och de två hängfacken är 105 cm höga. Klädskåpet i metall är 179 cm högt och står på ben med 15 cm fri höjd, och garderoben med spegel är bara 30 cm djup.",
      "För hallen och sovrummet finns klädställ i bambu och vit metall, två av dem på hjul och flera med skohylla, och ett klädställ med tolv krokar och paraplyställ som tar 30,5 × 30,5 cm golv. Klädställningen på hjul ställs från 95 till 170 cm i höjd och från 86 till 160 cm i bredd.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mycket rymmer en tyggarderob?",
        a: "Räkna efter maxlasten, inte bara efter måtten. Tyggarderoberna med två hängutrymmen och tio fack bär 50 kg totalt, och den ljusgrå bär 45 kg, varav 15 kg på hängstången och 5 kg per hyllplan. Fördela tunga plagg så att ingen stång tar all vikt.",
      },
      {
        q: "Hur långa plagg får plats?",
        a: "Titta på det fria hängrummet under stången. Klädstället i vit metall har 133 cm fritt hängrum, och i den svarta tyggarderoben med dragkedjor är det 117 cm från stången ner till hyllan, så en lång rock eller klänning hänger fritt. Modulgarderobernas hängfack är 105 cm höga och passar bättre för skjortor och kavajer.",
      },
      {
        q: "Hur monteras en tyggarderob eller modulgarderob?",
        a: "Tyggarderoberna på hjul monteras utan verktyg med märkta delar. Modulgarderoberna fogas ihop med kopplingar, och en klubba ingår. Klädskåpet i metall och garderoben med spegel har tippskydd, så att de står säkert.",
      },
    ],
  },
  "hobby-musik": {
    intro: [
      "Här samlar vi saker för fritidsintressen: stafflier i bokträ för måleriet, en handpan och tungtrummor för den som vill spela utan noter, metalldetektorer för skattjakt, ett teleskop för nybörjare, en drönare med kamera, en provdocka och primärtyg för tuftning till den som syr och tuftar, och ett ljudkort för livesändning och podd.",
      "Stafflierna är av bokträ och går att fälla ihop. Det mindre har en låda för penslar och tuber och blir upp till 190 cm högt, och golvstaffliet ställs mellan 180 och 235 cm och tar dukar upp till 120 cm. Handpannan är 55 cm i diameter och stämd i D-moll, så att alla tonfält hör till samma skala. Tungtrummorna finns från 6 till 13 tum med 11 till 15 toner, och även där klingar tonerna rent tillsammans.",
      "Metalldetektorerna har en vattentät sökspole enligt IP68, LCD-skärm och teleskopiskt skaft, och den ena viks ihop till en väska. Teleskopet har ett objektiv på 70 mm och två okular för 16 och 40 gångers förstoring. Drönaren väger under 249 g och filmar i 4K, och provdockan ställs mellan 130 och 168 cm.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilket staffli ska jag välja?",
        a: "Utgå från dukarna du målar på. Staffliet med låda tar dukar upp till 92 cm höga och har plats för penslar och tuber, och golvstaffliet tar dukar upp till 120 cm. Båda går att ställa så att du kan måla sittande eller stående, och vinkeln går att justera.",
      },
      {
        q: "Kan man spela handpan utan att kunna noter?",
        a: "Ja. Alla tonfält ligger i samma skala, så två toner som slås samtidigt låter aldrig fel. Du slår med fingertopparna och hittar melodier genom att prova dig fram. Tungtrumman fungerar på samma sätt och kan också spelas med klubbor.",
      },
      {
        q: "Hur djupt söker metalldetektorn?",
        a: "Modellen med fem söklägen söker ner till 20 cm. Sökspolen tål blöt mark och grunt vatten, men kontrollboxen med skärmen ska hållas torr. Ställ skaftet efter din längd, mellan 48 och 130 cm på den ena modellen och mellan 70 och 139 cm på den andra.",
      },
    ],
  },
  hundgrindar: {
    intro: [
      "En hundgrind stänger av köket, hallen eller trappan så att hunden stannar där den ska, utan att du behöver stänga dörren. Här finns dörrgrindar som kläms fast eller skruvas i karmen, fristående grindar i trä, furu och metall som ställs upp var som helst, och grindar med kattlucka.",
      "Dörrgrindarna täcker öppningar från 67 till 147,5 cm med förlängningar som ingår. De flesta kläms fast mellan väggarna utan borrning och har en dörr i mitten som öppnas med en hand, och flera stänger sig själva. Dörrgrinden med skruvmontage har ingen tröskel och är gjord för att sitta överst i en trappa. Den låga grinden på 45 cm är till för små hundar som inte hoppar, så att du kan kliva över den.",
      "Tre grindar har kattlucka, så att katten går fritt medan hunden stannar. Luckan är 22,4 × 27 cm på de två självstängande grindarna, och på dörrgrinden för 75 till 85 cm har den ett fyrvägslås som bestämmer åt vilket håll katten får passera.",
      "De fristående grindarna står på stödfötter och ställs i sicksack, i vinkel eller runt ett hörn, och fälls ihop när de inte behövs. De är från 104 till 432 cm breda och 61 till 91,5 cm höga, och den på 300 cm kan vikas ihop till en hage med självstängande dörr. I de flesta beskrivningar står vilken mankhöjd grinden är gjord för.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Klämmontage eller skruvmontage?",
        a: "En klämd grind hålls på plats av trycket mot två väggar och lämnar inga hål, och den passar i en dörröppning. Överst i en trappa ska grinden skruvas fast, eftersom en skruvad grind sitter kvar även om någon lutar sig mot den. Dörrgrinden för 74,5 till 111,5 cm skruvas i karmen med medföljande beslag.",
      },
      {
        q: "Hur hög hundgrind behöver jag?",
        a: "Utgå från hundens mankhöjd, mätt från golvet till skulderbladens högsta punkt. Furugrinden på 70 cm är gjord för hundar upp till 48 cm i mankhöjd, och den fristående grinden med dörr finns i 91,5 cm för hundar under 60 cm. En hund som hoppar behöver en grind i full höjd, inte den låga på 45 cm.",
      },
      {
        q: "Hur mäter jag öppningen?",
        a: "Mät öppningen på det smalaste stället och jämför med grindens spann med och utan förlängningar. Den låga grinden täcker till exempel 67 till 73,5 cm utan förlängning och 87,5 till 93,5 cm med båda. Grindarna med dörr ger en passage på 40 till 54 cm, vilket är värt att jämföra om du ofta bär saker förbi.",
      },
    ],
  },
  "jul-hogtider": {
    intro: [
      "Jul & Högtider samlar det som hör årets fester till: konstgjorda granar, pynt och belysning för julen, figurer för halloween och det som behövs när ni ska ha kalas. Avdelningen har fyra underkategorier: Julgranar, Juldekoration, Halloweendekoration och Kalas & Fest.",
      "Under Julgranar finns konstgjorda granar i smala och breda modeller, med eller utan konstsnö, kottar och bär, granar med inbyggd LED-belysning, små granar i kruka, set med tre granar och en julgranskrage i trä som döljer foten. Juldekoration har uppblåsbara tomtar, snögubbar, pepparkaksgubbar och renar med LED för trädgården och entrén, lysande figurer, julbyar i trä, adventskalendrar med lådor, julgirlanger och julkransar.",
      "Halloweendekoration har animerade figurer som rör sig, låter och lyser, flera med rörelsesensor som startar dem när någon går förbi, hängande spöken och skelett, och uppblåsbara spökträd, pumpor och portar för trädgården. Kalas & Fest samlar bakgrundsstativ, runda bordsdukar, stolsöverdrag och stolband, discokulor, en sockervaddsmaskin och en kylvagn på hjul. Partytält har en egen sida under Trädgård & Utemöbler.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken julgran ska jag välja?",
        a: "Utgå från takhöjden och golvytan. En smal gran tar lite plats i en hall eller ett litet vardagsrum, medan en bred gran fyller ett hörn. Vill du slippa ljusslingor finns granar med inbyggd LED-belysning, och till bordet eller entrén finns små granar i kruka.",
      },
      {
        q: "Klarar den uppblåsbara dekorationen att stå ute?",
        a: "De flesta uppblåsbara figurerna är gjorda för trädgården, och en inbyggd fläkt håller dem uppblåsta. Förankra dem med linor och markpinnar, så att de står kvar när det blåser, och ta in dem vid hård vind och när säsongen är slut.",
      },
      {
        q: "Vad är skillnaden mellan partytält och pop-up-tält?",
        a: "Ett pop-up-tält fälls upp och låser sig utan verktyg, så det står klart på några minuter. Partytälten har en stomme av rör som monteras, och de har vit duk och flera väggar med dörrar och fönster. Räkna med att gästerna ska kunna sitta vid bord när du väljer storlek.",
      },
    ],
  },
  "kyl-frys": {
    intro: [
      "Här finns små kylar och frysar för platser där ett vanligt kylskåp inte får plats eller inte behövs: ett kylskåp med frysfack, minifrysar, en dryckeskyl, en minikyl för hudvård och dryck och vinkylar med glasdörr.",
      "Kylskåpet rymmer 91 liter, varav 10 liter i frysfacket överst, och är 47,5 cm brett och 84 cm högt. Termostaten går från 0 till 10 °C, hyllplanen flyttas i höjd och bär 15 kg var, och dörren kan hängas om. Minifrysarna på 35 liter har två fack och fem temperaturlägen mellan minus 14 och minus 24 °C, och den ena har nyckellås för garaget eller kontorsköket.",
      "Dryckeskylen på 44 liter håller 4 till 18 °C och är gjord för läsk, öl och hudvård snarare än färskvaror. Minikylen på 4 liter kyler till 2 till 16 °C eller värmer till 50 till 65 °C och låter 26 dB. Vinkylarna tar 12 till 20 flaskor, har dubbelglasad dörr med UV-skydd och håller 5 till 18 °C, den smala 8 till 18 °C.",
      "Ska kylen stå i ett sovrum eller vardagsrum, titta på ljudnivån: kylskåpet och frysarna ligger på 41 dB och dryckeskylen på 35 dB. Alla utom minikylen har kompressor, och kylskåpet och frysarna frostas av för hand.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan jag förvara mat i dryckeskylen?",
        a: "Den passar inte för färskvaror, eftersom den håller 4 till 18 °C, alltså dryckestemperatur snarare än kylskåpstemperatur. För mat passar kylskåpet på 91 liter bättre, med en termostat mellan 0 och 10 °C.",
      },
      {
        q: "Vilken temperatur ska minifrysen stå på?",
        a: "Minus 18 °C är det vanliga läget för mat som ska förvaras länge. Frysarna har fem lägen mellan minus 14 och minus 24 °C, så du kan ställa kallare när frysen är full eller dörren öppnas ofta.",
      },
      {
        q: "Hur många flaskor får plats i en vinkyl?",
        a: "Kapaciteten räknas på standardflaskor om 750 ml. Flaskor med bredare form tar mer plats, så blandar du former får du in färre. Trådhyllorna går att ta ut, så att höga flaskor kan stå i ett fack utan hylla.",
      },
    ],
  },
  "palsvard-skotsel": {
    intro: [
      "Ett trimbord lyfter upp hunden i arbetshöjd, så att du slipper klippa och kamma på golvet eller i badkaret. Här finns hopfällbara trimbord med galge eller bygel, en trimningsarm som fästs på ett bord och ett pälsvårdsset som klipper, suger upp håret och torkar pälsen.",
      "Trimborden har en gummerad skiva som är halkfri och tål klor, och på de flesta är skivan 90 × 60 eller 107 × 60 cm, arbetshöjden 75 eller 76 cm och maxlasten 100 eller 150 kg. Galgen eller bygeln ställs mellan 20 och 100 cm över skivan och har remmar eller en trimögla som håller hunden kvar medan du klipper. Under tre av borden sitter en trådkorg eller gallerhylla för sax, kam och trimmer, och benen fälls ihop när bordet ska ställas undan.",
      "Trimningsarmen fästs med en klämma på en bordsskiva som är upp till 2,7 cm tjock, når 65 cm över bordet och är gjord för hundar upp till 20 kg. Pälsvårdssetet klipper pälsen, suger upp håret i en behållare på 1,8 liter och torkar med varmluft på 45 till 55 °C i fyra lägen på 50 dB.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken höjd ska ett trimbord ha?",
        a: "Skivan ska sitta så högt att du kan klippa och kamma utan att böja ryggen. De flesta trimbord här har en arbetshöjd på 75 eller 76 cm, ungefär bordshöjd. Galgen ställs sedan efter hundens storlek, mellan 20 och 100 cm över skivan.",
      },
      {
        q: "Behövs en galge eller bygel?",
        a: "För en hund som gärna kliver av mitt i klippningen, ja. Remmarna går runt halsen och midjan och håller hunden på plats utan att du behöver hålla fast den med handen. På bordet med aluminiumram går stropparna att ta bort helt när de inte behövs.",
      },
      {
        q: "Kan jag använda ett vanligt bord?",
        a: "Ja, med trimningsarmen, som fästs med en klämma på en bordsskiva upp till 2,7 cm tjock. Den passar hundar upp till 20 kg med en mankhöjd under 50 cm. För större hundar passar ett trimbord som bär 100 eller 150 kg bättre.",
      },
    ],
  },
  "smart-hem-sakerhet": {
    intro: [
      "Här finns det som håller koll på hemmet när du inte är där: trådlösa hemlarm som styrs från mobilen, övervakningskameror för inomhus och utomhus och en väderstation med en sensor som sitter ute.",
      "Båda hemlarmen har en larmpanel som kopplas upp via både WiFi och 4G, så att larmet når telefonen även när internet ligger nere. Rörelsevakter och dörr- och fönstersensorer paras ihop trådlöst utan kablar, och du larmar på och av med app, RFID-bricka eller fjärrkontroll. Det ena har en pekskärm på 4,3 tum och en inbyggd siren på 85 dB, det andra har knappsats och sabotageskydd som larmar om någon försöker bända loss panelen. Välj paket efter hur många rum och dörrar du vill täcka.",
      "Utomhuskamerorna är byggda för att sitta ute, och alla har nattseende, rörelselarm och tvåvägsljud. En har tre linser och visar tre bilder samtidigt, med WiFi eller 4G. En är nätdriven med 5 MP bild, och en laddas av en solpanel på 3 W och behöver ingen strömkabel. De två sista vrids 355 grader i sidled från appen. Inomhuskameran fungerar också som babyvakt, har 360 graders vy och skickar en notis när den känner av rörelse eller ljud.",
      "Väderstationens sensor mäter temperatur, luftfuktighet, vind, nederbörd och lufttryck och visar värdena på en färgskärm på 7 tum och i mobilen. Sensorn drivs av solcell och batteri och når skärmen på upp till 100 m.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Fungerar hemlarmet om internet ligger nere?",
        a: "Ja, båda hemlarmen kopplas upp via både WiFi och 4G. Med ett SIM-kort i panelen når larmet telefonen även när bredbandet är nere.",
      },
      {
        q: "Behöver övervakningskameran ström?",
        a: "Kameran på 5 MP är nätdriven och ansluts med den medföljande kontakten. Kameran med solpanel laddar sitt inbyggda batteri via en panel på 3 W och klarar upp till 180 dagars standby på full laddning. Sätt solpanelen där den får sol större delen av dagen.",
      },
      {
        q: "Var sparas inspelningarna?",
        a: "Inomhuskameran och två av utomhuskamerorna spelar in på ett microSD-kort eller i molnet. För de två utomhuskamerorna köps kortet separat, upp till 128 GB, och de har 7 dagars gratis molnlagring. Kameran med tre linser i 4G-utförande behöver ett eget SIM-kort.",
      },
    ],
  },
  "spel-bordsspel": {
    intro: [
      "Här samlar vi spel för hemmet och spelkvällen: elektroniska darttavlor och en darttavla i sisal, pingisbord, ett hopfällbart biljardbord, fotbollsbord, ett spelbord 3 i 1 med biljard, airhockey och fotbollsspel, ett basketspel för två och pokerset i väska.",
      "De elektroniska darttavlorna räknar poängen själva och har från 18 till 31 spel för upp till 8 spelare, en av dem för upp till 16. Modellerna med skåp eller dörrar skyddar väggen mot felkast och håller pilarna när ni inte spelar. Några drivs med nätadapter, andra med AA-batterier som inte ingår. Tavlan i sisal är Ø45,5 cm, tar pilar med stålspetsar och har en skyddsring som gör den 71,5 cm i diameter.",
      "Pingisbordet i fullstorlek är 274 × 152,5 cm och fälls ihop till 137 × 76,3 × 10 cm, och det mindre på 152 × 76 cm viks till en 12 cm tjock skiva som ryms bakom en dörr. Biljardbordet på 140 × 63 cm ställs i höjd mellan 55 och 75 cm, så att både barn och vuxna når. Fotbollsbordet har långa och korta ben och kan stå på golvet eller på ett annat bord. Pokerseten har 300, 400 eller 500 marker med kortlekar och tärningar i en väska.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Ska jag välja en elektronisk darttavla eller en i sisal?",
        a: "En elektronisk tavla räknar poängen och används med mjuka spetsar, så den passar i vardagsrummet och när barnen är med. Tavlan i sisal tar pilar med stålspetsar, och fibrerna sluter sig igen när pilen dras ut. Häng den med skyddsringen runt om, så att missade kast inte hamnar i väggen.",
      },
      {
        q: "Hur mycket plats tar ett pingisbord?",
        a: "Bordet i fullstorlek är 274 × 152,5 cm, och spelarna behöver fritt utrymme bakom kortsidorna. Det mindre bordet på 152 × 76 cm har halva måttet och passar i en lägenhet. Båda fälls ihop, och när nätet lyfts av går bordet att använda som vanligt bord.",
      },
      {
        q: "Hur många kan spela med pokersetet?",
        a: "Setet med 300 marker räcker till Texas Hold'em för upp till 8 spelare och setet med 400 marker för upp till 10. Alla tre seten har två kortlekar, fem tärningar och en dealerknapp, och markerna är Ø40 mm.",
      },
    ],
  },
  traningsklader: {
    intro: [
      "Här samlar vi träningskläder för yoga, pilates och gymmet: yogabyxor med raka eller utsvängda ben, träningsset i två delar, sport-bh med lätt stöd, träningslinnen och yogalinnen, halterneck-toppar och cykelshorts med hög midja. De flesta är sömlöst stickade i nylon, så att inga sömmar skaver i en knäböj eller ett utfall.",
      "Yogabyxorna med raka ben faller vida från höften och har en hög elastisk midja, medan de utsvängda sitter tight över låret och vidgar sig från knät. Cykelshortsen slutar mitt på låret, med en benlängd på cirka 11 cm, och har ett brett linningsband som stannar på plats. Träningsseten består av en topp och ett par flares i samma färg, så att nyansen stämmer mellan delarna.",
      "Välj stöd efter passet. Sport-bh:n och seten har lätt stöd och passar yoga och lugnare pass, och träningslinnet med inbyggd bh ersätter två plagg med ett. Halterneck-toppen och halterneck-linnet har bandet runt halsen och lämnar ryggen fri, så att inga band skär över axlarna. Storlekarna går från XS till XL, och färgerna varierar från tre till 29 per plagg.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan yogabyxor med raka ben och flares?",
        a: "Yogabyxorna med raka ben hänger löst kring låret och knät och faller rakt ner från höften. Flares sitter tight över låret och vidgar sig från knät, så att benet faller över skon. Båda har hög midja och finns i storlek XS till XL.",
      },
      {
        q: "Vilken storlek ska jag välja?",
        a: "Läs storleksrådet på varje plagg. Yogabyxorna med raka ben och träningsseten med långtopp sitter normalt i storleken, medan sport-bh:n och yogalinnet är tilltagna, så där väljer du en storlek mindre. Cykelshortsen och halterneck-linnet finns i XS till L.",
      },
      {
        q: "Passar plaggen för löpning?",
        a: "Sport-bh:n och seten har lätt stöd och är gjorda för yoga, pilates, styrketräning och promenader, och träningslinnet med inbyggd bh ger lätt till mellanstarkt stöd. Ska du springa eller hoppa behöver du en sport-bh med fast stöd och breda band. Byxorna och cykelshortsen fungerar däremot till de flesta pass.",
      },
    ],
  },
  "tvatt-stad": {
    intro: [
      "Här samlar vi det som tar hand om tvätten och städningen: kompakta torktumlare, torkställ och torktorn, en ångstation och en klädångare, städvagnar, moppvagnar och mopphinkar. Här finns också maskiner för det som är svårt att få rent, som en handhållen ångtvätt, en ultraljudstvätt, en fönsterputsrobot och en sladdlös handdammsugare.",
      "Torktumlarna tar från 2,5 till 5 kg tvätt och får plats på en bänk, ovanpå tvättmaskinen eller på väggen. Tre av dem är 48 eller 49 cm breda, och effekten är 800 W på de flesta och 1000 W på den för 5 kg, som har fuktgivare som stoppar programmet när tvätten är torr. Den lilla för väggen har kapslingsklass IPX4 och tål vattenstänk i badrummet. Utan tumlare finns ett uppvärmt torkställ på 230 W som håller 45 till 55 grader, en torkställning på hjul och ett torktorn med åtta nivåer som bara är 35 cm djupt.",
      "Städvagnarna är 111 till 122 cm långa och har tre plan och en sopsäck med lock, och två av dem har hink och press. Moppvagnarna och mopphinkarna rullar på hjul och har press, med hinkar på 20, 25 och 26 liter. I moppvagnen med dubbla hinkar och i hinken med skiljevägg hålls rent och smutsigt vatten isär.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver en liten torktumlare frånluft?",
        a: "Tre av torktumlarna har frånluft, och den fuktiga luften leds ut genom en medföljande slang eller anslutning som dras till ett fönster eller en ventil. Någon annan installation behövs inte, och kontakten sätts i ett vanligt uttag.",
      },
      {
        q: "Hur mycket tvätt tar en kompakt torktumlare?",
        a: "Kapaciteten räknas på blöt tvätt. Maskinen för 5 kg blött tar 3 kg torr tvätt, och den för 2,5 kg rymmer ungefär tio t-shirts eller ett set sängkläder. Fyll inte trumman helt, så torkar tvätten jämnare.",
      },
      {
        q: "Vilken städvagn ska jag välja?",
        a: "Ska du moppa stora golv, välj en vagn med hink och press, som städvagnen på 122 cm eller den på 111 cm med två hinkar på 18 liter. Städvagnen på 122 cm tål 70 kg och har en sopsäck på 70 liter. Den på 121 cm har ingen hink och är till för trasor, flaskor och skyltar.",
      },
    ],
  },
  // VEVOR-trädet 2026-10-31. Avdelningen hette Verktyg & Fordon, och bilen,
  // släpet och elbilsladdningen flyttade till Bil & Garage. Texten beskriver
  // bara underkategorierna som är synliga den kvällen, avstämda mot sajten.
  // De nya underkategorierna är dolda tills de har produkter, och då skrivs
  // texten om.
  "verktyg-maskiner": {
    intro: [
      "Verktyg & Maskiner samlar det som behövs i verkstaden, i garaget och på bygget. I menyn är avdelningen delad i fyra grupper: Elverktyg & maskiner, Handverktyg, Förvaring & lyft och Arbetskläder. Det som hör bilen, släpet och husbilen till finns i avdelningen Bil & Garage.",
      "Under Elverktyg & maskiner finns Elverktyg med bandsågar, kärnborrmaskiner och slipar, Verkstadsmaskiner med pressar, svarvar och hyvlar, Svetsning, Kompressorer & tryckluft, Högtryckstvättar & rengöring, Inspektionskameror & endoskop och Verktygstillbehör med borr, klingor och stativ. Bredvid Handverktyg finns egna sidor för Hylsnyckelsatser & verktygssatser, Momentnycklar, Vattenpass & lasrar och Skruvstäd & städ.",
      "Förvaring & lyft har Verktygsvagnar & verktygslådor, Lyft & transport, Säckkärror & transportvagnar, Telfrar & lyftblock, Lyftbord & pallyftare och Stegar & ställningar. Under Arbetskläder & skydd finns värmesockor, arbetsstövlar och skyddshjälm.",
      "Välj maskin efter jobbet och hur ofta du gör det. Kontrollera spänning och säkring för större maskiner, och läs bärförmågan på vagnar och bockar. Den anges per bock, per låda eller per plan.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Var hittar jag det som hör bilen till?",
        a: "I avdelningen Bil & Garage. Där har bland annat Domkrafter & billyftar, Bilverktyg, Verkstadsutrustning, Takräcken & lastbärare och Vinschar egna sidor.",
      },
      {
        q: "Var hittar jag verktygslådor och förvaring för verktyg?",
        a: "Under Verktygsvagnar & verktygslådor. Där finns vagnar med lådor och lås, öppna verkstadsvagnar, verktygsskåp och lådor att bära. Arbetsbänkar, Lagerhyllor & garagehyllor och Garageinredning finns i avdelningen Bil & Garage.",
      },
      {
        q: "Var finns material till bygget?",
        a: "I avdelningen Bygg & Renovering. Där har golv, dörrar, beslag, el, VVS och färg egna sidor.",
      },
    ],
  },
  // VEVOR-trädet 2026-10-31. Bil & släp och Elbilsladdning & solenergi
  // flyttade hit från Verktyg & Maskiner. Texten beskriver bara de två, som var
  // avdelningens enda synliga underkategorier den kvällen, avstämda mot sajten.
  "bil-garage": {
    intro: [
      "Bil & Garage samlar det som hör bilen, släpet, husvagnen och motorcykeln till, och det som laddar elbilen. I menyn är avdelningen delad i fyra grupper: Verkstad, Bil & mc, Släp & husbil och Laddning & solenergi.",
      "Under Verkstad finns Domkrafter & billyftar, Verkstadsutrustning med oljesugar, lastramper och motorstativ, Bilverktyg med avdragare och däckverktyg, Garageinredning med golv och portöppnare, Arbetsbänkar och Lagerhyllor & garagehyllor. Gruppen Bil & mc har Bildelar, Biltillbehör, Bilstereo & subwoofers, Takräcken & lastbärare, Vinschar, Flakboxar & pickuptillbehör, Bensindunkar & bränsletankar och MC-lyftar & mc-tillbehör.",
      "Släp & husbil har Bil & släp med dragkrokar, dragkrokslås och lådor till släpet, Spännband & lastsäkring, Husbil & husvagn med trappor, överdrag och stödplattor, och Dieselvärmare, som värmer kupén eller garaget utan att motorn går. Under Laddning & solenergi finns Elbilsladdning & solenergi med solpaneler, och Elbilsladdare & laddkablar med portabla laddare som ansluts till ett jordat vägguttag.",
      "Kontrollera vad bilen och taket tål innan du lastar, och ställ alltid bilen på pallbockar eller ramper innan du lägger dig under den. Maxlast, mått och effekt står i varje produktbeskrivning.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan jag ladda elbilen utan laddbox?",
        a: "Ja, de portabla laddarna under Elbilsladdare & laddkablar ansluts till ett vanligt jordat vägguttag. Laddkabeln med samma kontakt i båda ändar behöver däremot en laddbox eller en laddstolpe.",
      },
      {
        q: "Var ligger vinscharna?",
        a: "Elvinschar, handvinschar och tillbehör har en egen sida, Vinschar. Handvinschar för båt och trailer finns också under Bil & släp. Välj efter vikten på båten och trailern, med marginal för rampens lutning.",
      },
      {
        q: "Var hittar jag cykeltillbehör?",
        a: "Cyklar & cykeltillbehör, Cykelvagnar & cykelkärror och Cykelställ ligger i gruppen Cykel i avdelningen Sport & Fritid.",
      },
    ],
  },

  // ── De 52 som saknade text (Leonard 2026-12-25) ─────────────────────────────
  // Samma ordning som i lib/category-seo.ts.
  "arbetsklader-skydd": {
    intro: [
      "Här finns kläder och skydd för dig som arbetar ute, i skogen eller på bygget. Du hittar uppvärmda plagg som värmesockor, värmejacka och huvtröja med batteri, men också arbetsstövlar med förstärkt tåhätta, gummistövlar, fodrade tröjor och skyddshjälm med visir och hörselkåpor.",
      "Uppvärmda plagg har tunna värmeslingor som drivs av ett laddningsbart batteri. Värmen ställs in i olika lägen, och ju varmare läge du väljer, desto kortare räcker laddningen. Ladda batterierna fulla innan du går ut, och välj ett lägre läge när du rör på dig.",
      "Storleken avgör om plagget fungerar. Storlekarna är ofta amerikanska, så jämför med måttabellen i produktbeskrivningen innan du beställer. Stövlar behöver plats för en tjock strumpa, och en värmejacka ska sitta nära kroppen för att värmen ska kännas.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur länge räcker batteriet i värmesockor?",
        a: "Det beror på vilket värmeläge du använder och hur kallt det är. På ett lågt läge räcker laddningen mycket längre än på full värme. Batteriets storlek och drifttiden hittar du i beskrivningen för varje produkt.",
      },
      {
        q: "Kan jag tvätta en värmejacka?",
        a: "Ta alltid ur batteriet först och skydda kontakten. Följ sedan tvättrådet på plagget, för värmeslingorna tål varken hård vridning eller hög värme. Låt plagget torka helt innan du sätter i batteriet igen.",
      },
      {
        q: "Hur översätter jag amerikanska skostorlekar?",
        a: "Utgå från fotens längd i centimeter och jämför med storlekstabellen i beskrivningen. Amerikanska herrstorlekar och damstorlekar skiljer sig åt, så kontrollera vilken tabell som gäller.",
      },
    ],
  },
  badrumsrenovering: {
    intro: [
      "Ska du renovera badrummet hittar du här det som sitter i duschen, vid badkaret och vid handfatet: duschset med takdusch och handdusch, duschpaneler i rostfritt stål, duschdörrar i härdat glas, nischer att bygga in i väggen, handfat i vit keramik och blandare för dusch, badkar och tvättställ.",
      "Börja med måtten. En duschdörr ska passa öppningens bredd, och för ett handfat är det urtaget i bänkskivan och hålet för kranen som styr. Ett underlimmat handfat sitter under skivan, ett halvt infällt sticker upp en bit och ett bänkmonterat står ovanpå. Duschnischen byggs in innan du kaklar, så bestäm platsen tidigt.",
      "Blandare som fästs på väggen har ett bestämt avstånd mellan varmt och kallt vatten. I Sverige är 160 mm vanligast, men 150 mm förekommer också. Mät dina rör och jämför med måttet i beskrivningen innan du beställer. En termostatblandare håller temperaturen jämn även när någon öppnar en kran i köket.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan duschset och duschpanel?",
        a: "Ett duschset består av takdusch, handdusch och blandare, antingen synligt på väggen eller inbyggt. En duschpanel samlar takdusch, handdusch och kroppsstrålar i en färdig panel som hängs på väggen och kopplas till vattnet.",
      },
      {
        q: "Måste jag anlita en rörmokare?",
        a: "Att byta en synlig blandare klarar den som är händig, men arbete i våtrum och rör i väggen ska göras fackmässigt. Kontrollera vad ditt försäkringsbolag och din bostadsrättsförening kräver innan du börjar.",
      },
      {
        q: "Hur fungerar en beröringsfri kran?",
        a: "En sensor känner av handen och öppnar vattnet, som stängs när du tar bort handen. Kranen drivs oftast av batterier som sitter i en box under handfatet. Kontrollera i beskrivningen om den ger blandat vatten eller bara kallt.",
      },
    ],
  },
  "bat-vattensport": {
    intro: [
      "Här finns tillbehör till båten, bryggan och trailern och det som behövs för en dag på vattnet. Till båten hittar du stegar, stolar, fendrar, ankare, biminitopp, självhäftande golv, bränsletank och styrning för utombordare. För kajaken finns vagnar, ställ och sitsar, och för badet bogserringar, paddleboard och uppblåsbar flytbrygga.",
      "En stege till bryggan ska nå en bra bit under vattenytan även när vattnet står lågt, så mät från bryggans kant och ner. Till båten är en hopfällbar stege praktisk, och rostfritt stål tål saltvatten bättre än vanligt stål. Kontrollera maxlasten och hur stegen fästs.",
      "Båtstyrning väljs efter motorns effekt. Mekanisk styrning med vajer passar mindre utombordare, medan hydraulisk styrning är lättare i ratten när motorn är stark. Mät den gamla vajern eller avståndet från ratten till motorn innan du beställer.",
      "En kajakvagn gör vägen från bilen till vattnet lättare. Massiva däck får aldrig punktering, och breda ballonghjul rullar bättre i sand.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur långt ankarrep behöver jag?",
        a: "En vanlig tumregel är ungefär fem gånger vattendjupet i lugnt väder och mer när det blåser. En bit kätting närmast ankaret gör att det ligger plant och får bättre fäste i botten.",
      },
      {
        q: "Vilken fender ska jag välja?",
        a: "Utgå från båtens längd och höjden på sidan. Ha minst tre på den sida som ligger mot bryggan, och justera höjden så att fendern tar emot stöten och inte skrovet.",
      },
      {
        q: "Passar kajakvagnen även en kanot eller paddleboard?",
        a: "Stöden på en kajakvagn går ofta att flytta i sidled, så att vagnen även kan bära en kanot eller en paddleboard. Jämför skrovets bredd och vikt med måtten och maxlasten i beskrivningen.",
      },
    ],
  },
  "beslag-jarnvaror": {
    intro: [
      "Här finns beslag för dig som bygger möbler, inreder verkstaden eller sätter upp en pergola: lådskenor, gångjärn, knoppar och hyllkonsoler till skåp och lådor, bordsben och hjul till egna bord, stolpfästen och bjälklagshängare till trädgårdsbygget. Brevlådor & paketlådor har en egen sida.",
      "Lådskenor säljs oftast i par och väljs efter lådans djup och vikt. Mät också utrymmet mellan lådan och stommen på båda sidor, för det måste stämma med skenans tjocklek. Skenor med lås håller lådan stängd i husbilen eller servicebilen, och mjukstängning bromsar lådan den sista biten.",
      "Med ett par bordsben och en skiva bygger du ett eget matbord, skrivbord eller soffbord. Räkna ihop benens höjd och skivans tjocklek så att bordet hamnar i rätt höjd. Ett matbord brukar vara ungefär 75 cm högt. Justerbara fötter hjälper när golvet är ojämnt.",
      "En trästolpe som står direkt i jord eller betong drar åt sig fukt. Med ett stolpfäste av stål kommer träet upp från marken, och stolpen går att byta utan att gjuta om.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mäter jag för lådskenor?",
        a: "Mät lådans djup inuti skåpet och välj en skena som är lika lång eller lite kortare. Kontrollera sedan att det finns plats för skenan på varje sida av lådan. Måttet för din skena hittar du i beskrivningen.",
      },
      {
        q: "Vad betyder 4x4 och 6x6 på ett stolpfäste?",
        a: "Det är amerikanska virkesmått i tum. En stolpe som kallas 4x4 är i verkligheten ungefär 89 x 89 mm, och 6x6 är ungefär 140 x 140 mm. Gå efter innermåttet i millimeter när du väljer till svenskt virke.",
      },
      {
        q: "Hur mycket bär svängbara hjul?",
        a: "Belastningen anges per hjul eller för hela satsen. Räkna med att vikten bärs av tre hjul även om vagnen har fyra, eftersom ett hjul lätt hamnar i luften på ojämnt golv.",
      },
    ],
  },
  bildelar: {
    intro: [
      "Den här sidan samlar delar och felsökningsutrustning för bil, lastbil, traktor och truck. Här finns motorfästen, turboaggregat, bromsskivor och avgasdelar för bestämda bilmodeller, förarstolar och sätesfjädring till traktor och gaffeltruck, lufthorn med kompressor och verktyg som rökmaskin och induktionsvärmare.",
      "En reservdel måste passa exakt. Jämför originalnumret i beskrivningen med det som sitter på den gamla delen, och kontrollera årsmodell och motor. Är du osäker, fråga en verkstad eller vår kundtjänst innan du beställer.",
      "En rökmaskin fyller ett slutet system med rök under lågt tryck, så att du ser var det läcker i insug, vakuumslangar eller avgassystem. En induktionsvärmare hettar upp en fastrostad mutter på kort tid utan öppen låga, vilket är tryggare nära plast och slangar.",
      "Välj förarstol efter fästhålens mått och förarens vikt. En stol med fjädring tar upp stötar på ojämn mark, och en brytare i sitsen kan kopplas till maskinens säkerhetskrets.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur vet jag att delen passar min bil?",
        a: "Gå efter originalnumret, inte bara bilmärket. Samma bilmodell kan ha olika delar beroende på årsmodell och motor. Numret sitter ofta på den gamla delen och finns annars i bilens servicedokumentation.",
      },
      {
        q: "Vad använder man en rökmaskin till?",
        a: "Till att hitta läckor som inte syns, till exempel i insugsrör, vakuumslangar och tankventilation. Röken pressas in med lågt tryck och tränger ut där det är otätt. Maskinen drivs från bilens 12-voltsbatteri.",
      },
      {
        q: "Vad ska jag tänka på med en induktionsvärmare?",
        a: "Metallen blir glödhet, så använd handskar och håll undan gummi, plast och bränsle. Verktyget skapar ett starkt magnetfält. Den som har pacemaker ska inte använda det.",
      },
    ],
  },
  biltillbehor: {
    intro: [
      "Biltillbehör för vardagen, resan och garaget. Här finns växelriktare, starthjälp och batteriladdare, förstärkare och subwoofer till bilstereon, ljuddämpande matta, bagagemattor och insynsskydd för bestämda bilmodeller, laststänger, bränsledunkar, snökedjor, hjullås och utrustning för bärgning. Toppboxar och väskor till motorcykeln finns under MC-lyftar & mc-tillbehör.",
      "En växelriktare gör om batteriets 12 V till vanlig nätspänning. Räkna ihop effekten på det du vill driva och lägg till marginal, eftersom apparater med motor eller kompressor drar mer i starten. Ren sinusvåg passar känslig elektronik och motorer.",
      "Välj starthjälp efter motorns storlek. En dieselmotor kräver mer ström än en bensinmotor, och en kall vinterdag behövs mer marginal. Ladda starthjälpen med jämna mellanrum, så att den fungerar när du behöver den.",
      "Rep och remmar används på olika sätt. Ett kinetiskt rep är elastiskt och hjälper till att rycka loss en bil som sitter fast, medan en vanlig bärgningsrem inte fjädrar. Fäst alltid i bilens dragöglor och håll folk borta från repet.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor växelriktare behöver jag?",
        a: "Lägg ihop effekten i watt på allt som ska vara på samtidigt och välj en växelriktare med marginal. En kylbox och en mobilladdare klarar sig med en liten, medan vattenkokare och hårtork kräver en stor växelriktare och grova kablar till batteriet.",
      },
      {
        q: "Passar bagagemattan min bil?",
        a: "Bagagemattor och insynsskydd är formade efter en bestämd modell och årsmodell. Jämför med registreringsbeviset, och kontrollera om det finns olika mattor för bilar med två och tre sätesrader.",
      },
      {
        q: "Hur förvarar jag bensin säkert?",
        a: "Ställ dunken svalt och ventilerat, väl stängd och långt från öppen låga. Fyll den inte ända upp, för bensin utvidgas när det blir varmt. Räddningstjänsten i din kommun vet hur mycket du får förvara hemma.",
      },
    ],
  },
  bilverktyg: {
    intro: [
      "Här finns specialverktygen för dig som mekar själv eller driver en liten verkstad: avdragare för nav, hjullager och kulleder, satser för bromsar och bromsrör, provare för kompression, kylsystem, tryck och elfel, verktyg för däck och hjulinställning och satser som trycker ut bucklor utan att skada lacken.",
      "Börja med att ta reda på vad som sitter fast. En avdragare drar isär delar med jämn kraft, medan en glidhammare slår loss dem med korta ryck. Lager som ska sättas tillbaka pressas in med en lagersats, så att kraften hamnar på rätt ring och lagret inte skadas.",
      "En kompressionsprovare visar om cylindrarna håller tätt, och en läckagetestare hjälper dig vidare till orsaken. För kylsystemet finns testare som trycksätter systemet och visar om det läcker. Kontrollera att adaptrarna i satsen passar din motor eller kylare.",
      "Arbeta säkert: ställ bilen på pallbockar, använd skyddsglasögon och dra hjulmuttrarna med momentnyckel efteråt.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur luftar jag bromsarna själv?",
        a: "En bromsluftare suger eller trycker ut den gamla vätskan vid varje hjul, så att du klarar jobbet utan medhjälpare. Fyll på med rätt bromsvätska under tiden så att behållaren aldrig blir tom. Är du osäker ska en verkstad kontrollera bromsarna innan du kör.",
      },
      {
        q: "Vad är lackfri bucklereparation?",
        a: "Bucklan trycks eller dras ut ur plåten utan spackel och ny lack. Det fungerar på mjuka bucklor där lacken är hel. Är kanten vass eller lacken sprucken behövs vanlig plåtreparation.",
      },
      {
        q: "Kan jag byta däck på fälg hemma?",
        a: "Med däckmaskin, däckjärn och ett verktyg som lossar däckkanten går det, men hjulet måste balanseras efteråt. Var extra försiktig om fälgen har tryckvakt, för ventilen med sensorn går lätt sönder.",
      },
    ],
  },
  "butik-evenemang-trafik": {
    intro: [
      "Utrustning för butiken, mässan, föreningen och arbetsplatsen. Här finns avspärrningsstolpar, trafikkoner och farthinder för trafik och köer, kabelskydd som leder sladdar tryggt över golvet, kundkorgar, kassalådor och skyltställ för butiken, och mässdiskar, talarstolar, lyckohjul och stolsvagnar för evenemang.",
      "Till en kö inomhus räcker stolpar med band som rullas ut ur stolpens huvud. Till entréer, hotell och fester väljs ofta blanka stolpar med sammetsrep. Räkna antalet stolpar efter bandets eller repets längd, och kom ihåg att den sista stolpen också behövs.",
      "Kabelskydd och farthinder i gummi väljs efter vad som ska köra över dem. Kontrollera hur många kanaler skyddet har, hur tjocka kablar som får plats och vilken axellast det klarar. Utomhus behöver farthindret skruvas fast i asfalten eller betongen.",
      "Säljer du mat från vagn eller kiosk finns serveringsfönster i aluminium, och till disken etikettskrivare, kassalådor och sedelräknare.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur många avspärrningsstolpar behöver jag?",
        a: "Dela köns längd med bandets längd och lägg till en stolpe för slutet. Är bandet två meter behöver en rak kö på tio meter sex stolpar. För en kö som svänger går det åt fler.",
      },
      {
        q: "Klarar kabelskyddet en lastbil?",
        a: "Det beror på axellasten. Kraftiga skydd i gummi klarar tung trafik, medan lätta skydd i plast är gjorda för gående och vagnar. Lasten anges i beskrivningen. Lägg kablarna i kanalerna så att locket går att stänga helt.",
      },
      {
        q: "Kan företag och föreningar handla hos er?",
        a: "Ja. Svenska företag och ekonomiska föreningar kan öppna ett företagskonto, och då visas priserna utan moms. Det går också bra att handla som vanlig kund.",
      },
    ],
  },
  "bygg-renovering": {
    intro: [
      "Bygg & Renovering samlar det du behöver när huset, lägenheten eller fritidshuset ska fixas. I menyn är avdelningen delad i fyra grupper efter jobbet: VVS & el, Badrum & kök, Golv, färg & dörrar och Bygg.",
      "Under VVS & el finns VVS & vatten med rör, avlopp och vattenposter, Pumpar för brunn, källare och värmesystem, El & installation och Värme, ventilation & AC. Badrum & kök har Badrumsrenovering, Handfat & tvättställ, Blandare & kranar, Duschset & takduschar, Duschväggar & duschdörrar och Diskhoar & diskbänkar. Under Golv, färg & dörrar finns både golvet och verktygen som lägger det, Färg & tapet, Färgsprutor, Dörrar & dörrbeslag, Skjutdörrar & skjutdörrsbeslag, Kodlås & dörrlås, Brevlådor & paketlådor och Beslag & järnvaror. Bygg har Byggmaterial & byggverktyg, Akustikpaneler & väggpaneler, Trall & räcken och Ledstänger & trappräcken.",
      "Planera ordningen innan du beställer. Rör och el dras först, sedan kommer väggar, golv och kakel, och sist dörrar, beslag och kranar. Mät två gånger och jämför med måtten i beskrivningen, särskilt för dörrar, duschväggar och rörkopplingar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilket elarbete får jag göra själv?",
        a: "Du får till exempel byta en trasig strömbrytare eller ett vägguttag om du vet hur man gör. Ny fast installation ska göras av ett registrerat elinstallationsföretag. Elsäkerhetsverket har en lista över vad som är tillåtet.",
      },
      {
        q: "Var hittar jag verktygen till jobbet?",
        a: "Elverktyg, handverktyg och maskiner ligger i avdelningen Verktyg & Maskiner. Där finns också stegar, arbetsplattformar och säckkärror.",
      },
      {
        q: "Var finns fläktar och värme till bygget?",
        a: "Under Värme, ventilation & AC. Där ligger kanalfläktar, golvfläktar, infravärmare och värmekanoner. Tänk på att den som värmer med bränsle inomhus måste ha god ventilation och en kolmonoxidvarnare.",
      },
    ],
  },
  "byggmaterial-byggverktyg": {
    intro: [
      "Material och verktyg för väggar, tak och golv. Här finns väggpaneler i 3D och lamell, akustikpaneler, takplattor, reflekterande isolering, lövskydd till hängrännan, hörnskydd, inspektionsluckor och polykarbonatpaneler. Bland verktygen finns gipslyft, gipsslip, spackelverktyg, byggstyltor, betongglättare och vibratorer.",
      "En väggpanel är ett snabbt sätt att dölja en ojämn eller tråkig vägg. Självhäftande paneler kräver ett slätt och dammfritt underlag, medan lamellpaneler skruvas eller limmas. Beställ lite mer än väggens yta, för det går åt till kapning runt dörrar och fönster.",
      "Reflekterande isolering är tunn och används bakom element, i garageporten, i skåpbilen och som ångtätt skikt. Den stoppar strålningsvärme men ersätter inte tjock isolering i en yttervägg.",
      "Ska du sätta upp gips i tak håller en gipslyft skivan på plats medan du skruvar. Till skarvarna behövs remsa och spackel, och en gipsslip på långt skaft gör att du slipper stå på stege. Koppla dammsugare till slipen och använd andningsskydd.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur många väggpaneler behöver jag?",
        a: "Mät väggens bredd och höjd, dra ifrån dörrar och fönster och dela med panelens yta. Lägg till ungefär tio procent för spill. Har panelen ett mönster som ska stämma mellan skarvarna går det åt lite mer.",
      },
      {
        q: "Dämpar en akustikpanel ljud från grannen?",
        a: "Nej, den gör rummet mindre ekande genom att fånga upp ljudet inne i rummet. Ljud som går genom väggen kräver en tyngre och tätare vägg.",
      },
      {
        q: "Hur fungerar lövskydd för hängrännor?",
        a: "Ett nät eller en borste i rännan släpper igenom vatten men håller löv och barr borta. Mät rännans bredd innan du beställer, och kontrollera stuprören en gång om året ändå.",
      },
    ],
  },
  "camping-kylboxar": {
    intro: [
      "Här finns utrustning för camping, bilresor och dagar vid stranden: kylboxar med kompressor, bilkylskåp och kylboxar för is, taktält, uppblåsbara tält och klocktält, campingkök med förvaring, hopfällbara bord och stolar, tältkaminer, duschtält och campingtoaletter.",
      "En kylbox med kompressor håller samma temperatur oavsett hur varmt det är ute, och kan även frysa. Den drivs från bilens uttag och hemma från vägguttaget. En hård kylbox utan motor behöver is eller kylklampar men ingen ström, och håller kylan längre om den är förkyld och välfylld.",
      "Tält och Taktält har egna sidor, och de varorna ligger också här. Ett campingkök med vindskydd ska stå på plan mark, en bit från tältet, och med hyllor under skivan slipper kastrullerna stå i gräset.",
      "Elda bara i tält som har uttag för skorsten. Ha alltid ventilation och en kolmonoxidvarnare.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan kompressorkylbox och termoelektrisk kylbox?",
        a: "En kompressorkylbox fungerar som ett litet kylskåp och klarar både kyl och frys. En termoelektrisk box sänker bara temperaturen en bit under luften utanför, så den räcker inte lika långt en varm dag.",
      },
      {
        q: "Tömmer kylboxen bilbatteriet?",
        a: "Ställ in kylboxens batteriskydd om den har ett sådant, så stängs den av innan batteriet blir för svagt. Står du stilla länge är ett eget fritidsbatteri eller en solpanel tryggare än bilens startbatteri.",
      },
      {
        q: "Hur fungerar en campingtoalett?",
        a: "Den har två tankar: en med rent vatten för spolningen och en för avfallet. Avfallstanken lossas och töms på campingens latrintömning eller i en vanlig toalett. Sanitetsvätska i tanken tar bort lukten och löser upp pappret. Skölj ur båda tankarna och låt dem torka innan toaletten ställs undan.",
      },
    ],
  },
  "domkrafter-billyftar": {
    intro: [
      "Här finns domkrafter och lyftar för bilen, släpet, motorcykeln och verkstaden. Garagedomkrafter på hjul används vid däckbyte, flaskdomkrafter tar liten plats och lyfter tungt, och luftdomkrafter arbetar snabbt om du har en kompressor. Här finns också pallbockar, bilramper, mc-lyftar, växellådslyftar, saxlyftar och motorstativ.",
      "Välj efter bilens vikt och höjd. Totalvikten hittar du i registreringsbeviset, och en domkraft med marginal känns stadigare. Har bilen låg markfrigång behöver du en lågprofilsdomkraft som går in under tröskeln. Till en hög bil eller lätt lastbil är lyfthöjden viktigare.",
      "Lyft bara i bilens lyftpunkter och på hårt, plant underlag. Domkraften är till för att lyfta, inte för att hålla bilen uppe. Ställ alltid bilen på pallbockar innan du lägger dig under den, och lägg klossar vid hjulen som står kvar på marken.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor domkraft behöver jag till en personbil?",
        a: "En domkraft för två till tre ton räcker till de flesta personbilar. Kontrollera ändå totalvikten i registreringsbeviset, eftersom elbilar och stora stadsjeepar väger mer.",
      },
      {
        q: "Vad är skillnaden mellan garagedomkraft och flaskdomkraft?",
        a: "En garagedomkraft rullar på hjul och pumpas med ett långt handtag, vilket gör den snabb vid däckbyte. En flaskdomkraft är kompakt och lyfter tungt rakt uppåt. Den passar lastbilar, husbilar och jobb där det finns plats på höjden.",
      },
      {
        q: "Hur sköter jag en hydraulisk domkraft?",
        a: "Håll den ren och torr och förvara den nersänkt. Kontrollera oljenivån om den tappar tryck eller lyfter ojämnt, och fyll på med domkraftsolja, aldrig bromsvätska.",
      },
    ],
  },
  "dorrar-dorrbeslag": {
    intro: [
      "Här finns dörrar och det som sitter på dem: skjutdörrar i ladugårdsstil, vikdörrar, svängdörrar och garderobsdörrar, skenor och beslag för skjutdörrar, karmsatser för dörrar som går in i väggen, handtag och mekaniska kodlås och panikbeslag för utrymning. Till garaget finns öppnare, fjädrar och tätningslister, och till lagret remsgardiner i klar plast.",
      "En skjutdörr på utsidan av väggen behöver fri vägg vid sidan av öppningen, minst lika bred som dörren. Kontrollera också att beslaget klarar dörrens vikt och tjocklek, och att det finns reglar i väggen att skruva i. En dörr som försvinner in i väggen sparar mer plats men kräver att väggen byggs om.",
      "Mekaniska kodlås öppnas med en sifferkod och behöver varken batteri eller ström. De passar förråd, grindar och dörrar som delas av familjen eller personalen. Mät dörrens tjocklek innan du väljer, för låset monteras genom dörrbladet.",
      "Garageportens fjädrar är hårt spända. Låt en montör byta dem om du saknar erfarenhet.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur lång skena behöver jag till skjutdörren?",
        a: "Ungefär dubbla dörrbredden, så att dörren kan skjutas helt åt sidan. För två dörrar som möts på mitten behövs plats på båda sidor om öppningen. Är väggen kort finns beslag där dörrarna går om lott.",
      },
      {
        q: "Är kodlåset säkert nog för ytterdörren?",
        a: "Ett mekaniskt kodlås är praktiskt för förråd, grind och personaldörr. Till en bostads ytterdörr kan försäkringen kräva ett godkänt lås, så fråga ditt försäkringsbolag först.",
      },
      {
        q: "Vad är ett panikbeslag?",
        a: "En stång tvärs över dörren som öppnar den när någon trycker på den, utan nyckel. Det används på utrymningsdörrar i lokaler. Fråga den som ansvarar för brandskyddet vilken standard som gäller hos er.",
      },
    ],
  },
  "el-installation": {
    intro: [
      "Material och verktyg för elarbete, felsökning och egna elsystem. Här finns elskåp och kopplingsdosor, dragfjäder och dragtråd som får kabeln genom röret, kabelskalare och kabelsökare, värmekameror och termometrar, frekvensomriktare för trefasmotorer och delar till 12-voltssystem, solceller och små vindkraftverk.",
      "IP-klassen säger hur väl en kapsling står emot damm och vatten. IP44 räcker under tak, medan IP65 eller högre behövs där regn och spolvatten kommer åt. Välj ett skåp som är större än du behöver i dag, så finns plats för fler komponenter senare.",
      "En värmekamera visar ytans temperatur som färger i en bild. Den används för att hitta dragiga fönster, dålig isolering, fuktiga ställen och kontakter som blir för varma. Ju fler pixlar sensorn har, desto längre bort kan du stå och ändå se detaljer.",
      "Arbete i den fasta elanläggningen ska göras av ett elinstallationsföretag. Bryt alltid strömmen och kontrollera att det är spänningslöst innan en dosa öppnas.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Får jag dra el själv?",
        a: "Nej, ny fast installation ska göras av ett registrerat elinstallationsföretag. Däremot får du till exempel byta en trasig strömbrytare om du har kunskapen. Elsäkerhetsverket beskriver på sin webbplats vad som är tillåtet.",
      },
      {
        q: "Vad gör en frekvensomriktare?",
        a: "Den styr varvtalet på en trefasmotor och ger en mjuk start. En omriktare som matas med enfas gör att motorn kan köras även där det saknas trefas. Välj efter motorns märkström i ampere, inte bara efter effekten.",
      },
      {
        q: "Vad är en dragfjäder?",
        a: "En lång, böjlig stav eller tråd som skjuts genom elröret. Kabeln fästs i änden och dras tillbaka genom röret. Glasfiber leder inte ström och glider lätt i böjar.",
      },
    ],
  },
  elverktyg: {
    intro: [
      "Elverktyg för bygget, verkstaden och hobbyrummet. Här finns bandsågar för trä och metall, bordssågar, metallkapsågar, kärnborrmaskiner, magnetborrmaskiner, rivningshammare, gipsslipar, betongslipar, väggfräsar, överfräsar och hyvlar, och inspektionskameror som ser in i väggar, rör och motorer.",
      "Materialet avgör valet. En kärnborrmaskin med diamantkrona tar stora hål i betong och tegel, till exempel för ventilation och avlopp. Till stålbalkar används en magnetborrmaskin som håller sig fast på balken. Ska du göra spår för kabel i en stenvägg är en väggfräs snabbare än mejsel.",
      "En bandsåg för metall går långsammare än en för trä, och bladets tänder väljs efter godsets tjocklek. På en bordssåg är klyvbredden viktig om du ska dela skivor. Batteriverktyg är smidiga på stegen, men kontrollera om batteri och laddare ingår.",
      "Använd skyddsglasögon, hörselskydd och andningsskydd. Betongdamm innehåller kvarts som är farligt att andas in, så koppla dammsugare eller vatten till maskinen.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Våt eller torr kärnborrning, vad ska jag välja?",
        a: "Våtborrning är skonsammare mot borrkronan och behövs i armerad betong. Torrborrning är enklare inomhus och fungerar i tegel, lättbetong och annat mjukt murverk. Kontrollera att både maskinen och kronan är gjorda för det sätt du väljer.",
      },
      {
        q: "Kan jag använda gipsslipen på gamla väggar?",
        a: "Ja, den slipar spackel och gammal färg på väggar och tak. I äldre hus kan färgen innehålla bly, så ta reda på det innan du slipar. Koppla alltid på utsug och använd andningsskydd.",
      },
      {
        q: "Vad ska jag titta på hos en inspektionskamera?",
        a: "Sondens tjocklek avgör var den kommer in, och kabelns längd hur långt den når. En styrbar spets gör det lättare att se åt sidan. Kontrollera också hur tätt objektivet är om den ska användas i rör.",
      },
    ],
  },
  "farg-tapet": {
    intro: [
      "Allt runt målningen, från skyddet på golvet till linjerna på parkeringen. Här finns målartält som fångar färgdimman, vagnar och stavar som målar raka linjer med sprayburk, självhäftande tapet, presenningar, tejpdispensrar och sandbläster för det som ska bli rent innan det målas. Färgsprutor har en egen sida.",
      "Ett målartält håller dammet borta från den våta ytan och färgen borta från allt annat. Välj storlek efter det som ska målas, med plats att gå runt det med sprutan. Vädra alltid och använd andningsskydd med rätt filter, också när tältet står ute.",
      "Linjer blir raka om underlaget är torrt och sopat. Märk ut med ett snöre först, håll jämn fart och måla en provlinje på en kartong. Asfalt suger mer färg än betong, så räkna med mer sprayfärg första gången.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver jag ett målartält?",
        a: "Ja, om du sprutar inne, i garaget eller nära något som inte får bli prickigt. Ett litet popup-tält räcker till modeller och detaljer, medan ett större rymmer möbler. Ett tält med golv och nätfönster fångar dimman och släpper ändå in luft.",
      },
      {
        q: "Hur målar jag raka linjer på asfalt?",
        a: "Sopa rent, spänn ett snöre och följ det med en linjemålare för sprayburk. Vagnen håller burken i rätt höjd, så att linjen blir lika bred hela vägen. Måla när det är torrt och minst tio grader varmt, och vänta med att köra på färgen tills den är genomtorr.",
      },
      {
        q: "Fäster självhäftande tapet på min vägg?",
        a: "På en slät, torr och målad vägg, ja. På struktur, nymålat eller tapet som redan släpper fäster den sämre. Prova en bit i ett hörn och vänta ett dygn. Börja uppifrån och stryk ut luften med en mjuk skrapa.",
      },
      {
        q: "Vad är skillnaden mellan sandbläster och slipning?",
        a: "Sandblästern skjuter korn med tryckluft och når in i hörn, gängor och svetsar där ett slippapper inte kommer åt. Den tar rost och gammal färg snabbt men kan skada tunn plåt och mjukt trä. Bär täckande hjälm och handskar, och använd ett skåp till små delar.",
      },
    ],
  },
  "flakboxar-pickuptillbehor": {
    intro: [
      "Här finns utrustning för pickupen, skåpbilen, lastbilen och släpet. Låsbara flaklådor håller verktygen torra och på plats, dieseltankar med pump gör att du kan tanka maskiner ute på jobbet, och laststänger, flakställ och nätpresenning håller lasten stilla.",
      "Mät flaket innan du väljer låda. Kontrollera bredden mellan hjulhusen, höjden till flakkanten och att locket kan öppnas helt. Aluminium väger lite och rostar inte, medan stål tål hårdare slag. Gasfjädrar håller locket uppe när du har händerna fulla.",
      "En dieseltank med 12 V-pump ansluts till bilens batteri. Fyll den bara med det bränsle den är gjord för, surra den ordentligt och ta reda på vilka regler som gäller när du kör bränsle på väg. Tänk också på vikten: en liter diesel väger drygt 0,8 kg.",
      "Laststänger spänns mellan sidorna i skåpbilen eller på flaket och hindrar lasten från att glida framåt när du bromsar. Mät innerbredden och jämför med stångens längd.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Är flaklådan vattentät?",
        a: "En tätningslist runt locket stänger ute regn och damm, men en flaklåda är inte gjord för att spolas med högtryckstvätt. Kontrollera i beskrivningen att lådan har list, och lägg känsliga verktyg i en egen väska.",
      },
      {
        q: "Kan jag använda dieseltanken till bensin?",
        a: "Nej, inte om det inte uttryckligen står i beskrivningen. Bensinångor är explosiva och kräver tank och pump som är gjorda för det.",
      },
      {
        q: "Hur fäster jag lådan på flaket?",
        a: "Lådan skruvas genom botten eller fästs i flakets kanter. Kontrollera att inget sitter under flaket innan du borrar, och täta hålen så att vatten inte tränger in.",
      },
    ],
  },
  "foretag-proffs": {
    intro: [
      "Företag & Proffs samlar utrustning för dig som driver restaurang, kafé, butik, salong eller en verksamhet med labb. Avdelningen har sidorna Storkök & restaurang, Butik, evenemang & trafik, Kabelskydd, Salong & spa och Vård & labb.",
      "Till köket finns arbetsbord, diskbänkar och hyllor i rostfritt stål, fritös, stekbord, värmelådor och kylmontrar. Till butiken och evenemanget finns avspärrningsstolpar, kabelskydd, kundkorgar, kassalådor och mässdiskar. Till salongen finns schamposkålar och stolar, och till labbet mikroskop, vågar och mätare.",
      "Kontrollera el, vatten och mått innan du beställer stor utrustning. En maskin för storkök kan kräva trefas eller en egen säkring, och diskbänkar behöver avlopp på rätt plats. Mät dörrar och trappor så att varan går in.",
      "Den som serverar eller säljer mat ska registrera verksamheten hos kommunen, som också svarar på frågor om ytor och material som kommer i kontakt med livsmedel.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan vi handla som företag?",
        a: "Ja. Svenska företag och ekonomiska föreningar kan öppna ett företagskonto, och då visas priserna utan moms. Villkoren finns på sidan Villkor för företagskonto. Det går också bra att handla som vanlig kund.",
      },
      {
        q: "Passar maskinerna även hemma?",
        a: "Ja, mycket fungerar i ett vanligt kök eller garage. Proffsmaskiner är ofta större, låter mer och kan kräva en starkare säkring, så läs effekten och måtten i beskrivningen först.",
      },
    ],
  },
  garageinredning: {
    intro: [
      "Få ordning i garaget, förrådet och verkstaden. Här finns arbetsbänkar, hyllor och skåp i stål, väggpaneler med krokar, ställ för däck, redskap och dunkar, golv i plattor eller på rulle och öppnare till garageporten.",
      "Börja med väggarna. Det som kommer upp från golvet gör garaget större, och en väggpanel med krokar låter dig flytta om när behoven ändras. Skruva fast hyllor som ska bära tungt i väggen, och lägg det tunga längst ner.",
      "Golvplattor som knäpps ihop läggs direkt på betongen utan lim och går att ta upp igen. Öppna plattor släpper igenom vatten och grus, medan släta är lättare att sopa. En matta på rulle täcker en hel bilplats på en gång.",
      "En arbetsbänk ska stå stadigt och ha rätt höjd för dig. Justerbara ben är praktiskt om flera ska använda bänken. Har du bensin, lack eller lösningsmedel hemma finns gula skåp för brandfarliga vätskor.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilket golv ska jag välja till garaget?",
        a: "Plattor är enkla att lägga och byta en och en. Kontrollera att de tål bilens vikt och en domkraft. Kör du in med snö och salt är öppna plattor praktiska, eftersom vattnet rinner undan under golvet.",
      },
      {
        q: "Hur mycket bär hyllorna?",
        a: "Bärförmågan anges per hyllplan och gäller när lasten är jämnt fördelad. Skruva fast hyllan i väggen, följ monteringsanvisningen och ställ den på ett plant golv.",
      },
      {
        q: "Kan jag montera garageportsöppnaren själv?",
        a: "Ja, om porten är rätt balanserad och du följer anvisningen. Porten ska gå lätt att lyfta för hand innan öppnaren kopplas på. Jämför portens höjd, bredd och vikt med uppgifterna i beskrivningen.",
      },
    ],
  },
  "glass-is-dessertmaskiner": {
    intro: [
      "Maskiner för glass, slush, is och sött. Här finns slushmaskiner för kiosk och hem, mjukglassmaskiner och glassmaskiner med inbyggd kompressor, maskiner som gör is till drinkar eller fina snöflingor, sockervaddsmaskiner till kalaset och chokladsmältare till fondue och konfekt.",
      "En glassmaskin med kompressor kyler själv, så du slipper frysa in en skål dagen innan och kan göra en ny omgång direkt. En slushmaskin kyler och rör om tills drycken blir till mjuk is. Blandningen behöver tillräckligt med socker, annars fryser den till en klump.",
      "Till försäljning är kapaciteten per timme viktig. Räkna på hur mycket du säljer en varm dag och välj maskin efter det. Kontrollera också måtten och effekten, och lämna luft runt maskinen så att kompressorn får ventilation.",
      "Låt en maskin med kompressor stå upprätt några timmar efter leverans, gärna ett dygn, innan du startar den. Diska delarna som kommer i kontakt med maten före första användningen.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur lång tid tar det att göra slush?",
        a: "Räkna med allt från en halvtimme till ett par timmar beroende på maskinen, mängden och hur kall blandningen är från början. Häll i kylskåpskall dryck, så går det fortare.",
      },
      {
        q: "Kan jag använda läsk utan socker i slushmaskinen?",
        a: "Dryck utan socker fryser till hård is i stället för att bli mjuk slush. Använd dryck med socker eller följ receptet i bruksanvisningen. Alkohol sänker fryspunkten och gör att det tar längre tid.",
      },
      {
        q: "Hur gör jag rent maskinen?",
        a: "Töm behållaren, kör igenom ljummet vatten med milt diskmedel och skölj. Ta isär de delar som går att lossa och låt dem torka. Säljer du till andra ska maskinen rengöras varje dag.",
      },
    ],
  },
  "golv-golvverktyg": {
    intro: [
      "Golv och verktygen som lägger det. Här finns självhäftande vinylgolv i trämönster och marmormönster, underlag för laminat och trägolv, plattor och mattor som kopplas ihop för garage, altan och våta utrymmen, manuella kakelskärare och sugkoppar som gör tunga plattor lättare att lyfta.",
      "Självhäftande vinylplattor läggs på ett jämnt, torrt och dammfritt golv. Ojämnheter syns igenom, så spackla först. Skär plattorna med kniv och börja mitt i rummet, så blir kanterna lika breda på båda sidor.",
      "Golvunderlag dämpar stegljud och tar upp små ojämnheter under laminat och parkett. Underlag med ångspärr används på betong, där fukt kan vandra uppåt. Läs golvtillverkarens krav innan du väljer tjocklek.",
      "En manuell kakelskärare ritsar och bryter plattan utan damm och buller. Välj en som är längre än din platta, och tänk på diagonalen om du ska skära snett.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan jag lägga vinylgolv ovanpå det gamla golvet?",
        a: "Ja, om det gamla golvet sitter fast, är plant och rent. Fyll fogarna i ett kakelgolv med spackel först, annars syns de igenom. Lägg inte självhäftande plattor på fuktig betong.",
      },
      {
        q: "Hur räknar jag ut hur mycket golv jag behöver?",
        a: "Multiplicera rummets längd med bredden och lägg till ungefär tio procent för spill. Har rummet vinklar eller ska du lägga golvet snett går det åt mer.",
      },
      {
        q: "Klarar kakelskäraren granitkeramik?",
        a: "Ja, om skärhjulet är av hårdmetall och plattan inte är tjockare än vad som anges i beskrivningen. Ritsa en gång med jämnt tryck och bryt sedan. Små utsågningar kräver en vinkelslip med diamantklinga.",
      },
    ],
  },
  handverktyg: {
    intro: [
      "Handverktyg för verkstaden, bygget och snickeriet. Här finns momentnycklar, hylsnyckelsatser och spärrnycklar, skruvstycken och tvingar som håller arbetet på plats, nitmutterverktyg, krymptänger och gängsatser, vattenpass och korslinjelaser, rörtänger, kakelskärare och städ för smide.",
      "En momentnyckel ser till att skruven dras lagom hårt. Välj den efter momentet du behöver: nyckeln ska helst arbeta mitt i sitt område. Rätt moment för hjulmuttrarna står i bilens instruktionsbok. Skruva tillbaka nyckeln till sitt lägsta värde efter användning, så håller fjädern sin noggrannhet.",
      "I en hylsnyckelsats är det hylsornas mått och fästets storlek som avgör. En kvarts tum är smidigt för små skruvar, tre åttondelar för bilen och en halv tum för det som sitter hårt. Kontrollera om satsen har millimeter, tum eller båda.",
      "Ett skruvstycke ska vara tungt och fastskruvat i en stadig bänk. Till limning av trä behövs tvingar i par, och hellre för många än för få.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan vanliga hylsor och krafthylsor?",
        a: "Krafthylsor är tjockare, oftast mörka och gjorda i segare stål som tål slagen från en mutterdragare. Blanka hylsor är gjorda för handkraft och kan spricka i en slående maskin.",
      },
      {
        q: "Hur ofta ska en momentnyckel kalibreras?",
        a: "En vanlig rekommendation är en gång om året eller efter 5000 klick, och direkt om du tappat den. För hobbybruk räcker det långt att förvara den avlastad och aldrig använda den för att lossa skruvar.",
      },
      {
        q: "Vad gör ett nitmutterverktyg?",
        a: "Det fäster en gängad mutter i tunn plåt där det inte går att gänga. Du borrar ett hål, sätter i nitmuttern och drar ihop handtagen. Sedan skruvar du i en vanlig skruv.",
      },
    ],
  },
  "hantverk-somnad": {
    intro: [
      "För dig som skapar själv eller driver en liten verkstad. Här finns drejskivor, värmepressar för tröjor, kepsar och muggar, vinylskärare, lasergravörer, knappmaskiner, utrustning för screentryck, pressar för läder, valsverk och polermaskiner för smycken, airbrush och hopfällbara sybord.",
      "Vill du trycka på tröjor är en plan värmepress grunden. Vinyl skärs till med en vinylskärare och pressas fast, medan sublimering färgar in trycket i tyg av polyester och i belagda muggar. Screentryck lönar sig när du ska göra samma tryck i stora serier.",
      "En drejskiva med fotpedal låter dig styra farten och ha båda händerna i leran. Kontrollera skivans storlek och hur mycket lera motorn orkar med. En mindre skiva räcker långt för den som är nybörjare.",
      "Lasergravörer kräver respekt. Använd skyddsglasögon som passar laserns våglängd om maskinen saknar hölje, ventilera bort röken och lämna den aldrig utan uppsikt.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilket tyg fungerar för sublimering?",
        a: "Sublimering kräver polyester, helst vit eller ljus. På bomull fäster färgen inte, och då är värmeöverföringsvinyl ett bättre val. Muggar måste ha en yta som är gjord för sublimering.",
      },
      {
        q: "Vad kan en vinylskärare göra?",
        a: "Den skär ut bokstäver och former i självhäftande vinyl, tygvinyl och tunn kartong efter en bild från datorn. Med den gör du dekaler, skyltar och tröjtryck. Kontrollera vilka program och filformat skäraren stöder.",
      },
      {
        q: "Vilken storlek på märken kan en knappmaskin göra?",
        a: "Bara den storlek som formen är gjord för. Välj en maskin med utbytbara former om du vill göra märken i olika mått, och köp knappdelar i samma mått som formen.",
      },
    ],
  },
  "hemelektronik-tillbehor": {
    intro: [
      "Tillbehör för hemmabion, spelrummet, datorn och nätverket. Här finns rack och skåp för servrar och nätverk, TV-lyftar och TV-stativ, projektordukar, takhögtalare, rattställ och racingstolar för simulatorspel, vätskekylning till datorn och höljen för 3D-skrivare.",
      "Ett rack mäts i enheter, som skrivs U. Räkna ihop höjden på din utrustning och lägg till plats för kylning och sådant du köper senare. Ett öppet rack ger god luftväxling och är lätt att komma åt, medan ett skåp med dörr och lås skyddar mot damm och obehöriga.",
      "Rattstället ska passa din ratt och dina pedaler. Kontrollera hålbilden, om det finns fäste för växelspak och hur mycket stället går att justera. En stark ratt med direktdrift kräver ett stadigare ställ än en enkel ratt.",
      "En TV-lyft höjer och sänker TV:n med fjärrkontroll, så att den kan gömmas i en möbel eller vid sängens fotända. Välj efter TV:ns vikt, storlek och fästets hålmönster, som kallas VESA.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad betyder U på ett serverrack?",
        a: "U är ett höjdmått. En enhet är 44,45 mm hög, och ett rack med 12U rymmer tolv enheter. Utrustningens höjd anges på samma sätt, så det är bara att lägga ihop.",
      },
      {
        q: "Passar rattstället min ratt?",
        a: "Jämför rattens hålbild med ställets. Ställ för simulatorspel har ofta hål för de vanliga rattmärkena, men mät för säkerhets skull. Kontrollera även att pedalplattan rymmer dina pedaler.",
      },
      {
        q: "Behöver takhögtalare en förstärkare?",
        a: "Ja, passiva högtalare behöver en förstärkare. Välj en som klarar högtalarnas effekt och impedans, och räkna med antalet högtalare som ska kopplas in.",
      },
    ],
  },
  "hogtryckstvattar-rengoring": {
    intro: [
      "Utrustning för att göra rent, både på uppfarten och i smyckeskrinet. Här finns högtryckstvättar på batteri och med bensinmotor, ytrengörare, teleskopstavar, slangvinda och utbytespumpar till den högtryckstvätt du redan har, och ultraljudsrengörare för smycken, verktyg, förgasare och vinylskivor.",
      "En ytrengörare, också kallad terrasstvätt, är en rund kåpa med roterande munstycken som kopplas till högtryckstvätten. Den rengör altan, uppfart och stenplattor jämnt och utan att det stänker. Kontrollera att kopplingen, trycket och flödet passar din tvätt.",
      "En batteridriven högtryckstvätt behöver varken vägguttag eller lång sladd och passar cykeln, båten och balkongen. Trycket är lägre än i en stor tvätt. Det är skonsammare mot lack och trä men räcker inte till hårt sittande smuts på betong.",
      "En ultraljudsrengörare skakar loss smuts med små bubblor i vatten och kommer åt där en borste inte når. Värme och lite diskmedel hjälper till.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad kan jag rengöra med ultraljud?",
        a: "Smycken i guld och silver, glasögon, klockarmband i metall, verktyg, munstycken och motordelar. Undvik pärlor, opaler och andra mjuka stenar, limmade föremål och klockor som inte är vattentäta.",
      },
      {
        q: "Passar ytrengöraren min högtryckstvätt?",
        a: "Jämför tre saker: kopplingens storlek, tvättens tryck i bar och flödet i liter per minut. De ska ligga inom det som ytrengöraren är gjord för. En adapter kan behövas om kopplingen är av en annan typ.",
      },
      {
        q: "Kan jag byta pump på högtryckstvätten?",
        a: "Ja, om axelns diameter och längd och hålbilden på flänsen stämmer med motorn. Jämför också varvtalet, trycket och flödet med den gamla pumpen.",
      },
    ],
  },
  "husbil-husvagn": {
    intro: [
      "Tillbehör som gör livet i husbilen och husvagnen enklare. Här finns trappor att fälla ut eller ställa vid dörren, stödplattor, nivåkilar och stabilisatorer som får vagnen att stå stadigt, takfläktar, överdrag för vintern, solskydd till markisen, skydd till dörren och linjära ställdon för luckor och lådor.",
      "Börja med att ställa vagnen plant i längdled och sidled med kilar och vattenpass. Sänk sedan stödbenen på plattor, så att de inte sjunker i mjuk mark. Stödben ska stabilisera vagnen, inte lyfta den.",
      "Ett överdrag skyddar mot smuts, lavar och sol under vintern. Mät vagnens längd och höjd med markis och takluckor, och välj ett material som släpper ut fukt. Tvätta och torka vagnen innan du drar på överdraget.",
      "En takfläkt drar ut varm luft och fukt från köket och duschen. Den monteras i ett urtag i taket och drivs av bodelsbatteriet. Mät öppningen innan du beställer.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken trappa passar min husbil?",
        a: "Mät avståndet från marken till dörröppningen när vagnen står uppställd. En infällbar trappa skruvas fast under tröskeln, medan en lös trappa kan flyttas. Kontrollera maxlasten och om du vill ha ledstång.",
      },
      {
        q: "Vad används ett linjärt ställdon till?",
        a: "Det är en elmotor som skjuter ut och drar in en stång. I husbilen används det till luckor, sängar, takfönster och TV-fästen. Välj efter slaglängd, kraft och om ditt system har 12 eller 24 V.",
      },
      {
        q: "Vilken storlek på överdrag ska jag välja?",
        a: "Mät vagnens längd utan dragstång och jämför med måtten i beskrivningen. Storleken anges ofta i fot, och en fot är 30,48 cm. Ett överdrag som är lite för stort går att spänna åt, men ett för litet går inte att stänga.",
      },
    ],
  },
  "jakt-fiske": {
    intro: [
      "Utrustning för jakt, fiske och skytte. Här finns gömslen och jakttält, vridbara jaktstolar, viltlyft och viltvagn, isfisketält i olika storlekar, vagnar med ballonghjul för strandfisket, håvar och färdiga fiskeset, mål för bågskytte och pumpar och kompressorer för luftgevär som laddas med tryckluft.",
      "Ett isfisketält skyddar mot vinden och gör att du kan sitta längre på isen. Ett isolerat tält håller värmen bättre, men sörj för ventilation om du har en värmare igång. Förankra tältet innan du går in, för vinden tar lätt tag i det.",
      "I ett jakttält är det sikten och tystnaden som räknas. Kontrollera höjden på fönstren från den stol du använder, och ställ gärna upp tältet i god tid så att viltet vänjer sig. Följ jaktlagen, fiskereglerna och markägarens villkor där du är.",
      "Luftgevär av typen PCP fylls med luft till högt tryck. En handpump räcker för enstaka fyllningar, medan en kompressor är bekvämare om du skjuter ofta. Kontrollera vapnets maxtryck och använd torr, ren luft.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur tjock ska isen vara för ett isfisketält?",
        a: "Räkna med minst 10 cm fast kärnis för en person till fots, och mer för en grupp med tält och utrustning. Kontrollera isen med ispik hela vägen ut, ha isdubbar runt halsen och gå aldrig ensam.",
      },
      {
        q: "Kan jag använda en vanlig kompressor till ett PCP-gevär?",
        a: "Nej, en verkstadskompressor når bara en bråkdel av trycket. Det behövs en handpump eller högtryckskompressor som är gjord för ändamålet.",
      },
      {
        q: "Rullar strandvagnen i lös sand?",
        a: "Ja, breda ballonghjul fördelar vikten så att vagnen inte gräver ner sig. Lasta det tunga över axeln, och skölj av hjul och axlar efter en dag vid saltvatten.",
      },
    ],
  },
  kassaskap: {
    intro: [
      "Ett kassaskåp håller pass, kontanter, smycken, dokument och reservnycklar samlade och låsta. Här finns skåp som öppnas med kod, fingeravtryck eller nyckel, väggkassaskåp att bygga in, deponiskåp med inkast för dagskassan och nyckelskåp för företag, föreningar och bilhandlare.",
      "Välj storlek efter det du ska låsa in. Mät pärmen, datorn eller mappen som ska få plats och jämför med skåpets innermått, som alltid är mindre än yttermåtten. Det är lätt att underskatta behovet, så ta hellre en storlek större.",
      "Skruva fast skåpet i golv eller vägg. Ett löst skåp går att bära ut, hur bra låset än är. Ställ det torrt och utom synhåll, gärna där det inte märks från ett fönster.",
      "Byt ut koden från fabriken direkt, och spara reservnyckeln på ett annat ställe än i skåpet. Skriv aldrig koden på en lapp i närheten.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad händer om batteriet tar slut?",
        a: "Öppna med reservnyckeln och byt batterier. Koden brukar finnas kvar i minnet, men prova den med dörren öppen innan du stänger skåpet igen.",
      },
      {
        q: "Kan jag förvara vapen i kassaskåpet?",
        a: "Nej, vapen ska låsas in i ett säkerhetsskåp som är godkänt för det. Kassaskåpen här är gjorda för värdesaker och dokument. Polisen beskriver på sin webbplats vad som krävs.",
      },
      {
        q: "Är ett kassaskåp brandsäkert?",
        a: "Ett vanligt kassaskåp skyddar i första hand mot stöld. Vill du skydda papper mot brand ska det tydligt stå i beskrivningen att skåpet eller väskan som följer med är gjord för det. Förvara ändå kopior av viktiga dokument på ett annat ställe.",
      },
    ],
  },
  "kompressorer-tryckluft": {
    intro: [
      "Här finns det som hör tryckluften till, i bilen och i verkstaden: bärbara kompressorer för 12 V, pumphuvuden till större kompressorer, slangvindor och luftslang, rör och kopplingar för en fast tryckluftsledning och verktyg som luftslagnyckel, häftpistol, spikpistol, sandbläster och blåspistol.",
      "Verktygen styr vilken kompressor du behöver. Titta på luftflödet i liter per minut, inte bara trycket. En häftpistol drar lite luft, medan en sandbläster och en stor slagnyckel kräver mycket hela tiden. Kompressorn ska ge mer än verktyget förbrukar.",
      "En slangvinda håller slangen borta från golvet och drar in den av sig själv. Med en fast ledning får du uttag där du arbetar. Lägg rören med lutning och en vattenavskiljare i slutet, så samlas inte kondensvatten i verktygen.",
      "Till luftgevär som laddas med högt tryck finns särskilda kompressorer. De är inte gjorda för verktyg.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Kan en kompressor för 12 V driva verktyg?",
        a: "Den är gjord för att pumpa däck, bollar och luftmadrasser. Verktyg behöver ett större och jämnare flöde från en kompressor med tank.",
      },
      {
        q: "Hur ofta ska kompressorn tömmas på vatten?",
        a: "Öppna ventilen i botten av tanken efter varje användning eller minst en gång i veckan. Kondensvatten som blir kvar ger rost och hamnar till slut i verktygen.",
      },
      {
        q: "När behöver jag byta pumphuvud?",
        a: "När kompressorn inte längre kommer upp i tryck, låter mer än förut eller släpper olja i luften. Jämför effekt, varvtal, antal cylindrar och hålbild med den gamla pumpen innan du beställer.",
      },
    ],
  },
  kontorstillbehor: {
    intro: [
      "Tillbehör för kontoret, skolan, lagret och hemmakontoret. Här finns monitorarmar, lådor och tangentbordshållare att fästa under skrivbordet, whiteboard i glas, arkivskåp och fack för post och dokument, etikettskrivare, laminatorer, pappersskärare och bindningsmaskiner, bokvagnar och ställ för tidskrifter och broschyrer.",
      "En monitorarm lyfter skärmen till rätt höjd och frigör bordet. Skärmens överkant ska vara ungefär i ögonhöjd, så slipper du böja nacken. Kontrollera skärmens vikt och hur tjock bordsskiva fästet klarar.",
      "En etikettskrivare med termotryck behöver ingen färg, bara rullar med rätt etiketter. För fraktsedlar är formatet 4 x 6 tum vanligt. Kontrollera att skrivaren fungerar med din dator och det program du skickar från.",
      "En whiteboard i glas blir ren utan skuggor av gammal penna, men kräver starka magneter. Till en gipsvägg behövs fästen som klarar tavlans vikt.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Passar monitorarmen min skärm?",
        a: "Titta efter fyra skruvhål på skärmens baksida. Avståndet mellan dem är oftast 75 x 75 eller 100 x 100 mm och kallas VESA. Kontrollera skärmens vikt utan fot och jämför med armens maxvikt.",
      },
      {
        q: "Vad är skillnaden mellan varmlaminering och kallaminering?",
        a: "Varmlaminering smälter ihop en plastficka runt papperet. Kallaminering fäster en självhäftande film med tryck och används för foton, vinyl och tryck som inte tål värme.",
      },
      {
        q: "Behöver etikettskrivaren bläck?",
        a: "Nej, en termoskrivare värmer fram texten på etiketten. Därför behövs termoetiketter. Förvara dem mörkt och svalt, eftersom de bleknar i solljus.",
      },
    ],
  },
  "kottkvarnar-charkuteri": {
    intro: [
      "Här finns maskiner och redskap för dig som tar hand om kött själv: köttkvarnar med vev eller motor, korvsprutor, skärmaskiner för pålägg, kött och ost, köttmörare, hamburgerpressar och bandsågar som klarar ben och fryst kött.",
      "En manuell köttkvarn räcker för mindre mängder. Ska du mala vilt eller göra korv för hela vintern är det skönt med motor. Skär köttet i bitar, ta bort senor och håll det ordentligt kallt, så mals det rent i stället för att bli kladdigt.",
      "En korvspruta trycker ut smeten jämnt och med mindre luft än en kvarn med korvhorn. Kontrollera vilka rör som följer med, eftersom rörets mått ska passa fjälstret. Stående modeller tar mindre plats på bänken och är lättare att fylla.",
      "En skärmaskin ger jämna skivor av rökt kött, pålägg och ost. En större klinga klarar större bitar. Använd alltid klämhållaren i stället för handen, och dra ut kontakten innan du gör ren klingan.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur rengör jag köttkvarn och korvspruta?",
        a: "Ta isär delarna direkt efter användning, diska dem för hand i varmt vatten och torka dem helt torra. Kontrollera i bruksanvisningen vad som tål diskmaskin. Smörj rörliga delar med olja som är gjord för livsmedel.",
      },
      {
        q: "Kan jag skära djupfryst kött i skärmaskinen?",
        a: "Låt köttet tina en bit först. Halvfryst kött är lätt att skära tunt, men genomfryst kött och ben kan skada klingan och motorn. Till det behövs en köttbandsåg.",
      },
      {
        q: "Hur stor korvspruta behöver jag?",
        a: "Räkna på hur mycket smet du gör åt gången. Tre till fem liter räcker för hemmet, och för ett jaktlag eller en gårdsbutik är tio liter eller mer bekvämare.",
      },
    ],
  },
  "lyft-transport": {
    intro: [
      "Flytta och lyft tungt utan att slita på ryggen. Här finns säckkärror, trappkärror, plattformsvagnar och servicevagnar, lyftbord på hjul, manuella och elektriska telfrar, palldragare, gafflar till lastare och traktor, kranvågar, lyftmagneter och timmertänger, och spännband, rep och kätting som säkrar lasten.",
      "En säckkärra används för lådor, vitvaror och säckar. Ska du upp för trappor finns kärror med tre hjul på varje sida som kliver uppåt. En plattformsvagn passar när varorna ska långt på plant golv, och ett lyftbord när lasten ska upp i arbetshöjd.",
      "Kontrollera alltid maxlasten och räkna med marginal. Balken som en telfer hänger i måste hålla för lasten och telfern tillsammans. Gå aldrig under hängande last, och använd inte lyftredskap som är slitna eller böjda.",
      "Till pallar finns palldragare och pallgafflar. Mät pallens öppningar innan du väljer, för en europapall har andra mått än amerikanska pallar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken kärra klarar trappor?",
        a: "En trappkärra har tre hjul på varje sida som roterar och tar ett steg i taget. Den gör jobbet lättare, men du bär fortfarande en del av vikten. Maxlasten är ofta lägre i trappa än på plant golv.",
      },
      {
        q: "Behöver en telfer besiktigas?",
        a: "På en arbetsplats ska lyftanordningar kontrolleras regelbundet, och den som lyfter ska ha kunskap om utrustningen. Arbetsmiljöverket beskriver reglerna. Hemma kontrollerar du själv krok, kätting och broms före varje lyft.",
      },
      {
        q: "Hur mycket håller ett spännband?",
        a: "Titta efter tillåten arbetslast, som är mycket lägre än brottstyrkan. Lasten säkras av flera band tillsammans, så räkna ihop dem. Byt ut ett band som har jack, slitna kanter eller skadad spärr.",
      },
    ],
  },
  "matforvaring-koksorganisering": {
    intro: [
      "Gör plats i köket och håll ordning på maten. Här finns skafferiskåp, brödlådor, kryddhyllor och korgar att hänga på skafferidörren, utdragbara lådor och hyllor till köksskåpen, lösningar för hörnskåp och sopkorgar som döljs under bänken. För catering och storkök finns isolerade matlådor, värmelådor och gastronormbehållare.",
      "Utdragbara hyllor gör att du når det som står längst in utan att ligga på knä. Mät skåpets inre bredd, djup och höjd, och tänk på gångjärnen som sticker in en bit. I ett hörnskåp hjälper en karusell eller korgar som följer med ut när du öppnar luckan.",
      "En brödlåda släpper in lite luft, så att brödet varken torkar ut eller blir fuktigt så fort. Töm den på smulor och torka av den med jämna mellanrum. Bambu ska torkas med fuktig trasa och inte ligga i vatten.",
      "En isolerad matlåda för catering håller maten varm eller kall utan ström. Förvärm eller kyl lådan först och fyll den helt, så håller temperaturen längre.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur mäter jag för en utdragbar hylla?",
        a: "Mät den fria bredden mellan gångjärnen, inte bara skåpets innerbredd. Mät sedan djupet från bakvägg till lucka. Jämför med måtten i beskrivningen och ha gärna en centimeters marginal.",
      },
      {
        q: "Vad betyder GN 1/1?",
        a: "GN, gastronorm, är en standard för behållare i storkök. GN 1/1 är 530 x 325 mm, och de andra storlekarna är delar av den. Därför passar behållarna i vagnar, ugnar och serveringsbänkar av olika märken.",
      },
      {
        q: "Var finns behållare för torrvaror till husdjur?",
        a: "Här finns behållare i rostfritt stål för hundmat. Foderautomater och matskåp för hund och katt ligger under Mat & Vattenskålar i avdelningen Husdjur.",
      },
    ],
  },
  mattor: {
    intro: [
      "Mattor för vardagsrummet, hallen och kontoret. Här finns tvättbara mattor, plyschmattor med lång lugg, dörrmattor och entrémattor med halkfri baksida, japanska tatamimattor som viks ihop, mattplattor och halkskydd att lägga under mattan. Golvplattor till garaget och våtrummet finns under Golv & golvverktyg.",
      "Välj storlek efter möblerna. Vardagsrummet ser lugnare ut om åtminstone soffans främre ben står på mattan. Under ett matbord ska mattan räcka så långt att stolarna står kvar på den när du drar ut dem.",
      "En tvättbar matta passar där det spills och där det finns barn eller husdjur. Kontrollera att den får plats i din tvättmaskin och följ tvättrådet. En entrématta gör nytta om den är så lång att man hinner ta ett par steg på den.",
      "En tatamimatta av vassgräs är en traditionell japansk golvmatta. Den används under en futon eller vid yoga och meditation. Håll den torr och vädra den ibland.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur hindrar jag mattan från att glida?",
        a: "Lägg ett mattunderlägg under. Det greppar mot både golvet och mattan och gör den mjukare att gå på. Klipp till underlägget så att det är ett par centimeter mindre än mattan runt om.",
      },
      {
        q: "Kan mattan ligga på golvvärme?",
        a: "En tunn matta fungerar oftast, men en tjock matta stänger inne värmen. Läs golvtillverkarens råd, särskilt för trägolv och laminat.",
      },
      {
        q: "Hur får jag en ny matta att ligga plant?",
        a: "Rulla mattan åt andra hållet en stund eller lägg något tungt på hörnen över natten. I ett varmt rum går det fortare. Stryk aldrig en matta med gummibaksida.",
      },
    ],
  },
  "pool-spa": {
    intro: [
      "Tillbehör för poolen, spabadet och bastun. Här finns poolpumpar, sandfilter och patronfilter, värmepumpar, poolduk och solskydd, stegar och räcken, rengöringsredskap, locklyft och trappa till spabadet, soldusch, isbadkar, bastuaggregat och infraröd bastu.",
      "Pump och filter ska passa ihop och räcka till poolens storlek. Räkna ut poolens volym i kubikmeter först. En vanlig tumregel är att vattnet ska hinna passera filtret minst två gånger per dygn. Välj inte en pump som är starkare än filtret klarar.",
      "Ett täcke med bubblor minskar avdunstningen och hjälper solen att värma vattnet. Lägg det med bubblorna nedåt och klipp till kanten efter poolen. Täcket är inget skydd för barn. Finns det små barn i närheten behövs staket eller ett lock som går att låsa.",
      "Ett bastuaggregat väljs efter rummets volym. Ungefär 1 kW per kubikmeter är en vanlig utgångspunkt, och mer om bastun har stora glasytor. Låt en elektriker koppla in aggregatet.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor poolpump behöver jag?",
        a: "Ta poolens volym i liter, dela med antalet timmar det får ta att cirkulera vattnet och jämför med pumpens flöde. Sex till åtta timmar är vanligt. Kontrollera också att filtret är gjort för det flödet.",
      },
      {
        q: "Vad är skillnaden mellan sandfilter och patronfilter?",
        a: "Ett sandfilter rensas genom att vattnet körs baklänges, och sanden byts med några års mellanrum. Ett patronfilter spolas rent för hand och tar mindre plats. Filterbollar kan användas i stället för sand och väger mycket mindre.",
      },
      {
        q: "Hur varm blir en infraröd bastu?",
        a: "Den värmer kroppen direkt med strålning, så luften behöver inte bli lika varm som i en vanlig bastu. Temperaturen ligger ofta på omkring 50 grader. Drick vatten och börja med korta pass.",
      },
    ],
  },
  pumpar: {
    intro: [
      "Pumpar för hus, tomt, båt och verkstad. Här finns djupbrunnspumpar, brunnspumpar med trycktank, dränkbara pumpar för smutsvatten, avloppspumpar och kvarnpumpar för toalett i källaren, cirkulationspumpar för värmesystemet, 12-voltspumpar för husbil och båt, dieselpumpar och vakuumpumpar.",
      "Ta först reda på hur högt vattnet ska lyftas. En pump som står ovanför vattnet kan i praktiken bara suga från ungefär sju meters djup. Ligger vattenytan djupare behövs en djupbrunnspump som sänks ner i brunnen. Räkna också med höjden upp till kranen och förlusten i rören.",
      "Flöde och tryck hänger ihop: ju högre pumpen ska lyfta, desto mindre vatten ger den. Titta därför på flödet vid just din höjd, inte bara på maxvärdet. För smutsvatten är det viktigt hur stora partiklar pumpen släpper igenom.",
      "El och vatten ska hållas isär. Anslut dränkbara pumpar via jordfelsbrytare, och låt en elektriker göra fasta anslutningar.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är en hydroforpump?",
        a: "En pump med trycktank som håller jämnt tryck i huset. När du öppnar en kran tas vatten först ur tanken, och pumpen startar när trycket sjunker. Det ger färre starter, vilket är skonsamt för motorn.",
      },
      {
        q: "Vilken pump behövs till en toalett i källaren?",
        a: "En kvarnpump som maler ner papper och avfall och pumpar det genom ett smalt rör upp till avloppet. Kontrollera lyfthöjden och antalet inlopp. Våtservetter och tops ska aldrig spolas ner.",
      },
      {
        q: "Kan jag pumpa bensin med en dieselpump?",
        a: "Nej. Bensinångor är explosiva och kräver en pump som är gjord för bensin. Använd pumpen bara till de vätskor som anges i beskrivningen.",
      },
    ],
  },
  "salong-spa": {
    intro: [
      "Inredning och utrustning för frisörsalongen, hudvårdsrummet och dig som arbetar hemma hos kunden. Här finns schampostol och schamposkålar, salongsstol, salongsstation med lådor och skåp, mattor med urtag för stolen, handduksvärmare, sminkväska på hjul och rullbord i rostfritt stål.",
      "En schamposkål ska kopplas till vatten och avlopp. Planera platsen innan du beställer och kontrollera anslutningarnas mått. Saknas vatten där du arbetar finns bärbara schamposkålar med pump och hinkar.",
      "En stol med hydraulpump höjs med foten, så att du kan arbeta med rak rygg. Kontrollera maxvikten, stolsfotens diameter och att salongsmattan har urtag i samma form. En mjuk matta gör stor skillnad för den som står hela dagen.",
      "Välj ytor som är lätta att torka av och som tål de medel du använder. Hårfärg som får torka in kan ge fläckar, så torka bort den direkt.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver schamposkålen fast vatten?",
        a: "En fast skål ansluts till varmt och kallt vatten och till avlopp, och det arbetet bör en VVS-installatör göra. En bärbar skål har egen pump och behållare och passar hemma hos kunden eller i en tillfällig lokal.",
      },
      {
        q: "Var hittar jag hårtorkar och andra tillbehör?",
        a: "Torkhuv och tillbehör för håret finns under Hår & Rakning i avdelningen Skönhet & Hälsa. Där finns också en egen sida för massagebänkar och behandlingsbänkar.",
      },
    ],
  },
  "staket-grindar": {
    intro: [
      "Staket och stängsel för trädgården, gården och arbetsplatsen. Här finns svetsat nät och hönsnät på rulle, stolpar och verktyg som slår ner och drar upp dem, trädgårdsgrindar, motorer till skjutgrinden, elstängsel, tillfälliga staket och vikbara säkerhetsgrindar. Insynsskydd har en egen sida.",
      "Maskornas storlek avgör vad nätet stoppar. Små maskor behövs för kycklingar, medan större maskor räcker för hund och får. Gräv gärna ner nätet en bit eller vik ut det längs marken där djur försöker gräva sig under.",
      "Sätt hörnstolparna först och spänn en lina mellan dem. Stolpar av stål slås ner med en stolpdrivare, medan stolpar av trä håller längre i ett stolpfäste ovanför jorden. Räkna med tätare stolpar i backar och på blåsiga ställen.",
      "Kontrollera reglerna innan du bygger. Ett plank kan kräva bygglov, och ett insynsskydd nära gränsen bör du stämma av med grannen.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver jag bygglov för staket?",
        a: "Ett lågt och glest staket kräver normalt inte bygglov, men ett högt och tätt plank gör det ofta. Kommunen tolkar reglerna, så fråga byggnadsnämnden innan du sätter upp något.",
      },
      {
        q: "Hur fungerar ett elstängsel?",
        a: "Ett aggregat skickar korta strömstötar genom tråden. Djuret får en obehaglig men ofarlig stöt och lär sig hålla avstånd. Jorda aggregatet väl, håll gräset borta från tråden och sätt upp varningsskyltar.",
      },
      {
        q: "Passar grindöppnaren min skjutgrind?",
        a: "Jämför grindens vikt och längd med det som öppnaren är gjord för. Grinden ska gå lätt att skjuta för hand innan motorn kopplas på. Klämskydd och fotoceller gör den säkrare.",
      },
    ],
  },
  "stegar-stallningar": {
    intro: [
      "Stegar för hemmet, bygget och vinden. Här finns teleskopstegar som skjuts ihop, multistegar som blir trappstege, anliggande stege eller arbetsbock, trappstegar och stegpallar, arbetsplattformar, vindstrappor, brandstegar och tillbehör som stegstöd och fotjämnare.",
      "Välj höjd efter var du ska nå. En anliggande stege ska sticka upp ungefär en meter ovanför takfoten om du ska kliva av, och stå med omkring 75 graders lutning. På en trappstege står du aldrig på översta steget.",
      "Kontrollera att varje steg i en teleskopstege klickar i lås innan du kliver upp. Ställ stegen på fast, plant underlag, och använd stegstöd eller fotjämnare i trappor och på ojämn mark. Har du mycket att göra på samma höjd är en arbetsplattform både säkrare och skönare för fötterna.",
      "Håll alltid stegen borta från elledningar. Aluminium leder ström.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken lutning ska en stege ha?",
        a: "Ungefär 75 grader. Ett enkelt sätt är att ställa stegens fot en meter ut från väggen för varje fyra meter upp.",
      },
      {
        q: "Är en teleskopstege stadig?",
        a: "Ja, om stegen är låsta och den står rätt. Den fjädrar lite mer än en vanlig stege. Kontrollera maxlasten och torka rören rena från damm och grus, så fungerar låsningen.",
      },
      {
        q: "Hur mäter jag för en vindstrappa?",
        a: "Mät höjden från golvet till vindens golv, öppningens längd och bredd och den plats som trappan behöver när den fälls ut. Jämför med måtten i beskrivningen innan du sågar upp hålet.",
      },
    ],
  },
  "storkok-restaurang": {
    intro: [
      "Utrustning för restaurangen, kaféet, matvagnen och föreningsköket. Här finns arbetsbord, diskbänkar och hyllor i rostfritt stål, fritös, stekbord och pizzavärmare, värmelådor och värmemontrar, kylmontrar, ismaskiner och slushmaskiner, grönsaksskärare, stavmixrar, öltorn och stora kastruller.",
      "Rostfritt stål är lätt att hålla rent och tål varma kärl. Ett arbetsbord med stänkskydd ställs mot väggen, och ett utan kan stå mitt i rummet. Med justerbara fötter står bordet plant även om golvet lutar mot brunnen.",
      "Kontrollera elen innan du beställer. Fritöser, stekbord och värmeskåp drar mycket ström och kan behöva en egen säkring. Kylmontrar och ismaskiner behöver luft runt kompressorn, och en större ismaskin ska ha vatten och avlopp i närheten.",
      "En verksamhet som serverar mat ska registreras hos kommunen. Fråga gärna om kraven på ytor, handfat och avlopp innan du inreder köket.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor fritös behöver jag?",
        a: "Räkna på hur många portioner du gör i timmen. En liten fritös räcker för kaféet, medan en med dubbla kärl låter dig fritera fisk och potatis var för sig. Filtrera eller byt oljan när den mörknar.",
      },
      {
        q: "Kan jag ha ett rostfritt arbetsbord hemma?",
        a: "Ja, det passar i tvättstugan, bageriet och hobbyköket. Torka av längs med slipningen och undvik medel med klor, som kan ge fläckar.",
      },
      {
        q: "Vad behövs till en matvagn?",
        a: "Räkna med serveringslucka, vattentank, handfat, kyla och en plats för varmhållning. Ta kontakt med kommunen tidigt, både om livsmedelskontrollen och om tillståndet för platsen.",
      },
    ],
  },
  svetsning: {
    intro: [
      "Svetsar och det som behövs runt dem. Här finns MIG-svetsar, TIG-svetsar och kombisvetsar, plasmaskärare, punktsvetsar för plåt och batterier, svetsbord, vagnar, lägesställare för runda arbetsstycken, svetsskärmar och svetsfiltar, tråd, lödstationer och utsug för lödrök.",
      "MIG är lätt att lära sig och passar plåt, balk och bilreparationer. Med gasfri rörtråd kan du svetsa utomhus utan gasflaska. TIG ger fina, precisa fogar i tunn plåt och rostfritt men kräver mer övning. Svetsning med elektrod, MMA, klarar grovt gods och en yta som inte är helt ren.",
      "Välj svets efter plåtens tjocklek och din säkring. En hög ström är till liten nytta om huset har klena säkringar, så kontrollera vad maskinen kräver. Ett svetsbord med hål för tvingar gör det lättare att hålla delarna i rätt vinkel.",
      "Använd svetshjälm, handskar och kläder som täcker huden. Häng upp en svetsskärm så att ingen tittar in i ljuset, lägg en svetsfilt över det som kan brinna och ha brandsläckare framme. Stanna kvar en stund efter att du slutat.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken svets passar en nybörjare?",
        a: "En MIG-svets, gärna en som klarar både gas och gasfri tråd. Tråden matas fram av sig själv, så du kan ägna dig åt fogen. Öva på spillbitar i samma tjocklek som det du ska svetsa.",
      },
      {
        q: "Kan jag svetsa aluminium?",
        a: "Ja, med en TIG-svets som ger växelström (AC) eller en MIG-svets med spolpistol och aluminiumtråd. Kontrollera att det anges i beskrivningen, för en vanlig MIG-svets klarar det inte.",
      },
      {
        q: "Vad används en batteripunktsvets till?",
        a: "Till att fästa nickelband på battericeller utan att hetta upp dem, vilket är svårt med lödkolv. Den används när man bygger eller lagar batteripaket.",
      },
    ],
  },
  "takracken-lastbarare": {
    intro: [
      "Mer plats på bilen och motorcykeln. Här finns takräcken och tvärbalkar i aluminium, takboxar, takväskor och takkorgar, skidhållare, lastnät och en vattentank med dusch för takräcket. Till motorcykeln finns toppboxar, sadelväskor och stöd.",
      "Takräcket måste passa bilen. Det finns räcken för bilar med upphöjd reling, med tät reling och utan reling. Mät också avståndet mellan fästpunkterna och jämför med räckets längd.",
      "Räkna på vikten. Bilens taklast, som du hittar i instruktionsboken, gäller för räcke, box och last tillsammans. Räcket har en egen gräns, och det är det lägre värdet som gäller. Lägg det tunga i bagaget och det lätta på taket.",
      "En takbox skyddar mot regn och smuts och går att låsa. En takkorg passar skrymmande saker som tål väta, och då behövs nät eller spännband. Kör lugnare med last på taket, och dra åt fästena igen efter en stund.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilket takräcke passar min bil?",
        a: "Titta först på taket. En upphöjd reling går det att sticka handen under, en tät reling ligger an mot taket, och utan reling fästs räcket i dörröppningen. Jämför sedan måtten och beskrivningen med din bil.",
      },
      {
        q: "Hur fort får jag köra med takbox?",
        a: "Följ hastigheten som anges i bruksanvisningen för boxen och räcket. Bilen blir högre, drar mer bränsle och påverkas av sidvind, så sakta ner på broar och öppna sträckor.",
      },
      {
        q: "Åt vilket håll ska skidorna ligga?",
        a: "Lägg skidorna med spetsarna bakåt, så minskar både luftmotstånd och ljud. Kontrollera att bakluckan går att öppna innan du drar åt.",
      },
    ],
  },
  "tradgardsanlaggning-konstgras": {
    intro: [
      "Material för gångar, rabatter och uppfarter. Här finns rabattkanter i galvaniserat stål, cortenstål och plast, markduk och geotextil, grusgaller, konstgräs, trampplattor och trägångar på rulle, dammduk och dammluftare och barriärer som håller vattnet borta vid skyfall.",
      "Duken väljs efter platsen. Vävd ogräsduk stoppar ogräs i rabatter och släpper igenom vatten. Geotextil av fiberduk läggs under grus och sten, så att gruset inte sjunker ner i jorden. Lägg skarvarna omlott och fäst kanterna med markspik.",
      "Grusgaller håller gruset på plats på uppfarten och gör det lättare att gå och cykla. Underlaget avgör resultatet: gräv ur, lägg fiberduk och packa ett bärlager innan gallret kommer på. Fyll sedan med grus till strax över kanten.",
      "En rabattkant gör gräsklippningen enklare och hindrar gräset från att vandra in i rabatten. Cortenstål får en rostbrun yta som skyddar stålet under, men den kan färga av sig på ljusa plattor i början.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Behöver jag markduk under konstgräs?",
        a: "Ja, på mark. Den hindrar ogräs från att växa upp. Lägg ett plant, packat underlag med stenmjöl, sedan markduk och gräset överst. På en altan räcker det att ytan är ren och har avrinning.",
      },
      {
        q: "Hur djupt ska rabattkanten sitta?",
        a: "Slå ner den så att den står stadigt och sticker upp ett par centimeter. Då stannar gräset utanför och gräsklipparen når ändå fram. Vill du ha en upphöjd rabatt väljer du en högre kant.",
      },
      {
        q: "Hur stor dammduk behöver jag?",
        a: "Ta dammens längd, lägg till dubbla djupet och ungefär en halv meter i varje ände. Räkna bredden på samma sätt. Ta bort vassa stenar och lägg en skyddsduk under gummiduken.",
      },
    ],
  },
  tradgardsmaskiner: {
    intro: [
      "Maskiner och redskap för trädgård, skog och gård. Här finns motorsågar, stångsågar, häcksaxar och trimrar, jordfräsar och jordborrar, lövblåsar, gräsmatteluftare, räfsor och vagnar att dra efter traktorn eller fyrhjulingen, plattvibratorer, sågverk för motorsåg, snöskyfflar och tankar för bränsle.",
      "Bensindrivna maskiner är starka och fungerar långt från närmaste uttag, men kräver service och rätt bränsle. Batteridrivna är tystare och startar direkt. Väger du mellan dem, tänk på hur stor tomten är och hur ofta du använder maskinen.",
      "En jordfräs luckrar upp land och nya rabatter. Börja grunt och kör igenom en gång till. En gräsmatteluftare gör hål i gräsmattan så att vatten och luft når rötterna. Lufta på våren eller tidig höst när jorden är fuktig.",
      "Använd hjälm med visir, hörselskydd, sågskyddsbyxor och stövlar när du sågar. Den som använder motorsåg i arbetet ska ha motorsågskörkort.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan jordfräs och jordborr?",
        a: "En jordfräs bearbetar hela ytan när du ska så eller plantera. En jordborr gör ett runt hål rakt ner, till exempel för staketstolpar och träd. Fråga Ledningskollen om kablar och rör innan du borrar.",
      },
      {
        q: "Vilket bränsle ska jag använda i en tvåtaktsmotor?",
        a: "Färdigblandad alkylatbensin för tvåtakt är skonsam mot både motorn och dig. Blandar du själv ska du följa bruksanvisningen: för lite olja förstör motorn, och för mycket ger rök. Blanda bara så mycket som går åt den närmaste månaden.",
      },
      {
        q: "Kan jag såga egna brädor med motorsåg?",
        a: "Ja, med ett motorsågsverk som styr sågen längs stocken. Använd klyvkedja, en stark såg och god tid. Det fungerar för plank, bjälkar och bordsskivor.",
      },
    ],
  },
  "trall-racken": {
    intro: [
      "Räcken och golv till altanen, trappan och balkongen. Här finns ledstänger och trappräcken för utomhusbruk, stolpar och vajer till vajerräcke, klämmor och stolpar för glasräcke, balusterstänger till träräcket och trallplattor som knäpps ihop ovanpå ett befintligt golv.",
      "Mät trappans höjd, djup och antal steg innan du väljer. Ett ställbart räcke anpassas efter lutningen. Kontrollera också underlaget: i betong används expanderbult, i trä genomgående skruv, och en ledstång på vägg ska sitta i regel eller murverk.",
      "Materialet styr skötseln. Aluminium rostar inte och väger lite. Rostfritt stål passar vid kusten, gärna i kvaliteten 316. Smidesjärn är tungt och klassiskt men behöver bättras med färg när ytan skadats.",
      "Höjden på räcket och öppningarna i det styrs av Boverkets regler, så att ingen faller igenom eller ramlar över. Kontrollera vad som gäller för din altan innan du bygger.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur högt ska ett räcke vara?",
        a: "Ungefär 90 cm är vanligt för trappor i småhus, och för balkonger högre upp krävs mer. Boverkets byggregler och din kommun talar om vad som gäller hos dig.",
      },
      {
        q: "Hur tätt ska vajrarna sitta?",
        a: "Så tätt att ett barn inte kan ta sig igenom. Högst 10 cm är den vanliga gränsen, och vajrarna måste vara väl spända eftersom de ger efter. Vågräta vajrar går att klättra på, så välj ett annat räcke där små barn vistas.",
      },
      {
        q: "Kan trallplattor läggas direkt på balkongen?",
        a: "Ja, på ett plant underlag med avrinning. De knäpps ihop utan verktyg och går att ta upp när du ska göra rent under dem.",
      },
    ],
  },
  "vard-labb": {
    intro: [
      "Utrustning för labbet, skolan, kliniken och den som är nyfiken. Här finns mikroskop och stereomikroskop, mätare för pH och TDS, precisionsvåg, centrifuger, laboratoriestativ, labbvagnar, kärl för flytande kväve, anatomiska modeller och ögondusch.",
      "Ett vanligt mikroskop belyser provet underifrån och visar celler, bakterier och tunna snitt. Ett stereomikroskop förstorar mindre men ger djup i bilden och plats att arbeta, vilket passar smycken, elektronik och insekter. Ett trinokulärt mikroskop har ett extra rör för kamera.",
      "En pH-mätare behöver kalibreras med buffertlösning, och elektroden ska förvaras fuktig. Skölj den med avjoniserat vatten mellan proven. Räkna med att elektroden behöver bytas med tiden.",
      "Flytande kväve ger köldskador och tränger undan syret i luften. Använd skyddshandskar och visir, och arbeta i ett ventilerat rum.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vilken förstoring behöver jag?",
        a: "För växtceller och blod räcker 400 gånger. Bakterier kräver 1000 gånger och immersionsolja. Högre siffror än så ger sällan fler detaljer, eftersom ljusets våglängd sätter gränsen.",
      },
      {
        q: "Kan utrustningen användas i vården?",
        a: "Utgå från att den är gjord för utbildning, hobby och laboratoriearbete. För diagnos och behandling av patienter krävs CE-märkta medicintekniska produkter, så kontrollera det innan du beställer till vården.",
      },
      {
        q: "Vad visar en TDS-mätare?",
        a: "Mängden lösta ämnen i vattnet, till exempel salter och mineraler, i ppm. Den används till akvarier, odling i vatten och för att se när ett vattenfilter behöver bytas. Den visar inte om det finns bakterier.",
      },
    ],
  },
  "varme-ventilation-ac": {
    intro: [
      "Utrustning för att värma, kyla och vädra hus, garage, växthus och verkstad. Här finns kanalfläktar, väggfläktar, takfläktar och golvfläktar, slang och galler för ventilation, infravärmare, dieselvärmare och värmekanoner, fördelare för golvvärme, sotningssatser och rör och mätare till luftkonditionering.",
      "En kanalfläkt sitter i ventilationsröret och väljs efter rörets diameter och luftflödet i kubikmeter per timme. Räkna ut rummets volym och hur ofta luften ska bytas. Ett kolfilter tar bort lukt men bromsar flödet, så välj en starkare fläkt om du använder filter.",
      "En fläkt som drar ut luft behöver också friskluft in, annars blir det undertryck. I ett hus med eldstad kan det göra att röken går åt fel håll.",
      "Värmekanoner och dieselvärmare förbränner bränsle. Använd dem bara med god ventilation eller med avgaserna ledda ut ur rummet, och ha alltid en kolmonoxidvarnare.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stor kanalfläkt behöver jag?",
        a: "Multiplicera rummets längd, bredd och höjd och sedan med antalet gånger luften ska bytas per timme. Välj en fläkt med marginal, för böjar, lång slang och filter minskar flödet.",
      },
      {
        q: "Kan jag själv arbeta med köldmediet i en luftvärmepump?",
        a: "Nej, den som arbetar med fluorerade köldmedier ska vara certifierad, och köldmediet får aldrig släppas ut. Slangar, vågar och återvinningsmaskiner är till för den som har rätt behörighet.",
      },
      {
        q: "Vad gör en golvvärmefördelare?",
        a: "Den delar upp det varma vattnet på golvvärmens slingor och låter dig ställa in flödet i varje rum. Välj en med samma antal grenar som du har slingor, och kontrollera att kopplingarna passar rörets diameter.",
      },
    ],
  },
  verkstadsmaskiner: {
    intro: [
      "Maskiner för dig som bygger, reparerar och tillverkar. Här finns verkstadspressar och dornpressar, svarvar för metall och trä, bänkborrpressar, planhyvlar och frässlädar, maskiner som bockar, valsar och klipper plåt, blästerskåp, spånsugar, lasergravörer, vinylskärare och delar till CNC-maskiner.",
      "Mät platsen och golvet först. En svarv eller press väger mycket och ska stå plant, helst fastskruvad. Kontrollera också spänningen: det finns maskiner för vanligt vägguttag och maskiner som kräver trefas eller en frekvensomriktare.",
      "Till en verkstadspress väljs tryckkraften efter de lager och bussningar du ska pressa. På en svarv är det avståndet mellan dubbarna och diametern över bädden som bestämmer hur stora arbetsstycken som får plats. En planhyvel ger jämntjocka brädor, och hyvelbredden avgör vilket virke du kan köra.",
      "Roterande maskiner tar tag i lösa kläder, handskar och långt hår. Använd skyddsglasögon, ta ur chucknyckeln innan du startar och koppla spånsug till träbearbetningen.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan planhyvel och rikthyvel?",
        a: "En planhyvel, även kallad tjocklekshyvel, gör brädan lika tjock överallt. En rikthyvel gör en sida plan och rak. Är virket skevt behöver du rikta en sida först, annars följer skevheten med.",
      },
      {
        q: "Hur många ton behöver pressen?",
        a: "För hjullager och bussningar på personbil räcker ofta tolv till tjugo ton. En mindre press passar remskivor, små lager och modellbygge.",
      },
      {
        q: "Behöver jag kompressor till blästerskåpet?",
        a: "Ja, skåpet drivs med tryckluft. Blästring kräver stort luftflöde, så jämför skåpets behov i liter per minut med vad kompressorn ger.",
      },
    ],
  },
  verkstadsutrustning: {
    intro: [
      "Utrustning för bilverkstaden, lantbruket och garaget där du mekar själv. Här finns fettsprutor, oljesugar och tråg för spillolja, pumpar och tankar för bränsle, lastramper, hjulvagnar, motorstativ och krypbrädor, fjäderbenskompressorer och hylsnycklar, och uppblåsbara lackboxar med fläkt.",
      "Ett oljebyte blir renare med en oljesug som drar upp oljan genom oljestickans rör, eller med ett tråg på hjul som rullas in under bilen. Spillolja är farligt avfall och ska aldrig hällas i avloppet.",
      "Lastramper väljs efter fordonets vikt och flakets höjd. Ju längre ramp, desto flackare lutning och desto lättare är det att få upp gräsklipparen, motorcykeln eller snöskotern. Fäst rampen i släpet så att den inte glider.",
      "Med hjulvagnar går det att flytta en bil i sidled i ett trångt garage. En uppblåsbar lackbox håller dammet borta när du lackerar, men du behöver ändå andningsskydd med rätt filter och luft som ventileras ut.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Var lämnar jag spilloljan?",
        a: "På kommunens återvinningscentral, i en tät och märkt dunk. Blanda den inte med bensin, glykol eller bromsvätska, för då blir den svår att återvinna.",
      },
      {
        q: "Vad är en fjäderbenskompressor?",
        a: "Ett verktyg som trycker ihop fjädern så att stötdämparen kan bytas. Fjädern har stor kraft, så arbeta enligt anvisningen och låt en verkstad göra jobbet om du är osäker.",
      },
      {
        q: "Hur lång lastramp behöver jag?",
        a: "Räkna med att rampen ska vara ungefär tre till fyra gånger så lång som höjden på flaket. För ett fordon med låg markfrigång behövs en ännu längre.",
      },
    ],
  },
  verktygstillbehor: {
    intro: [
      "Tillbehör som får maskinerna att göra mer. Här finns hålsågar, kärnborr och diamantklingor för betong och stål, sågblad, borr och bits, tappfräsar för stockmöbler, sågbockar och stativ till kapsåg och bordssåg, chuckar och spännhylsor, borrslipare och aluminiumprofiler för egna konstruktioner.",
      "Fästet måste stämma. SDS Plus sitter i vanliga borrhammare, SDS Max i större, och Weldon används i magnetborrmaskiner. Kontrollera också hålets diameter på klingan och maskinens varvtal, som aldrig får vara högre än det klingan är märkt för.",
      "Diamantborr för betong finns för våt och torr borrning. Vatten kyler segmenten och ger längre livslängd, särskilt i armerad betong. Till stål används andra kronor, så läs vad kronan är gjord för.",
      "Ett stativ ger bättre precision än en ostadig bänk. Till långa brädor behövs stöd på båda sidor om sågen, till exempel rullstativ i samma höjd som bordet.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad betyder siffrorna på en aluminiumprofil?",
        a: "De anger profilens mått i millimeter. 2020 är 20 x 20 mm, 2040 är 20 x 40 mm och 4040 är 40 x 40 mm. Muttrar och vinklar ska vara gjorda för samma spårbredd.",
      },
      {
        q: "Vilken hålsåg ska jag ha till betong?",
        a: "En hålsåg med hårdmetallskär och SDS-fäste klarar tegel och lättbetong, till exempel för eldosor. I armerad betong behövs en borrkrona med diamant.",
      },
      {
        q: "Lönar det sig att slipa borr?",
        a: "Ja, ett slött borr bränner och vandrar. En borrslipare ger spetsen rätt vinkel igen. Kontrollera vilka diametrar den är gjord för och om den klarar hårdmetall.",
      },
    ],
  },
  vinschar: {
    intro: [
      "Vinschar och tillbehör för att dra upp, dra loss och dra in. Här finns elvinschar för 12 V till fyrhjuling, terrängbil och släp, handvinschar till båttrailern, handdragare och taljor, och det som hör till: syntetrep, vajer, kastblock, schacklar, fästen och bärgningsremmar.",
      "Välj dragkraft efter fordonets vikt. En vanlig tumregel är minst en och en halv gånger totalvikten, eftersom lera, snö och lutning gör det tyngre. Den angivna dragkraften gäller med repet nästan helt utdraget. När trumman är full drar vinschen svagare.",
      "Syntetrep är lätt och samlar mindre rörelseenergi än vajer om det går av, men det måste skyddas mot vassa kanter och sol. Stålvajer tål nötning bättre men kan få vassa trådar, så använd alltid handskar.",
      "Med ett kastblock går det hälften så fort, men vinschen drar ungefär dubbelt så starkt. Stå aldrig i linje med ett spänt rep, och lägg en filt eller dämpare över det.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Hur stark vinsch behöver jag till fyrhjulingen?",
        a: "Ta fyrhjulingens vikt med förare och last och multiplicera med ett och ett halvt. För en vanlig fyrhjuling hamnar det runt ett ton. En större vinsch väger mer och drar mer ström från batteriet.",
      },
      {
        q: "Räcker bilens batteri till vinschen?",
        a: "Ja, för korta drag med motorn igång. En vinsch drar mycket ström, så låt den vila mellan dragen. Använd kablarna som följer med och sätt en brytare nära batteriet.",
      },
      {
        q: "Vilken vinsch passar båttrailern?",
        a: "En handvinsch med rem räcker för en vanlig fritidsbåt. Utgå från båtens vikt och lägg till marginal för rampens lutning. Är båten tung är en vinsch med växlar lättare att veva.",
      },
    ],
  },
  "vvs-vatten": {
    intro: [
      "Rör, avlopp och vatten för villan, fritidshuset och dig som arbetar med VVS. Här finns avloppsrensare och avloppskameror, verktyg som kapar, bockar, gängar och pressar rör, frostsäkra vattenposter och vattenutkastare, dräneringsrännor och brunnslock, handfat, vattenfilter och varmvattenberedare. Diskhoar & diskbänkar har en egen sida.",
      "Vid stopp i avloppet räcker ofta en enkel rensare med vev. Sitter stoppet långt in behövs en maskin med längre fjäder och skärare, och med en avloppskamera ser du vad som är fel innan du gräver. Välj fjäderns tjocklek efter rörets diameter.",
      "En frostsäker vattenpost stänger vattnet nere i marken och tömmer sig själv, så att den kan stå ute hela vintern. Posten ska stå i dränerande grus, och slangen måste tas bort när det blir kallt.",
      "När rör ska kopplas ihop är det systemet som bestämmer. Pressbackarna måste ha samma profil som kopplingen, till exempel V, M, U eller TH, och gängan måste vara av samma standard.",
      "Du handlar tryggt med Klarna, får fri frakt över 499 kr och har 30 dagars öppet köp.",
    ],
    faq: [
      {
        q: "Vad är skillnaden mellan BSP och NPT?",
        a: "Det är två standarder för rörgängor med olika vinkel och stigning. De passar inte ihop utan adapter, även om de ser lika ut. I Sverige används BSP, ofta skrivet G eller R, medan NPT är amerikansk.",
      },
      {
        q: "Hur får jag bort ett stopp i avloppet?",
        a: "Börja med vattenlåset och en vaskrensare. Hjälper inte det matar du in en rensfjäder med roterande rörelse tills motståndet släpper, och spolar sedan med varmt vatten. Undvik starka kemikalier, som kan skada rören.",
      },
      {
        q: "Får jag koppla in vattnet själv?",
        a: "Att byta blandare eller diskho klarar den som är händig. Nya rör i vägg och golv och arbete i våtrum bör göras av en VVS-installatör, och försäkringen kan kräva det.",
      },
    ],
  },
};

/** Redaktionellt innehåll för en kategori-slug, annars undefined. */
export function categoryContent(slug: string): CategoryContent | undefined {
  return CATEGORY_CONTENT[slug];
}
