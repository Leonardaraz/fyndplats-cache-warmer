// lib/typsidor.ts
//
// Tre nivåer i butiken: avdelning › samling › typ.
//
// VARFÖR (Leonard 2026-12-30: "full audit på vår kategoristruktur"). Wix-trädet
// har två nivåer. Med 15 354 varor blev några kategorier samlingar av olika
// sorter: Förvaring & Organisering hade 768 varor, Träning & Gym 551. Samma
// sorts vara låg dessutom i olika kategorier (bordsben på sex ställen,
// spännband på fem), så brödsmulan pekade åt olika håll för två likadana varor.
//
// En TYPSIDA har en sorts vara och ett ord som folk söker på: Barstolar,
// Taklampor, Momentnycklar. Den ligger i Wix direkt under avdelningen, som alla
// underkategorier, och har sin egen adress. MODER säger vilken samling den hör
// till, och det står bara här i koden: inga adresser flyttas.
//
// ☠️ DE GAMLA SIDORNA FÅR INTE TAPPA. Varorna ligger kvar i sin samling, och
// brödsmulan visar både samlingen och typen ("Möbler / Skrivbord / Höj- &
// sänkbara skrivbord"). Räknat på alla varor behåller därför varje gammal sida
// med klick från Google sina länkar.
//
// En ny kategori som inte står här räknas som en egen sort och vinner över en
// samling. En ny SAMLING läggs i SAMLINGAR, en ny typsida i TYPSIDOR.
//
// Ren modul utan importer, så att node --test och webbläsaren kan ladda den.

export type Typsida = {
  /** Kategorins namn i Wix. Adressen räknas ur det (lib/category-slug.ts). */
  namn: string;
  avdelning: string;
  /** Samlingen typen hör till, som slug. null: direkt under avdelningen. */
  moder: string | null;
  /** Andra samlingar i samma avdelning som varorna kan ligga i. En rullpall ligger i Pallar, en ritstol i Kontorsstolar. */
  aven?: readonly string[];
  /** Googles kategori för en vara som bara ligger här, med taxonomins namn. */
  google: number;
  nod: string;
};

