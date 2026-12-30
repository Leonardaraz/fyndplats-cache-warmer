// Premium-utvalda huvudgrupper för /butik och hemsidans kategorisektion.
// Mappar Wix-kategorinamn till en uttalad hierarki + curated hero-produkter.
// Eftersom Wix V3 saknar äkta hierarki och hero-bilder per kategori bygger vi
// upplevelsen själva: 1) väl handplockade hero-produkter (clean, ingen text-overlay),
// 2) en kort tagline per kategori, 3) en uttalad underkategori-grupp.

import { cache } from "react";
import { getProducts, getCollections, forListings } from "./products";
import type { Product, Collection } from "./products";
import { categoryInMainNav } from "./category-threshold";
import { avdelningIHuvudmenyn, ordnaAvdelningar } from "./meny-grupper";

export type MainGroup = {
  main: string;          // Wix-katalogens kategorinamn
  tag: string;           // Kort 1-rads tagline för premium UX
  subs: string[];        // Subkategori-namn (måste finnas i Wix-katalogen)
  heroPicks: string[];   // Curated produkt-slugs för hero-bild (clean, premium)
};

// Curated huvudgrupper för /butik- och hemsidans kategorisektioner. Sub-namnen
// MÅSTE matcha Wix V3-katalogens kategorinamn exakt (uppdaterat efter
// omstruktureringen 2026-05-31: 8 huvud + 34 sub). heroPicks är valfria — saknas
// en curated slug i kategorin faller buildGroupCards tillbaka på första rena
// (non-denylisted) produktbilden, så listan behöver inte vara komplett.
export const MAIN_GROUPS: MainGroup[] = [
  {
    main: "Hem & Inredning",
    tag: "Detaljer som lyfter ditt hem",
    // Kategoriflytten 2026-09-30: jul, halloween och fest har egen avdelning
    // (Jul & Högtider), verktygen likaså (Verktyg & Fordon, som heter Verktyg &
    // Maskiner sedan VEVOR-trädet 2026-10-31).
    //
    // VEVOR-trädet lade till nya underkategorier här och i flera avdelningar
    // nedan. De är dolda i Wix tills de har produkter, och buildGroupCards hoppar
    // över en underkategori som saknas, så de dyker upp på /butik av sig själva.
    subs: ["Dekoration & Prydnad", "Konstväxter", "Speglar", "Mattor", "Gardinstänger & gardinskenor", "Belysning", "Taklampor", "Bordslampor", "Golvlampor", "Takfläktar", "Förvaring & Organisering", "Förvaringslådor", "Smyckeskrin & smyckesskåp", "Kassaskåp", "Shoppingvagnar", "Badrumsskåp", "Medicinskåp", "Badrumsspeglar", "Badrum & Hemtextil", "Tvättkorgar", "Torkställningar", "Tvätt & städ", "Elkaminer", "Värmefläktar", "Gnistskydd", "Elementskydd", "Smart hem & säkerhet", "Hemelektronik & tillbehör", "Projektordukar", "Hushållsapparater"],
    heroPicks: ["astronaut-stjarnprojektor"],
  },
  {
    // Skapad i Wix 2026-09-23. Katalogen hade vuxit till 3 300 produkter, varav
    // 1 693 i Hem & Inredning — och 783 av dem låg BARA där, utan underkategori.
    // Nästan alla var möbler: fåtöljer, kontorsstolar, matstolar, soffor. Det
    // fanns ingen möbelkategori alls, så en kund som letade kontorsstol fick
    // bläddra bland lampor och ljusslingor. Möblerna ligger kvar i Hem &
    // Inredning också; Möbler är en ingång till, inte en flytt.
    main: "Möbler",
    tag: "Stolar, soffor och bord till hela hemmet",
    subs: ["Soffor & bäddsoffor", "Bäddsoffor", "Hörnsoffor", "Fåtöljer", "Snurrfåtöljer", "Öronlappsfåtöljer", "Bäddfåtöljer", "Uppresningsfåtöljer", "Gungstolar", "Massagestolar", "Sittpuffar & fotpallar", "Soffbord & småbord", "Sidobord", "TV-bänkar", "Bokhyllor", "Sideboards & vitrinskåp", "Rumsavdelare", "Matbord & stolar", "Matgrupper", "Klaffbord", "Matstolar & köksstolar", "Barstolar", "Barbord", "Pallar", "Bordsben", "Sängar & sovrum", "Nattduksbord", "Sminkbord", "Byråer", "Garderober & klädställ", "Klädställningar", "Sittbänkar & förvaringsbänkar", "Skoskåp & skobänkar", "Skohyllor & skoställ", "Avlastningsbord & konsolbord", "Klädhängare & hallmöbler", "Kontorsstolar", "Gamingstolar", "Knästolar", "Arbetsstolar & sadelstolar", "Skrivbord", "Höj- & sänkbara skrivbord", "Hörnskrivbord", "Hurtsar & arkivskåp", "Whiteboards & anslagstavlor", "Kontorstillbehör"],
    heroPicks: [],
  },
  {
    main: "Kök & Husgeråd",
    tag: "Allt för matlagning och dukning",
    subs: ["Köksmaskiner & Apparater", "Vattenkokare & brödrostar", "Miniugnar & airfryers", "Pizzaugnar", "Kyl & frys", "Ismaskiner", "Glass-, is- & dessertmaskiner", "Slushmaskiner", "Köttkvarnar & charkuteri", "Köksredskap & Tillbehör", "Köksöar & köksvagnar", "Köksskåp & skafferiskåp", "Matförvaring & köksorganisering", "Serveringsvagnar & rullvagnar", "Vinställ & vinkylar", "Vattenfilter", "Soptunnor"],
    heroPicks: ["magnetisk-knivhallare-akacia-vaggmonterad-knivlist", "4-pack-glas-ribbad-design"],
  },
  {
    // Saknades här sedan avdelningen skapades i Wix 2026-06-22, så /butik och
    // startsidans kategorikort visade aldrig trädgården (bara menyn gjorde
    // det). Upptäckt i kontrollen efter kategoriflytten 2026-10-01.
    main: "Trädgård & Utemöbler",
    tag: "Utemöbler, växthus, grill och trädgård",
    subs: ["Utemöbler", "Utesoffor & loungegrupper", "Balkongmöbler", "Trädgårdsbänkar", "Solsängar & solstolar", "Hammockar", "Hängmattor & hängstolar", "Dynboxar & förvaringsboxar", "Grill & Utekök", "Kolgrillar", "Eldkorgar & eldstäder", "Terrassvärmare & Infravärmare", "Pool & spa", "Poolpumpar & poolfilter", "Bastu & bastuaggregat", "Parasoller", "Markiser", "Pergolor", "Paviljonger", "Partytält", "Insynsskydd", "Solskydd & Paviljonger", "Skärmtak & entrétak", "Växthus", "Tunnelväxthus", "Växthus & Odling", "Växtlampor & inomhusodling", "Odlingslådor", "Blomlådor & balkonglådor", "Blomställ & växthyllor", "Komposter", "Trädgårdsskötsel & Bevattning", "Slangvindor", "Trädgårdsmaskiner", "Trädgårdsanläggning & konstgräs", "Rabattkanter", "Markduk & ogräsduk", "Staket & grindar", "Hönsnät & stängsel", "Redskapsbodar & förråd", "Garagetält", "Vedställ & vedbodar", "Trädgårdsdekor & Belysning", "Solcellslampor", "Fågelmatare & fladdermusholkar"],
    heroPicks: [],
  },
  {
    // VEVOR-trädet 2026-10-31. Saknades här till 2026-12-27: avdelningen var
    // dold i Wix när listan skrevs, och ingen fyllde på när varorna kom. /butik
    // och startsidan visade elva av tretton avdelningar.
    main: "Bygg & Renovering",
    tag: "Färg, golv, dörrar, VVS och pumpar",
    subs: ["VVS & vatten", "Pumpar", "El & installation", "Värme, ventilation & AC", "Badrumsrenovering", "Handfat & tvättställ", "Blandare & kranar", "Duschset & takduschar", "Duschväggar & duschdörrar", "Diskhoar & diskbänkar", "Golv & golvverktyg", "Färg & tapet", "Färgsprutor", "Dörrar & dörrbeslag", "Skjutdörrar & skjutdörrsbeslag", "Kodlås & dörrlås", "Brevlådor & paketlådor", "Beslag & järnvaror", "Byggmaterial & byggverktyg", "Akustikpaneler & väggpaneler", "Trall & räcken", "Ledstänger & trappräcken"],
    heroPicks: [],
  },
  {
    main: "Barn & Familj",
    tag: "Genomtänkta favoriter för familjen",
    // Sökordskategorierna 2026-09-24 står här för att /butik ska länka till dem;
    // mega-menyn hämtar dem ur Wix på egen hand.
    subs: ["Leksaker & Spel", "Leksakskök", "Gunghästar & gungdjur", "Baby & Småbarn", "Elbilar för barn", "Motorcyklar för barn", "Sparkcyklar för barn", "Balanscyklar & trehjulingar", "Barnmöbler", "Barnbord & barnskrivbord", "Barnfåtöljer & barnsoffor", "Leksaksförvaring & barnbokhyllor", "Barngrindar", "Utelek & Spel", "Studsmattor", "Klätterställningar", "Gungställningar", "Rutschkanor", "Lekstugor & lektält", "Hoppborgar", "Sandlådor"],
    heroPicks: ["montessori-musikset-i-tra-5-delars", "babygym-i-tra-stabil-aktivitetsstallning"],
  },
  {
    main: "Skönhet & Hälsa",
    tag: "Egentid för hud och välmående",
    subs: ["Hudvård & Ansikte", "Massage & Återhämtning", "Kropp & Välbefinnande", "Hår & Rakning", "Massagebänkar", "Hjälpmedel"],
    heroPicks: ["gua-sha-massagesten-i-akta-jade", "ansiktsroller-massageverktyg-for-ansikte-och-ogon"],
  },
  {
    main: "Husdjur",
    tag: "Det bästa för dina fyrbenta vänner",
    subs: ["Hundbäddar & hundsoffor", "Hundburar", "Hundkojor", "Hundgrindar", "Hundtrappor & hundramper", "Valphagar & hundhagar", "Hundvagnar", "Selar, Koppel & Transport", "Klösträd", "Kattlådor", "Katthus", "Kaninburar & marsvinsburar", "Hamsterburar & gnagarburar", "Hönshus & hönsgårdar", "Fågelburar", "Terrarier", "Mat & Vattenskålar", "Lek & Tillbehör för husdjur", "Kattluckor & hundluckor", "Pälsvård & Skötsel"],
    heroPicks: [],
  },
  {
    main: "Sport & Fritid",
    tag: "Smart utrustning för träning, resa och uteliv",
    subs: ["Träning & Gym", "Hemmagym & kraftstationer", "Hantlar & hantelset", "Träningsbänkar", "Motionscyklar", "Roddmaskiner", "Boxningssäckar", "Pilates & yoga", "Viktvästar", "Träningsmattor & gymgolv", "Träningskläder", "Spel & bordsspel", "Biljardbord & spelbord", "Darttavlor", "Bollsport", "Basketkorgar", "Fotbollsmål", "Tält", "Taktält", "Camping & kylboxar", "Kylboxar & bilkylskåp", "Campingstolar & campingbord", "Friluftsliv & Resa", "Båt & vattensport", "Kajak & SUP", "Jakt & fiske", "Cyklar & cykeltillbehör", "Cykelvagnar & cykelkärror", "Cykelställ", "Hobby & musik", "Musikinstrument", "Hantverk & sömnad"],
    heroPicks: ["digital-bagagevag"],
  },
  {
    // Kategoriflytten 2026-09-30. Säsongsavdelning: står i huvudmenyn och på
    // /butik bara september–januari (lib/meny-grupper.ts).
    main: "Jul & Högtider",
    tag: "Julgranar, juldekor, halloween och fest",
    subs: ["Julgranar", "Juldekoration", "Halloweendekoration", "Kalas & Fest"],
    heroPicks: [],
  },
  {
    // Kategoriflytten 2026-09-30. Verktygen låg under Hem & Inredning och
    // bilprodukterna under Sport & Fritid; Aosom, Jula och Biltema har båda i
    // en egen avdelning. Avdelningen hette Verktyg & Fordon fram till
    // VEVOR-trädet 2026-10-31, då bilen, släpet och elbilsladdningen flyttade
    // till Bil & Garage.
    main: "Verktyg & Maskiner",
    tag: "Elverktyg, handverktyg och verkstadsmaskiner",
    subs: ["Elverktyg", "Verkstadsmaskiner", "Svetsning", "Kompressorer & tryckluft", "Högtryckstvättar & rengöring", "Inspektionskameror & endoskop", "Verktygstillbehör", "Handverktyg", "Hylsnyckelsatser & verktygssatser", "Momentnycklar", "Vattenpass & lasrar", "Skruvstäd & städ", "Verktygsvagnar & verktygslådor", "Lyft & transport", "Säckkärror & transportvagnar", "Telfrar & lyftblock", "Lyftbord & pallyftare", "Stegar & ställningar", "Arbetskläder & skydd"],
    heroPicks: [],
  },
  {
    // VEVOR-trädet 2026-10-31. Bil & släp och Elbilsladdning & solenergi
    // flyttade hit från Verktyg & Maskiner. De andra underkategorierna är dolda
    // i Wix tills de har produkter, så taggen nämner bara det som finns i dag.
    main: "Bil & Garage",
    tag: "Domkrafter, takräcken, vinschar och elbilsladdare",
    subs: ["Domkrafter & billyftar", "Verkstadsutrustning", "Bilverktyg", "Garageinredning", "Arbetsbänkar", "Lagerhyllor & garagehyllor", "Bildelar", "Biltillbehör", "Bilstereo & subwoofers", "Takräcken & lastbärare", "Vinschar", "Flakboxar & pickuptillbehör", "Bensindunkar & bränsletankar", "MC-lyftar & mc-tillbehör", "Bil & släp", "Spännband & lastsäkring", "Husbil & husvagn", "Dieselvärmare", "Elbilsladdning & solenergi", "Elbilsladdare & laddkablar"],
    heroPicks: ["garagedomkraft-2-5-ton-lag-profil"],
  },
  {
    // Sist, som i menyn. Saknades här till 2026-12-27, se Bygg & Renovering ovan.
    main: "Företag & Proffs",
    tag: "Utrustning för storkök, butik, salong och vård",
    subs: ["Storkök & restaurang", "Butik, evenemang & trafik", "Kabelskydd", "Vård & labb", "Salong & spa"],
    heroPicks: [],
  },
];

// ── Kategori-hero-bilder (Unsplash) ───────────────────────────────────────
// Curated lifestyle-hero per kategori (huvud- OCH underkategori), så varje
// /kategori-sida får en vacker, on-brand hjältebild i stället för "första
// produktbilden" (som för Hem & Inredning blev en bukett hjärtballonger —
// granskningens #1 kategori-fel). Kategorier utan curated hero faller fortfarande
// tillbaka på den högst bild-poängsatta produktbilden (categoryHero returnerar "").
//
// Alla bilder är Unsplash License (fri kommersiell användning, ingen attribution
// krävs). Varje rad dokumenterar foto-sidans URL för spårbarhet/attribution.
// Bilderna är visuellt granskade (rätt motiv, inga konkurrent-varumärken) innan
// hårdkodning. images.unsplash.com är whitelistad i next.config.ts.
// Leverera bilden FÖRKROPPAD till kortets bildförhållande (5:4) med center-crop.
// Tidigare (?w=1600&fit=crop utan höjd) returnerade Unsplash källans egna
// landskaps­proportioner (≈3:2), och .butik-cat-img/.kat-hero-img (aspect 5/4,
// object-fit:cover) beskar då bilden en andra gång i webbläsaren → motivet såg
// inzoomat/konstigt beskuret ut (Leonards mobil-rapport). Genom att be Unsplash
// crop:a till exakt 5:4 (w=1600&h=1280) med crop=center matchar levererad bild
// behållaren → ingen dubbelbeskärning, kontrollerad center-framing.
const UNSPLASH = (id: string) =>
  `https://images.unsplash.com/photo-${id}?q=80&w=1600&h=1280&fit=crop&crop=center&auto=format`;