/** Runda S20 (2026-12-30). Varje id är kontrollerat mot Googles taxonomifil, version 2021-09-21. */
export const TYPSIDOR: Readonly<Record<string, Typsida>> = {
  // Hem & Inredning
  taklampor: { namn: "Taklampor", avdelning: "Hem & Inredning", moder: "belysning", google: 2524, nod: "Home & Garden > Lighting > Lighting Fixtures > Ceiling Light Fixtures" },
  bordslampor: { namn: "Bordslampor", avdelning: "Hem & Inredning", moder: "belysning", google: 4636, nod: "Home & Garden > Lighting > Lamps" },
  takflaktar: { namn: "Takfläktar", avdelning: "Hem & Inredning", moder: null, google: 1700, nod: "Home & Garden > Household Appliances > Climate Control Appliances > Fans > Ceiling Fans" },
  forvaringslador: { namn: "Förvaringslådor", avdelning: "Hem & Inredning", moder: "forvaring-organisering", google: 5631, nod: "Home & Garden > Household Supplies > Storage & Organization > Household Storage Containers" },
  "smyckeskrin-smyckesskap": { namn: "Smyckeskrin & smyckesskåp", avdelning: "Hem & Inredning", moder: "forvaring-organisering", google: 5974, nod: "Health & Beauty > Jewelry Cleaning & Care > Jewelry Holders" },
  medicinskap: { namn: "Medicinskåp", avdelning: "Hem & Inredning", moder: "badrumsskap", google: 2418, nod: "Home & Garden > Bathroom Accessories > Medicine Cabinets" },
  shoppingvagnar: { namn: "Shoppingvagnar", avdelning: "Hem & Inredning", moder: null, google: 126, nod: "Hardware > Tools > Dollies & Hand Trucks" },
  torkstallningar: { namn: "Torkställningar", avdelning: "Hem & Inredning", moder: "tvatt-stad", google: 2677, nod: "Home & Garden > Household Supplies > Laundry Supplies > Drying Racks & Hangers" },
  "gardinstanger-gardinskenor": { namn: "Gardinstänger & gardinskenor", avdelning: "Hem & Inredning", moder: "badrum-hemtextil", google: 6257, nod: "Home & Garden > Decor > Window Treatment Accessories > Curtain & Drape Rods" },
  // Möbler
  barstolar: { namn: "Barstolar", avdelning: "Möbler", moder: "matbord-stolar", google: 1463, nod: "Furniture > Chairs > Table & Bar Stools" },
  "matstolar-koksstolar": { namn: "Matstolar & köksstolar", avdelning: "Möbler", moder: "matbord-stolar", google: 5886, nod: "Furniture > Chairs > Kitchen & Dining Room Chairs" },
  baddsoffor: { namn: "Bäddsoffor", avdelning: "Möbler", moder: "soffor-baddsoffor", google: 450, nod: "Furniture > Futons" },
  hornsoffor: { namn: "Hörnsoffor", avdelning: "Möbler", moder: "soffor-baddsoffor", google: 460, nod: "Furniture > Sofas" },
  "sittbankar-forvaringsbankar": { namn: "Sittbänkar & förvaringsbänkar", avdelning: "Möbler", moder: "sittpuffar-fotpallar", aven: ["sangar-sovrum", "kladhangare-hallmobler"], google: 6851, nod: "Furniture > Benches > Storage & Entryway Benches" },
  "hoj-sankbara-skrivbord": { namn: "Höj- & sänkbara skrivbord", avdelning: "Möbler", moder: "skrivbord", google: 4191, nod: "Furniture > Office Furniture > Desks" },
  "skohyllor-skostall": { namn: "Skohyllor & skoställ", avdelning: "Möbler", moder: "skoskap-skobankar", google: 5559, nod: "Home & Garden > Household Supplies > Storage & Organization > Clothing & Closet Storage > Shoe Racks & Organizers" },
  bordsben: { namn: "Bordsben", avdelning: "Möbler", moder: null, google: 6911, nod: "Furniture > Table Accessories > Table Legs" },
  "hurtsar-arkivskap": { namn: "Hurtsar & arkivskåp", avdelning: "Möbler", moder: "kontorstillbehor", google: 463, nod: "Furniture > Cabinets & Storage > File Cabinets" },
  "arbetsstolar-sadelstolar": { namn: "Arbetsstolar & sadelstolar", avdelning: "Möbler", moder: "kontorsstolar", aven: ["pallar"], google: 2045, nod: "Furniture > Office Furniture > Office Chairs" },
  "whiteboards-anslagstavlor": { namn: "Whiteboards & anslagstavlor", avdelning: "Möbler", moder: "kontorstillbehor", google: 971, nod: "Office Supplies > Presentation Supplies > Dry-Erase Boards" },
  // Kök & Husgeråd
  pizzaugnar: { namn: "Pizzaugnar", avdelning: "Kök & Husgeråd", moder: "koksmaskiner-apparater", google: 6278, nod: "Home & Garden > Kitchen & Dining > Kitchen Appliances > Toasters & Grills > Pizza Makers & Ovens" },
  "koksskap-skafferiskap": { namn: "Köksskåp & skafferiskåp", avdelning: "Kök & Husgeråd", moder: "matforvaring-koksorganisering", google: 6934, nod: "Furniture > Cabinets & Storage > Kitchen Cabinets" },
  vattenfilter: { namn: "Vattenfilter", avdelning: "Kök & Husgeråd", moder: "koksmaskiner-apparater", google: 765, nod: "Home & Garden > Kitchen & Dining > Kitchen Appliances > Water Filters" },
  slushmaskiner: { namn: "Slushmaskiner", avdelning: "Kök & Husgeråd", moder: "glass-is-dessertmaskiner", google: 5156, nod: "Home & Garden > Kitchen & Dining > Kitchen Appliances > Frozen Drink Makers" },
  // Trädgård & Utemöbler
  balkongmobler: { namn: "Balkongmöbler", avdelning: "Trädgård & Utemöbler", moder: "utemobler", google: 6367, nod: "Furniture > Outdoor Furniture > Outdoor Furniture Sets" },
  "utesoffor-loungegrupper": { namn: "Utesoffor & loungegrupper", avdelning: "Trädgård & Utemöbler", moder: "utemobler", google: 6367, nod: "Furniture > Outdoor Furniture > Outdoor Furniture Sets" },
  tradgardsbankar: { namn: "Trädgårdsbänkar", avdelning: "Trädgård & Utemöbler", moder: "utemobler", google: 5044, nod: "Furniture > Outdoor Furniture > Outdoor Seating > Outdoor Benches" },
  "dynboxar-forvaringsboxar": { namn: "Dynboxar & förvaringsboxar", avdelning: "Trädgård & Utemöbler", moder: "utemobler", google: 7310, nod: "Furniture > Outdoor Furniture > Outdoor Storage Boxes" },
  kolgrillar: { namn: "Kolgrillar", avdelning: "Trädgård & Utemöbler", moder: "grill-utekok", google: 2985, nod: "Home & Garden > Kitchen & Dining > Kitchen Appliances > Outdoor Grills" },
  "markduk-ograsduk": { namn: "Markduk & ogräsduk", avdelning: "Trädgård & Utemöbler", moder: "tradgardsanlaggning-konstgras", google: 6381, nod: "Home & Garden > Lawn & Garden > Gardening > Landscape Fabric" },
  rabattkanter: { namn: "Rabattkanter", avdelning: "Trädgård & Utemöbler", moder: "tradgardsanlaggning-konstgras", google: 502986, nod: "Hardware > Fencing & Barriers > Garden Borders & Edging" },
  "blomlador-balkonglador": { namn: "Blomlådor & balkonglådor", avdelning: "Trädgård & Utemöbler", moder: "odlingslador", google: 721, nod: "Home & Garden > Lawn & Garden > Gardening > Pots & Planters" },
  slangvindor: { namn: "Slangvindor", avdelning: "Trädgård & Utemöbler", moder: "tradgardsskotsel-bevattning", google: 4199, nod: "Hardware > Hardware Accessories > Tool Storage & Organization > Garden Hose Storage" },
  komposter: { namn: "Komposter", avdelning: "Trädgård & Utemöbler", moder: "tradgardsskotsel-bevattning", google: 6436, nod: "Home & Garden > Lawn & Garden > Gardening > Composting > Composters" },
  "poolpumpar-poolfilter": { namn: "Poolpumpar & poolfilter", avdelning: "Trädgård & Utemöbler", moder: "pool-spa", google: 2981, nod: "Home & Garden > Pool & Spa > Pool & Spa Accessories > Pool & Spa Filters" },
  "bastu-bastuaggregat": { namn: "Bastu & bastuaggregat", avdelning: "Trädgård & Utemöbler", moder: "pool-spa", google: 3992, nod: "Home & Garden > Pool & Spa > Saunas" },
  "fagelmatare-fladdermusholkar": { namn: "Fågelmatare & fladdermusholkar", avdelning: "Trädgård & Utemöbler", moder: null, google: 6993, nod: "Home & Garden > Decor > Bird & Wildlife Feeders" },
  "honsnat-stangsel": { namn: "Hönsnät & stängsel", avdelning: "Trädgård & Utemöbler", moder: "staket-grindar", google: 128, nod: "Hardware > Fencing & Barriers" },
  solcellslampor: { namn: "Solcellslampor", avdelning: "Trädgård & Utemöbler", moder: "tradgardsdekor-belysning", google: 7400, nod: "Home & Garden > Lighting > Landscape Pathway Lighting" },
  "vaxtlampor-inomhusodling": { namn: "Växtlampor & inomhusodling", avdelning: "Trädgård & Utemöbler", moder: "vaxthus-odling", google: 5632, nod: "Home & Garden > Lawn & Garden > Gardening > Gardening Accessories" },
  // Bygg & Renovering
  "ledstanger-trappracken": { namn: "Ledstänger & trappräcken", avdelning: "Bygg & Renovering", moder: "trall-racken", google: 499949, nod: "Hardware > Building Materials > Handrails & Railing Systems" },
  "handfat-tvattstall": { namn: "Handfat & tvättställ", avdelning: "Bygg & Renovering", moder: "badrumsrenovering", google: 2886, nod: "Hardware > Plumbing > Plumbing Fixtures > Sinks > Bathroom Sinks" },
  "blandare-kranar": { namn: "Blandare & kranar", avdelning: "Bygg & Renovering", moder: "badrumsrenovering", aven: ["vvs-vatten"], google: 2032, nod: "Hardware > Plumbing > Plumbing Fixtures > Faucets" },
  "duschset-takduschar": { namn: "Duschset & takduschar", avdelning: "Bygg & Renovering", moder: "badrumsrenovering", google: 2206, nod: "Hardware > Plumbing > Plumbing Fixture Hardware & Parts > Shower Parts" },
  "duschvaggar-duschdorrar": { namn: "Duschväggar & duschdörrar", avdelning: "Bygg & Renovering", moder: "badrumsrenovering", google: 1779, nod: "Hardware > Plumbing > Plumbing Fixture Hardware & Parts > Shower Parts > Shower Doors & Enclosures" },
  "skjutdorrar-skjutdorrsbeslag": { namn: "Skjutdörrar & skjutdörrsbeslag", avdelning: "Bygg & Renovering", moder: "dorrar-dorrbeslag", google: 6343, nod: "Hardware > Building Materials > Door Hardware" },
  "kodlas-dorrlas": { namn: "Kodlås & dörrlås", avdelning: "Bygg & Renovering", moder: "dorrar-dorrbeslag", google: 1974, nod: "Hardware > Locks & Keys" },
  "akustikpaneler-vaggpaneler": { namn: "Akustikpaneler & väggpaneler", avdelning: "Bygg & Renovering", moder: "byggmaterial-byggverktyg", google: 7053, nod: "Hardware > Building Materials > Wall Paneling" },
  // Barn & Familj
  barngrindar: { namn: "Barngrindar", avdelning: "Barn & Familj", moder: "baby-smabarn", google: 542, nod: "Baby & Toddler > Baby Safety > Baby & Pet Gates" },
  "barnbord-barnskrivbord": { namn: "Barnbord & barnskrivbord", avdelning: "Barn & Familj", moder: "barnmobler", google: 554, nod: "Furniture > Baby & Toddler Furniture" },
  "barnfatoljer-barnsoffor": { namn: "Barnfåtöljer & barnsoffor", avdelning: "Barn & Familj", moder: "barnmobler", google: 554, nod: "Furniture > Baby & Toddler Furniture" },
  "leksaksforvaring-barnbokhyllor": { namn: "Leksaksförvaring & barnbokhyllor", avdelning: "Barn & Familj", moder: "barnmobler", google: 465, nod: "Furniture > Shelving > Bookcases & Standing Shelves" },
  "balanscyklar-trehjulingar": { namn: "Balanscyklar & trehjulingar", avdelning: "Barn & Familj", moder: "baby-smabarn", google: 2724, nod: "Toys & Games > Toys > Riding Toys > Push & Pedal Riding Vehicles" },
  klatterstallningar: { namn: "Klätterställningar", avdelning: "Barn & Familj", moder: null, google: 6271, nod: "Toys & Games > Outdoor Play Equipment > Swing Sets & Playsets" },
  "lekstugor-lektalt": { namn: "Lekstugor & lektält", avdelning: "Barn & Familj", moder: null, google: 1251, nod: "Toys & Games > Outdoor Play Equipment > Playhouses" },
  hoppborgar: { namn: "Hoppborgar", avdelning: "Barn & Familj", moder: "utelek-spel", google: 6396, nod: "Toys & Games > Outdoor Play Equipment > Inflatable Bouncers" },
  // Husdjur
  fagelburar: { namn: "Fågelburar", avdelning: "Husdjur", moder: null, google: 4989, nod: "Animals & Pet Supplies > Pet Supplies > Bird Supplies > Bird Cages & Stands" },
  "kattluckor-hundluckor": { namn: "Kattluckor & hundluckor", avdelning: "Husdjur", moder: "lek-tillbehor-for-husdjur", google: 4497, nod: "Animals & Pet Supplies > Pet Supplies > Pet Doors" },
  // Sport & Fritid
  viktvastar: { namn: "Viktvästar", avdelning: "Sport & Fritid", moder: "traning-gym", google: 6103, nod: "Sporting Goods > Exercise & Fitness > Weighted Clothing" },
  "hemmagym-kraftstationer": { namn: "Hemmagym & kraftstationer", avdelning: "Sport & Fritid", moder: "traning-gym", google: 3542, nod: "Sporting Goods > Exercise & Fitness > Weight Lifting > Weight Lifting Machines & Racks" },
  roddmaskiner: { namn: "Roddmaskiner", avdelning: "Sport & Fritid", moder: "traning-gym", google: 995, nod: "Sporting Goods > Exercise & Fitness > Cardio > Cardio Machines > Rowing Machines" },
  "pilates-yoga": { namn: "Pilates & yoga", avdelning: "Sport & Fritid", moder: "traning-gym", google: 999, nod: "Sporting Goods > Exercise & Fitness > Yoga & Pilates" },
  "traningsmattor-gymgolv": { namn: "Träningsmattor & gymgolv", avdelning: "Sport & Fritid", moder: "traning-gym", google: 499803, nod: "Sporting Goods > Athletics > General Purpose Athletic Equipment > Gym Mats" },
  darttavlor: { namn: "Darttavlor", avdelning: "Sport & Fritid", moder: "spel-bordsspel", google: 3559, nod: "Sporting Goods > Indoor Games > Throwing Darts > Dartboards" },
  "biljardbord-spelbord": { namn: "Biljardbord & spelbord", avdelning: "Sport & Fritid", moder: "spel-bordsspel", google: 1001, nod: "Sporting Goods > Indoor Games" },
  "cykelvagnar-cykelkarror": { namn: "Cykelvagnar & cykelkärror", avdelning: "Sport & Fritid", moder: "cyklar-cykeltillbehor", google: 3811, nod: "Sporting Goods > Outdoor Recreation > Cycling > Bicycle Accessories > Bicycle Trailers" },
  cykelstall: { namn: "Cykelställ", avdelning: "Sport & Fritid", moder: "cyklar-cykeltillbehor", google: 3428, nod: "Sporting Goods > Outdoor Recreation > Cycling > Bicycle Accessories > Bicycle Stands & Storage" },
  "kylboxar-bilkylskap": { namn: "Kylboxar & bilkylskåp", avdelning: "Sport & Fritid", moder: "camping-kylboxar", google: 1017, nod: "Home & Garden > Kitchen & Dining > Food & Beverage Carriers > Coolers" },
  "campingstolar-campingbord": { namn: "Campingstolar & campingbord", avdelning: "Sport & Fritid", moder: "camping-kylboxar", google: 1014, nod: "Sporting Goods > Outdoor Recreation > Camping & Hiking > Camp Furniture" },
  basketkorgar: { namn: "Basketkorgar", avdelning: "Sport & Fritid", moder: "bollsport", google: 1082, nod: "Sporting Goods > Athletics > Basketball > Basketball Hoops" },
  musikinstrument: { namn: "Musikinstrument", avdelning: "Sport & Fritid", moder: "hobby-musik", google: 54, nod: "Arts & Entertainment > Hobbies & Creative Arts > Musical Instruments" },
  "kajak-sup": { namn: "Kajak & SUP", avdelning: "Sport & Fritid", moder: "bat-vattensport", google: 6312, nod: "Sporting Goods > Outdoor Recreation > Boating & Water Sports > Boating & Rafting > Kayak Accessories" },
  // Verktyg & Maskiner
  "hylsnyckelsatser-verktygssatser": { namn: "Hylsnyckelsatser & verktygssatser", avdelning: "Verktyg & Maskiner", moder: "handverktyg", google: 1632, nod: "Hardware > Tools > Wrenches" },
  momentnycklar: { namn: "Momentnycklar", avdelning: "Verktyg & Maskiner", moder: "handverktyg", google: 1632, nod: "Hardware > Tools > Wrenches" },
  "vattenpass-lasrar": { namn: "Vattenpass & lasrar", avdelning: "Verktyg & Maskiner", moder: "handverktyg", google: 1191, nod: "Hardware > Tools > Measuring Tools & Sensors > Levels" },
  "skruvstad-stad": { namn: "Skruvstäd & städ", avdelning: "Verktyg & Maskiner", moder: "handverktyg", google: 2835, nod: "Hardware > Tools > Tool Clamps & Vises" },
  "sackkarror-transportvagnar": { namn: "Säckkärror & transportvagnar", avdelning: "Verktyg & Maskiner", moder: "lyft-transport", google: 126, nod: "Hardware > Tools > Dollies & Hand Trucks" },
  "telfrar-lyftblock": { namn: "Telfrar & lyftblock", avdelning: "Verktyg & Maskiner", moder: "lyft-transport", google: 503768, nod: "Business & Industrial > Material Handling > Lifts & Hoists > Hoists, Cranes & Trolleys" },
  "lyftbord-pallyftare": { namn: "Lyftbord & pallyftare", avdelning: "Verktyg & Maskiner", moder: "lyft-transport", google: 503771, nod: "Business & Industrial > Material Handling > Lifts & Hoists > Jacks & Lift Trucks" },
  "inspektionskameror-endoskop": { namn: "Inspektionskameror & endoskop", avdelning: "Verktyg & Maskiner", moder: null, google: 1305, nod: "Hardware > Tools > Measuring Tools & Sensors" },
  // Bil & Garage
  "spannband-lastsakring": { namn: "Spännband & lastsäkring", avdelning: "Bil & Garage", moder: "bil-slap", google: 6297, nod: "Hardware > Hardware Accessories > Chain, Wire & Rope > Tie Down Straps" },
  "bensindunkar-bransletankar": { namn: "Bensindunkar & bränsletankar", avdelning: "Bil & Garage", moder: null, google: 502975, nod: "Hardware > Fuel Containers & Tanks" },
  "elbilsladdare-laddkablar": { namn: "Elbilsladdare & laddkablar", avdelning: "Bil & Garage", moder: "elbilsladdning-solenergi", google: 8231, nod: "Vehicles & Parts > Vehicle Parts & Accessories > Motor Vehicle Parts > Motor Vehicle Power & Electrical Systems" },
  "bilstereo-subwoofers": { namn: "Bilstereo & subwoofers", avdelning: "Bil & Garage", moder: "biltillbehor", google: 2833, nod: "Vehicles & Parts > Vehicle Parts & Accessories > Motor Vehicle Electronics > Motor Vehicle Subwoofers" },
  "mc-lyftar-mc-tillbehor": { namn: "MC-lyftar & mc-tillbehör", avdelning: "Bil & Garage", moder: "domkrafter-billyftar", aven: ["takracken-lastbarare"], google: 8236, nod: "Vehicles & Parts > Vehicle Parts & Accessories > Vehicle Maintenance, Care & Decor > Vehicle Repair & Specialty Tools" },
  "lagerhyllor-garagehyllor": { namn: "Lagerhyllor & garagehyllor", avdelning: "Bil & Garage", moder: "garageinredning", google: 465, nod: "Furniture > Shelving > Bookcases & Standing Shelves" },
  arbetsbankar: { namn: "Arbetsbänkar", avdelning: "Bil & Garage", moder: "garageinredning", google: 3919, nod: "Hardware > Hardware Accessories > Tool Storage & Organization > Work Benches" },
  // Företag & Proffs
  kabelskydd: { namn: "Kabelskydd", avdelning: "Företag & Proffs", moder: "butik-evenemang-trafik", google: 499768, nod: "Hardware > Power & Electrical Supplies > Conduit & Housings" },
};