export const CATEGORY_HERO_IMAGES: Record<string, string> = {
  // Skandinavisk vardagsrumsscen, gul fåtölj, mässingslampa, solljus — lugn & premium.
  // https://unsplash.com/photos/1586023492125-27b2c045efd7
  "Hem & Inredning": UNSPLASH("1586023492125-27b2c045efd7"),
  // Laptop, hörlurar, telefon på rent vitt skrivbord — minimal teknik.
  // https://unsplash.com/photos/1498049794561-7780e7231661
  "Elektronik & Tillbehör": UNSPLASH("1498049794561-7780e7231661"),
  // Ljust vitt kök med marmorbänk, citroner, blommor — varmt & inbjudande.
  // https://unsplash.com/photos/1556911220-bff31c812dba
  "Kök & Husgeråd": UNSPLASH("1556911220-bff31c812dba"),
  // Bebis som leker med träleksaker, flat-lay ovanifrån — genomtänkt & mjukt.
  // https://unsplash.com/photos/1515488042361-ee00e0ddd4e4
  "Barn & Familj": UNSPLASH("1515488042361-ee00e0ddd4e4"),
  // Ansiktsbehandling/spa — hud & välmående, varma toner, inget varumärke.
  // https://unsplash.com/photos/1570172619644-dfd03ed5d881
  "Skönhet & Hälsa": UNSPLASH("1570172619644-dfd03ed5d881"),
  // Katt och hund som myser i gräset — varmt & hjärtligt.
  // https://unsplash.com/photos/1450778869180-41d0601e046e
  "Husdjur": UNSPLASH("1450778869180-41d0601e046e"),
  // Vandrare på väg mot snöklädda berg — friluftsliv & äventyr.
  // https://unsplash.com/photos/1551632811-561732d1e306
  "Sport & Fritid": UNSPLASH("1551632811-561732d1e306"),
  // Stilfull kvinna i vinröd kappa med kassar — mode & accessoarer.
  // https://unsplash.com/photos/1483985988355-763728e1935b
  "Mode & Accessoarer": UNSPLASH("1483985988355-763728e1935b"),
  // Utemöbelgrupp på solig gräsmatta, blommor och häck — trädgård & uteliv.
  // https://unsplash.com/photos/Cko-B-3jPjM
  //
  // TRÄDGÅRDSGRENEN SAKNADES HELT. Kartan skrevs 2026-06-01; "Trädgård &
  // Utemöbler" skapades i Wix 2026-06-22 och dess sju underkategorier
  // 2026-08-13 — alltså EFTER, och ingen fyllde på. Utan nyckel faller
  // categoryHero() tillbaka på kategorins högst bild-poängsatta produktfoto,
  // och det byts så fort sortimentet ändras. Sidan visade därför en
  // leverantörs-måttritning på en trädgårdsvagn med måttpilar över hjulen.
  //
  // Bilden är hämtad och GRANSKAD 2026-08-26, inte gissad: 1600×1280 (exakt
  // 5:4, ingen dubbelbeskärning), äkta foto, inga läsbara varumärken.
  "Trädgård & Utemöbler": UNSPLASH("1538307602205-80b5c2ff26ec"),

  // ── Merchandising-sidor (REA & Populära) ────────────────────────────────
  // Auto-fyllda säljytor (ej Wix-avdelningar). Egen curated hero så de får SAMMA
  // breda 5:4 lifestyle-behandling som huvudkategorierna ovan (`.kat-hero-img`).
  // OBS: build-miljön kan INTE nå/förhandsgranska Unsplash (alla bild-värdar 403:ar),
  // så REA pekar medvetet på Mode-sidans VERIFIERADE foto (kvinna med shoppingkassar)
  // för att garantera rätt motiv i stället för en blind gissning — byt till valfritt
  // dedikerat foto på en rad. (Det tidigare "1583454110551"-ID:t var felmärkt "läderväska"
  // men visar i själva verket en gym-scen → används även av subkat "Väskor & Necessärer".)
  "REA": UNSPLASH("1483985988355-763728e1935b"),     // shoppingkassar (verifierat, = Mode-sidan)
  "Populära": UNSPLASH("1561828995-aa79a2db86dd"),   // guldsmycken flat-lay (overifierat — kan bytas)

  // ── Underkategori-hero-bilder ───────────────────────────────────────────
  // Curated lifestyle-hero per underkategori (samma kvalité/stil som huvud-
  // kategorierna ovan). Tidigare föll subsidorna tillbaka på första rena
  // produktbilden (categoryHero() → ""), vilket gav ojämn, ibland tråkig hero.
  // Nu får varje sub en egen on-brand lifestyle-bild → samma upplevelse som
  // huvudkategori-sidorna och /butik-korten.
  //
  // Nyckeln MÅSTE matcha Wix V3-katalogens kategorinamn EXAKT (hämtade live via
  // /categories/v1/categories/query 2026-06-01). Bilderna är Unsplash License
  // (fri kommersiell användning, ingen attribution krävs) och visuellt granskade
  // i contact sheet 2026-06-01 (foto-realistiska, varmt ljus, relevant motiv,
  // inga konkurrent-varumärken/vattenstämplar, inga AI-renders). Levereras crop:ade
  // till 5:4 av UNSPLASH() → matchar .kat-hero-img-behållaren utan dubbelbeskärning.

  // Kök & Husgeråd
  "Köksredskap & Tillbehör": UNSPLASH("1556909211-36987daf7b4d"), // ljust kök, skärbrädor + redskap i kanna
  "Köksmaskiner & Apparater": UNSPLASH("1668910231038-e342ad670789"), // vit köksbänk med små apparater
  "Servering & Glas": UNSPLASH("1560145725-8cbf9768b73a"), // eleganta vinglas på dukat bord

  // Skönhet & Hälsa
  "Hudvård & Ansikte": UNSPLASH("1739980104488-408eff709fff"), // hudvårdsflaskor på ljus yta
  "Massage & Återhämtning": UNSPLASH("1610402601271-5b4bd5b3eba4"), // ryggmassage med varma stenar
  "Hår & Rakning": UNSPLASH("1564141696939-9eb6e957ccfc"), // friskt, böljande hår
  "Kropp & Välbefinnande": UNSPLASH("1535007829477-d13662ffb714"), // lugn självomvårdnad vid fönster

  // Mode & Accessoarer
  "Smycken": UNSPLASH("1561828995-aa79a2db86dd"), // guldsmycken flat-lay
  "Klockor & Solglasögon": UNSPLASH("1629139033414-76f3c0eacf84"), // klocka + solglasögon flat-lay
  "Skor": UNSPLASH("1600185365483-26d7a4cc7519"), // ren sneaker, ljus bakgrund
  "Väskor & Necessärer": UNSPLASH("1583454110551-21f2fa2afe61"), // läderväska, mode

  // Barn & Familj
  "Baby & Småbarn": UNSPLASH("1618842676088-c4d48a6a7c9d"), // staplingsleksak i trä, mjuka toner
  "Leksaker & Spel": UNSPLASH("1596066190600-3af9aadaaea1"), // barn leker med träleksaker

  // Elektronik & Tillbehör
  "Hörlurar & Ljud": UNSPLASH("1546435770-a3e426bf472b"), // hörlurar på stativ
  "Laddare & Kablar": UNSPLASH("1557767382-97b28f5488e7"), // telefon som laddas, minimal
  "Mobiltillbehör": UNSPLASH("1573739022854-abceaeb585dc"), // mobil + tillbehör flat-lay
  "Dator & Gaming": UNSPLASH("1614179924047-e1ab49a0a0cf"), // gaming-setup med RGB-ljus

  // Hem & Inredning
  "Belysning": UNSPLASH("1517991104123-1d56a6e81ed9"), // varm bordslampa
  "Dekoration & Prydnad": UNSPLASH("1623244307563-f9ade3df13c0"), // vas med pampasgräs, minimal
  "Förvaring & Organisering": UNSPLASH("1601330862030-1e08c703ac04"), // flätade förvaringskorgar
  "Hushållsapparater": UNSPLASH("1586208958839-06c17cacdf08"), // ljust kök med apparater
  "Badrum & Hemtextil": UNSPLASH("1616663717839-2fea42e1a1f6"), // mjuka handdukar, badrum
  "Kalas & Fest": UNSPLASH("1556125574-d7f27ec36a06"), // festscen med ljusslingor
  // Julkategorierna föll tillbaka på en produktbild: en hög, smal gran som
  // beskars till en inzoomad bit i den breda hero-rutan (Leonard 2026-09-24).
  // Granskade i exakt UNSPLASH()-beskärningen 2026-09-24, inga varumärken
  // eller figurer med upphovsrätt i bild.
  "Julgranar": UNSPLASH("1642335911245-238e13dcabf2"), // snöad, pyntad gran vid öppen spis
  "Juldekoration": UNSPLASH("1767471662293-55cae5cbea6f"), // snöig trädgård med lysande snögubbar
  // De nya avdelningarna 2026-09-30 lånar sin mest typiska underkategoris bild,
  // granskad samma dag i UNSPLASH()-beskärningen: julgranen vid den öppna spisen
  // och verktygsväggen. Verktyg & Maskiner hette Verktyg & Fordon och behåller
  // verktygsväggen (svarade 200 2026-10-31).
  "Jul & Högtider": UNSPLASH("1642335911245-238e13dcabf2"), // pyntad gran och krans vid öppen spis
  "Verktyg & Maskiner": UNSPLASH("1426927308491-6380b6a9936f"), // organiserad verktygsvägg

  // ── De tre sista avdelningarna (Leonard 2026-11-25) ─────────────────────
  // "ändra så de har stämingsfoto". Bil & Garage, Bygg & Renovering och
  // Företag & Proffs var de enda avdelningarna utan nyckel här och visade en
  // vara: i rutan på startsidan och /butik (Bil & Garage), i menyns stora
  // ruta, i mobilmenyns banderoll och överst på sin kategorisida.
  //
  // Samma granskning som trädgårds- och möbelgrenen: varje bild hämtad på
  // exakt den URL UNSPLASH() bygger (1600×1280), äkta foto, inga läsbara
  // varumärken och inget ansikte. Dessutom sedd i de fyra utsnitt butiken
  // klipper mitt ur originalet: 4:3 (rutan), 5:4 (kategorisidan), 4:5 (datorns
  // meny) och 12:5 (mobilmenyns banderoll). Motivet ligger mitt i bilden i alla
  // tre, så inget utsnitt tappar det.
  //
  // ☠️ unsplash.com gick inte att öppna från byggmiljön (robotspärr), så
  // fotosidorna är inte lästa. Bilderna är sedda på images.unsplash.com, och
  // adresser som börjar photo- där är Unsplashs fria bilder: betalbilderna
  // (Unsplash+) ligger på plus.unsplash.com/premium_photo-.
  //
  // Kandidater som föll: en verkstad med märkesskylt på bilen och däckmärket
  // läsbart, en verktygsvägg med sprejburkens märke i förgrunden, en kapsåg
  // och en borrmaskin med tillverkarens namn, en rörvägg med skylt på polska,
  // ett restaurangkök med grossistens namn på kartongerna och en uppläggning
  // där kockens ansikte syntes i menyns stående utsnitt.
  "Bil & Garage": UNSPLASH("1593699199342-59b40e08f0ac"), // mutterdragare med hylsa på en hjulmutter, lättmetallfälg
  "Bygg & Renovering": UNSPLASH("1562259949-e8e7689d7828"), // roller som målar en vit vägg blå
  "Företag & Proffs": UNSPLASH("1577106263724-2c8e03bfe9cf"), // kock lägger upp på vita tallrikar: händer och förkläde

  // Husdjur
  "Pälsvård & Skötsel": UNSPLASH("1675430426271-d74b542f21e4"), // hund som borstas
  "Selar, Koppel & Transport": UNSPLASH("1530700131180-d43d9b8cc41f"), // hundpromenad i koppel
  "Burar, Kläder & Tillbehör": UNSPLASH("1581888227599-779811939961"), // hund i mysig bädd
  "Mat & Vattenskålar": UNSPLASH("1695023265600-07f536e8ca4c"), // glad hund, husdjurslivsstil
  "Lek & Tillbehör för husdjur": UNSPLASH("1545249390-6bdfa286032f"), // kattunge som leker

  // Sport & Fritid
  // "Träning & Gym" har ingen bild här längre: 1705909237050 visade en svart
  // handväska mot gul bakgrund (granskning 2026-09-30). Sidan visar i stället
  // en hantel ur sortimentet (KATEGORI_HERO_PRODUKT nedan).
  "Friluftsliv & Resa": UNSPLASH("1501555088652-021faa106b9b"), // vandrare med ryggsäck, berg
  "Cyklar & cykeltillbehör": UNSPLASH("1541625602330-2277a4c46182"), // cyklister på väg

  // Trädgård & Utemöbler
  // Grenen skapades i Wix 2026-08-13, efter att den här kartan skrevs, så alla
  // sju saknade nyckel och föll tillbaka på rörliga produktbilder. Varje bild är
  // hämtad på exakt den URL UNSPLASH() bygger och GRANSKAD 2026-08-26 —
  // 1600×1280 (5:4), äkta foto, inga läsbara varumärken, inga personer.
  //
  // Fyra kandidater föll i granskningen och byttes: ett botaniskt palmhus (fel
  // förväntan mot odlingstunnlar), en grill med märket "MUSTANG" läsbart på
  // handtaget, en belysningsbild med skospetsar i nederkanten, och en öde
  // lekställning mot utbränd himmel.
  "Utemöbler": UNSPLASH("1760067537567-f3e1f8ad7ef7"), // loungegrupp på överbyggd terrass
  "Växthus & Odling": UNSPLASH("1770982698899-14e83be16615"), // odlingslådor med odlingstunnel
  "Solskydd & Paviljonger": UNSPLASH("1786654026603-54c654c05c18"), // stort parasoll över sittgrupp
  "Grill & Utekök": UNSPLASH("1782010657321-d33cf96afe57"), // eldkorg med lågor, stolar runt
  "Trädgårdsskötsel & Bevattning": UNSPLASH("1780328868286-9650af900bd5"), // slangvagn mot tegelvägg
  // Trädgårdsdekor & Belysning och Utelek & Spel togs bort 2026-09-30: en
  // nattbild som var nästan helt svart och en mörk gunga i skymning. De visar
  // nu en vald produkt (KATEGORI_HERO_PRODUKT nedan).

  // Möbler
  // Grenen skapades i Wix 2026-09-23. Samma granskning som trädgårdsgrenen:
  // varje bild hämtad på exakt den URL UNSPLASH() bygger, 1600×1280, äkta foto,
  // inga läsbara varumärken. Två kandidater föll: ett skrivbord med en affisch
  // med svordom och en iMac-logga, och en sovrumsbild som var en 3D-rendering.
  // Rumsavdelare saknar medvetet nyckel — ingen kandidat visade en skärm av
  // den sort vi säljer (tyg- och flätpaneler), och en glasvägg vore fel löfte.
  "Möbler": UNSPLASH("1583847268964-b28dc8f51f92"), // ljust vardagsrum, soffa och träbord
  "Kontorsstolar": UNSPLASH("1688578735352-9a6f2ac3b70a"), // ergonomisk kontorsstol i nätväv vid skrivbord
  "Fåtöljer": UNSPLASH("1506332088442-9e0024864f5d"), // senapsgul fåtölj med träarmstöd
  "Soffor & bäddsoffor": UNSPLASH("1555041469-a586c61ea9bc"), // grön sammetssoffa på trägolv
  "Matbord & stolar": UNSPLASH("1615066390971-03e4e1c36ddf"), // matbord i trä med sex stolar
  "Skrivbord": UNSPLASH("1623177623442-979c1e42c255"), // höj- och sänkbart skrivbord i trä
  "Soffbord & småbord": UNSPLASH("1581428982868-e410dd047a90"), // soffbord i trä framför soffa
  "Sängar & sovrum": UNSPLASH("1560185128-e173042f79dd"), // stoppad säng med sängbord
};

// Vald produkt som kategorisidans hero, per kategori-SLUG, där den högst
// poängsatta produktbilden inte duger. Granskat 2026-09-30 över alla 131
// kategorier: vit produkt mot vit bakgrund (hundhagen, värmaren), en tunn
// lampa som knappt syntes, en mopphink med "CAUTION WET FLOOR", en rosa
// gamingstol med kaninöron och leverantörens varumärke på gymstationen.
// Finns produkten inte längre i kategorin faller sidan tillbaka som förut.
export const KATEGORI_HERO_PRODUKT: Record<string, string> = {
  "traning-gym": "hantel-20-kg-sexkantig-gummi",
  "tradgardsdekor-belysning": "ljusslinga-18-m-50-led-lampor-ip44",
  "utelek-spel": "sandlada-med-lekstugetak-124-cm",
  "sandlador": "sandlada-piratskepp-180-cm",
  "gamingstolar": "gamingstol-170-grader",
  "valphagar-hundhagar": "hopfallbar-hundhage",
  "golvlampor": "baglampa-marmorfot-guld-golvlampa",
  "tvatt-stad": "kompakt-torktumlare-franluft-vagg-golv",
  "varmeflaktar": "keramikvarmare-2000-w-termostat-oscillation",
  "elbilsladdning-solenergi": "portabel-elbilsladdare-typ-2-schuko",
  // Runda S15 2026-10-03: den klassiska formen, sits och knädyna på medar.
  "knastolar": "gungande-knastol-gra",
  // Runda S17 2026-12-22: rena bilder av själva varan, utan leverantörens
  // logga (flera mål och rutschkanor bär den på nätet eller sidan).
  "klaffbord": "klaffbord-furu-tva-klaffar-fyra-sex-personer",
  "fotbollsmal": "fotbollsmal-2-pack-hopfallbara-minimal",
  "rutschkanor": "barnrutschkana-133-cm-basketkorg",
  "dieselvarmare": "dieselvarmare-5-8-kw-orange-12-volt-svart-sockel-bluetooth",
  // Runda S18 2026-12-22: varan fristående, utan tillbehören bredvid.
  "vaxthus": "vaxthus-aluminium-skjutdorr-takfonster",
  "tunnelvaxthus": "plastvaxthus-valvt-tak-sex-fonster-295-200",
  // Runda S19 2026-12-27: sedda i 900 px, en och en. Utan leverantörens logga och
  // utan delar utlagda bredvid. Samma bild står i menyn (lib/meny-bild-val.ts).
  "parasoller": "parasoll-265-cm-lutning-vev-himmelsbla-volang",
  "pergolor": "pergola-skjutbart-tak-gra",
  "paviljonger": "pop-up-paviljong-solcellslampor-myggnat-brun",
  "partytalt": "partytalt-hopfallbart-sidovaggar-morkblatt",
  "hammockar": "hammock-tre-liggbadd-gra",
  "hangmattor-hangstolar": "hangstol-med-stall-hopfallbar-korg-gra",
  "solsangar-solstolar": "solsang-hopfallbar-ljusbla-nackkudde",
  "markiser": "gelenkarmsmarkis-vev-vagg-gra",
  "insynsskydd": "insynsskydd-odlingslada-lovmonster-svart",
  "studsmattor": "barntrampolin-justerbart-handtag-hopfallbar-tva-barn",
  "gungstallningar": "gungstallning-fatgunga-gron",
  "taktalt": "taktalt-aluminium-10-fonster-led",
  "talt": "snabbtalt-tva-vuxna-ett-barn-takdel-dubbla-ingangar",
  "sminkbord": "sminkbord-ekfarg-vridbar-spegel-fyra-lador",
  "avlastningsbord-konsolbord": "konsolbord-rotting-tva-lador-hylla-mdf",
  "brevlador-paketlador": "modern-brevlada-morkgra-kuvertfront",
  "ismaskiner": "portabel-ismaskin-12-kg-per-dygn",
  "kladstallningar": "rullande-kladstallning-kolstal-sidokrokar-hjul-bromsar",
  "fargsprutor": "airless-fargspruta-vagn-membranpump-1800-w-22-75-mpa",
  "diskhoar-diskbankar": "diskho-granitkomposit-84-cm-svart",
  "gungstolar": "gungstol-gra-teddy-sidoficka-metall",
  "hundtrappor-hundramper": "hundtrappa-ekfargat-tra-tre-steg-sma-hundar",
  // "bil-garage" stod här 2026-10-31 till 2026-11-25, med en garagedomkraft.
  // Avdelningen har ett stämningsfoto nu (CATEGORY_HERO_IMAGES ovan), och det
  // går före: en rad här för en kategori med foto läses aldrig.
};