/** Smala sidor från tidigare rundor, och samlingen de hör till. */
const ALDRE_TYPSIDOR: Readonly<Record<string, string>> = {
  snurrfatoljer: "fatoljer",
  oronlappsfatoljer: "fatoljer",
  baddfatoljer: "fatoljer",
  uppresningsfatoljer: "fatoljer",
  massagestolar: "fatoljer",
  gungstolar: "fatoljer",
  klaffbord: "matbord-stolar",
  matgrupper: "matbord-stolar",
  hornskrivbord: "skrivbord",
  kladstallningar: "garderober-kladstall",
  golvlampor: "belysning",
  badrumsspeglar: "speglar",
  vaxthus: "vaxthus-odling",
  tunnelvaxthus: "vaxthus-odling",
  fargsprutor: "farg-tapet",
  fotbollsmal: "bollsport",
  "hantlar-hantelset": "traning-gym",
  traningsbankar: "traning-gym",
  motionscyklar: "traning-gym",
  boxningssackar: "traning-gym",
  gungstallningar: "utelek-spel",
  studsmattor: "utelek-spel",
  leksakskok: "leksaker-spel",
  partytalt: "solskydd-paviljonger",
  paviljonger: "solskydd-paviljonger",
  pergolor: "solskydd-paviljonger",
  markiser: "solskydd-paviljonger",
  parasoller: "solskydd-paviljonger",
  "solsangar-solstolar": "utemobler",
  hammockar: "utemobler",
};