// Returnerar curated Unsplash-hero för en huvudkategori, annars "" (→ sidan
// faller tillbaka på första rena produktbilden, oförändrat beteende för subs).
export function categoryHero(name: string): string {
  return CATEGORY_HERO_IMAGES[name] || "";
}

// Produkter med text-overlays, brand-loggor eller plastförpackningar — undvik som hero.
export const MOSAIC_DENYLIST = new Set<string>([
  "sladdlos-handdammsugare-bil", "rgb-led-slinga", "digital-stektermometer",
  "tradlos-ergonomisk-mus-4000-dpi-99", "automatisk-tvaldispenser-touchless-sensor-skum",
  "doktorsset-i-silikon-pedagogisk-leksak", "tragavobox-for-bebis-handgjort-presentset",
  "massagepistol-led-skarm", "elektrisk-sonisk-tandborste",
  "tandgnisselskena-for-nattbruk-och-tandskydd",
  "tandblekningsremsor-effektiv-hemmablekning-med-mintsmak",
  "whiskey-stenar-i-rostfritt-stal-4", "oljesprayer-glas-2-i-1",
  "arcade-basketbollspel-for-hemmet-justerbart-stabil",
  "barnens-bilformade-lektalt-inomhus-playhouse-hopfallbart",
  "svart-multifunktionell-makeupborste", "uppvarmd-ogonmask",
  "roterande-sminkforvaring-360",
]);