/** Typsida → samling. Typsidor utan samling står inte här. */
export const MODER: Readonly<Record<string, string>> = {
  ...ALDRE_TYPSIDOR,
  ...Object.fromEntries(
    Object.entries(TYPSIDOR).flatMap(([slug, t]) => (t.moder ? [[slug, t.moder] as const] : [])),
  ),
};

/**
 * Samlingar: kategorier som blandar olika sorter. En vara visas under sin sort
 * när den har en, så de här vinner bara över varandra.
 */
export const SAMLINGAR: ReadonlySet<string> = new Set([
  "baby-smabarn", "badrum-hemtextil", "badrumsrenovering", "barnmobler", "bat-vattensport",
  "belysning", "beslag-jarnvaror", "bil-slap", "bildelar", "biltillbehor",
  "bilverktyg", "bokhyllor", "bollsport", "butik-evenemang-trafik", "byggmaterial-byggverktyg",
  "camping-kylboxar", "cyklar-cykeltillbehor", "dekoration-prydnad", "domkrafter-billyftar", "dorrar-dorrbeslag",
  "el-installation", "elbilsladdning-solenergi", "elverktyg", "farg-tapet", "fatoljer",
  "flakboxar-pickuptillbehor", "forvaring-organisering", "friluftsliv-resa", "garageinredning", "garderober-kladstall",
  "glass-is-dessertmaskiner", "golv-golvverktyg", "grill-utekok", "handverktyg", "hantverk-somnad",
  "har-rakning", "hemelektronik-tillbehor", "hobby-musik", "hogtryckstvattar-rengoring", "hudvard-ansikte",
  "husbil-husvagn", "hushallsapparater", "jakt-fiske", "juldekoration", "kalas-fest",
  "koksmaskiner-apparater", "koksredskap-tillbehor", "kompressorer-tryckluft", "kontorstillbehor", "kropp-valbefinnande",
  "kyl-frys", "lek-tillbehor-for-husdjur", "leksaker-spel", "lyft-transport", "massage-aterhamtning",
  "matbord-stolar", "matforvaring-koksorganisering", "pallar", "pool-spa", "pumpar",
  "redskapsbodar-forrad", "salong-spa", "sangar-sovrum", "selar-koppel-transport", "serveringsvagnar-rullvagnar",
  "sideboards-vitrinskap", "skrivbord", "smart-hem-sakerhet", "soffbord-smabord", "soffor-baddsoffor",
  "solskydd-paviljonger", "speglar", "spel-bordsspel", "staket-grindar", "storkok-restaurang",
  "takracken-lastbarare", "tradgardsanlaggning-konstgras", "tradgardsdekor-belysning", "tradgardsmaskiner", "tradgardsskotsel-bevattning",
  "trall-racken", "traning-gym", "tvatt-stad", "utelek-spel", "utemobler",
  "vard-labb", "varme-ventilation-ac", "vaxthus-odling", "verkstadsmaskiner", "verkstadsutrustning",
  "verktygstillbehor", "vvs-vatten",
]);

/** 0 = typsida, 1 = en egen sort, 2 = samling. Lägst visas i brödsmulan. */
export function sortklass(slug: string): 0 | 1 | 2 {
  if (Object.hasOwn(TYPSIDOR, slug) || Object.hasOwn(ALDRE_TYPSIDOR, slug)) return 0;
  return SAMLINGAR.has(slug) ? 2 : 1;
}

/**
 * Får kategorin en egen sida per prisgräns (/under-1000-kr/…)? Inte de nya
 * sorterna: de är redan smala, och 66 av 88 hade fått en sida till med nästan
 * samma varor. Den hade tävlat med sorten om samma ord i Google. Kunden har
 * prisfiltret på sidan, och adressen leder till kategorin.
 *
 * De äldre kategorierna behåller sina, för de har klick från Google.
 */
export function harPrissida(slug: string): boolean {
  return !Object.hasOwn(TYPSIDOR, slug);
}

/**
 * Samlingarna en kategori hör till, huvudsamlingen först. Bara de som finns bland
 * `alla` och ligger i samma avdelning. Varans brödsmula visar den varan ligger i.
 */
export function modrarFor<C extends { slug: string; parentId: string | null }>(
  kategori: C,
  alla: readonly C[],
): C[] {
  if (!Object.hasOwn(MODER, kategori.slug) || kategori.parentId === null) return [];
  const slugs = [MODER[kategori.slug], ...(TYPSIDOR[kategori.slug]?.aven ?? [])];
  return slugs.flatMap((slug) => alla.find((c) => c.slug === slug && c.parentId === kategori.parentId) ?? []);
}

/** Huvudsamlingen: den som sortens egen sida visar i sin brödsmula. */
export function moderFor<C extends { slug: string; parentId: string | null }>(
  kategori: C,
  alla: readonly C[],
): C | undefined {
  return modrarFor(kategori, alla)[0];
}

/** Typsidorna under en samling, i samma ordning som `alla`. */
export function typerUnder<C extends { slug: string; parentId: string | null }>(
  samling: C,
  alla: readonly C[],
): C[] {
  return alla.filter((c) => modrarFor(c, alla).some((m) => m.slug === samling.slug));
}