export type GroupCard = {
  main: Collection;            // huvudkategori
  tag: string;
  count: number;
  heroImg: string;
  thumbs: string[];            // upp till 4 produktbilder för hemsidans 2×2-mosaikkort
  subs: { id: string; name: string; slug: string; count: number; img: string }[];
};

// 2-nivå kategori-träd för navigerings-dropdown:n. Bygger på MAIN_GROUPS-
// hierarkin (samma som /butik), så användaren ser samma struktur överallt.
// Kategorier som finns i katalogen men inte i MAIN_GROUPS hamnar som extra
// rötter utan subs (defensivt mot katalog-ändringar — inga produkter "tappas").
export type CategoryNode = {
  id: string;
  name: string;
  slug: string;
  count: number;
  subs: { id: string; name: string; slug: string; count: number }[];
};

// Marknadsförings-kollektioner som finns i katalogen men inte hör hemma i
// kategori-navigeringen (de är "rea/populärt"-urval, inte en avdelning).
// Varje produkt ligger även i sin riktiga huvudkategori, så inget tappas.
export const NAV_EXCLUDED = new Set<string>(["Populära", "REA", "Sale", "All Products"]);

// Bygger 2-nivå-trädet direkt ur Wix V3-hierarkin (collection.parentId/index)
// i stället för en hårdkodad namn-mappning — så navet följer katalogen
// automatiskt när butiken omstruktureras. Räknar produkter per kategori via
// collectionIds (exakt det /kategori-sidan filtrerar på, så count = vad sidan visar).
//   • roots  = parentlösa kategorier (de 8 huvudkategorierna), promo-urval bortfiltrerade
//   • subs   = barn vars parentId pekar på huvudkategorin, sorterade på Wix-index
//   • ordning: AVDELNINGSORDNING i lib/meny-grupper.ts (Leonards ja 2026-10-31),
//     okända avdelningar sist efter antal; tom kategori utesluts
export function buildCategoryTree(products: Product[], collections: Collection[]): CategoryNode[] {
  const counts = new Map<string, number>();
  for (const p of products) for (const cid of (p.collectionIds || [])) counts.set(cid, (counts.get(cid) || 0) + 1);

  const childrenByParent = new Map<string, Collection[]>();
  for (const c of collections) {
    if (!c.parentId) continue;
    const arr = childrenByParent.get(c.parentId) || [];
    arr.push(c);
    childrenByParent.set(c.parentId, arr);
  }

  // Huvudkategorins antal = distinkta produkter i kategorin ELLER någon
  // underkategori. Samma räkning som mainCount() i buildGroupCards, och av
  // samma skäl som re-auditen 2026-05-31 skrev ned där: counts.get(id) är BARA
  // de som ligger direkt i huvud-kollektionen.
  //
  // Jag gick rakt in i den fällan när tröskeln infördes: filtret läste den
  // direkta siffran medan den visade läser huvud+sub. En huvudkategori med två
  // produkter direkt och tvåhundra i sina underkategorier hade då försvunnit ur
  // navigationen.
  const totalt = (mainId: string): number => {
    const ids = new Set([mainId, ...(childrenByParent.get(mainId) || []).map((c) => c.id)]);
    return products.filter((p) => (p.collectionIds || []).some((cid) => ids.has(cid))).length;
  };

  const roots = ordnaAvdelningar(collections
    // > 0 räckte förr. Punkt 17: en huvudkategori med 1–4 produkter ska inte
    // stå i navigationen. Underkategorierna filtreras fortsatt bara på > 0; de
    // är inte huvudkategorier och kravet gäller uttryckligen huvudnavigationen.
    .filter((c) => !c.parentId && !NAV_EXCLUDED.has(c.name) && avdelningIHuvudmenyn(c.name) && categoryInMainNav(totalt(c.id)))
    .map((mainCol) => {
      const children = childrenByParent.get(mainCol.id) || [];
      const subs = children
        .filter((sc) => (counts.get(sc.id) || 0) > 0)
        .sort((a, b) => a.index - b.index)
        .map((sc) => ({ id: sc.id, name: sc.name, slug: sc.slug, count: counts.get(sc.id) || 0 }));
      // Huvudkategorins antal = distinkta produkter i kategorin ELLER någon
      // underkategori (samma mängd som /kategori/<huvud-slug>-sidan visar), så
      // nav-siffran matchar sidan exakt.
      const ids = new Set([mainCol.id, ...children.map((c) => c.id)]);
      const count = products.filter((p) => (p.collectionIds || []).some((cid) => ids.has(cid))).length;
      return { id: mainCol.id, name: mainCol.name, slug: mainCol.slug, count, subs };
    }));

  return roots;
}

// Cachad hierarki för site-headern (mega-meny + mobil-drawer) och kategori-
// sidorna. getProducts/getCollections är redan promise-cachade, så detta
// round-trippar aldrig Wix mer än en gång per render; React cache() memoiserar
// dessutom själva träd-bygget per request.
export const getCategoryTree = cache(async (): Promise<CategoryNode[]> => {
  const [products, collections] = await Promise.all([getProducts(), getCollections()]);
  // forListings: menyns antal MÅSTE räkna samma produkter som kategorisidan
  // visar. Utan filtret lovade mega-menyn "56 produkter" medan sidan visade 55
  // — siffran är ett löfte, och ett löfte som spricker vid första klicket
  // kostar mer förtroende än det vinner i uppmärksamhet.
  return buildCategoryTree(forListings(products), collections);
});

// Bygger upp alla huvudgrupper med hero-bild + sub-kategorier från live-katalogen.
// Resilient mot katalog-ändringar: hoppar över saknade kategorier, faller tillbaka
// på första non-denylisted produkten om curated hero saknas.
//
// PAGE-WIDE DEDUP: efter omklassningen ligger 207 produkter i BÅDE en huvud-
// kategori OCH 1–3 subkategorier. Utan dedup skulle samma produktbild kunna
// dyka upp som hero i en huvudkategori och som thumb i en sub i samma kort
// (eller som thumb i två olika sub-chips). Vi spårar därför använda product-
// slugs över HELA utdata och hoppar över redan-använda när vi väljer bilder.
export function buildGroupCards(products: Product[], collections: Collection[]): GroupCard[] {
  const counts = new Map<string, number>();
  for (const p of products) for (const cid of (p.collectionIds || [])) counts.set(cid, (counts.get(cid) || 0) + 1);
  const collByName = new Map<string, Collection>();
  for (const c of collections) collByName.set(c.name, c);

  // Huvudkategorins antal MÅSTE räknas på samma sätt som buildCategoryTree (och
  // /kategori-sidan): distinkta produkter i huvudkategorin ELLER någon underkategori
  // (via Wix parentId), inte bara de som ligger direkt i huvud-kollektionen. Annars
  // driftar siffran (startsida/butik visade 55 = enbart direkt, medan mega-nav och
  // /kategori visade 56 = huvud+sub). Re-audit 2026-05-31, fix #6.
  const childrenByParent = new Map<string, Collection[]>();
  for (const c of collections) {
    if (!c.parentId) continue;
    const arr = childrenByParent.get(c.parentId) || [];
    arr.push(c);
    childrenByParent.set(c.parentId, arr);
  }
  const mainCount = (mainId: string): number => {
    const ids = new Set([mainId, ...(childrenByParent.get(mainId) || []).map((c) => c.id)]);
    return products.filter((p) => (p.collectionIds || []).some((cid) => ids.has(cid))).length;
  };

  const usedImg = new Set<string>(); // product slug → redan visad någonstans i mosaiken
  const cards: GroupCard[] = [];
  for (const g of MAIN_GROUPS) {
    const mainCol = collByName.get(g.main);
    if (!mainCol) continue;
    // Jul & Högtider, Verktyg & Maskiner och Bil & Garage har inga produkter
    // direkt i avdelningen, bara i underkategorierna. Då väljs bilden bland dem.
    let inCat = products.filter((p) => p.img && (p.collectionIds || []).includes(mainCol.id));
    if (inCat.length === 0) {
      const ids = new Set((childrenByParent.get(mainCol.id) || []).map((c) => c.id));
      inCat = products.filter((p) => p.img && (p.collectionIds || []).some((cid) => ids.has(cid)));
    }
    if (inCat.length === 0) continue;
    if (!avdelningIHuvudmenyn(g.main)) continue;
    // Punkt 17 gäller ALL huvudnavigation, inte bara mega-menyn. /butik-rutnätet
    // och startsidans kategorirad byggs härifrån, och "Mode & Accessoarer" stod
    // kvar som huvudkort med tre produkter bakom sig tills den här raden kom —
    // mitt första försök ändrade bara buildCategoryTree, alltså mega-menyn.
    if (!categoryInMainNav(mainCount(mainCol.id))) continue;
    const slugMap = new Map(inCat.map((p) => [p.slug, p]));

    // Hero: curated (oanvänd) → non-denylisted oanvänd → oanvänd → non-denylisted → any
    let heroImg = "";
    let heroSlug = "";
    for (const slug of g.heroPicks) {
      const p = slugMap.get(slug);
      if (p && !usedImg.has(slug)) { heroImg = p.img; heroSlug = slug; break; }
    }
    if (!heroImg) {
      const pick =
        inCat.find((x) => !MOSAIC_DENYLIST.has(x.slug) && !usedImg.has(x.slug)) ||
        inCat.find((x) => !usedImg.has(x.slug)) ||
        inCat.find((x) => !MOSAIC_DENYLIST.has(x.slug)) ||
        inCat[0];
      heroImg = pick?.img || "";
      heroSlug = pick?.slug || "";
    }
    if (heroSlug) usedImg.add(heroSlug);

    const subs = g.subs
      .map((subName) => {
        const sc = collByName.get(subName);
        if (!sc) return null;
        const subProducts = products.filter((p) => p.img && (p.collectionIds || []).includes(sc.id));
        if (subProducts.length === 0) return null;
        // Sub-thumb: non-denylisted oanvänd → oanvänd → non-denylisted → any
        const thumb =
          subProducts.find((p) => !MOSAIC_DENYLIST.has(p.slug) && !usedImg.has(p.slug)) ||
          subProducts.find((p) => !usedImg.has(p.slug)) ||
          subProducts.find((p) => !MOSAIC_DENYLIST.has(p.slug)) ||
          subProducts[0];
        if (thumb) usedImg.add(thumb.slug);
        return {
          id: sc.id,
          name: sc.name,
          slug: sc.slug,
          count: counts.get(sc.id) || 0,
          img: thumb?.img || "",
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    // Quad-mosaik-thumbs för hemsidans kategorikort: upp till 4 produktbilder ur
    // huvudkategorin ELLER någon av dess underkategorier. heroImg leder (curated,
    // ren bild), sedan fylls med oanvända non-denylisted bilder. Vi spårar valda
    // slugs i usedImg så de fyra korten på startsidan inte delar samma bild.
    const subIds = new Set(subs.map((s) => s.id));
    const thumbPool = products.filter(
      (p) => p.img && (p.collectionIds || []).some((cid) => cid === mainCol.id || subIds.has(cid))
    );
    const thumbs: string[] = [];
    if (heroImg) thumbs.push(heroImg); // heroSlug ligger redan i usedImg → ej dubblerad nedan
    const addThumbs = (clean: boolean) => {
      for (const p of thumbPool) {
        if (thumbs.length >= 4) break;
        if (usedImg.has(p.slug)) continue;
        if (clean && MOSAIC_DENYLIST.has(p.slug)) continue;
        thumbs.push(p.img);
        usedImg.add(p.slug);
      }
    };
    addThumbs(true);   // 1. oanvända, rena bilder
    addThumbs(false);  // 2. oanvända (tillåt denylistade hellre än tomt)
    // 3. sista utväg: < 4 produkter i kategorin → upprepa befintliga (CSS-padding
    //    täcker resten om poolen är helt tom).
    for (let i = 0; thumbs.length < 4 && thumbPool.length > 0; i++) {
      thumbs.push(thumbPool[i % thumbPool.length].img);
    }

    cards.push({
      main: mainCol,
      tag: g.tag,
      count: mainCount(mainCol.id),
      heroImg,
      thumbs,
      subs,
    });
  }
  return cards;
}
