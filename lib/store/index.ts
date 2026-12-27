import type { FulfillmentTask, TaskStatus } from "../orders/types";
import type { VariantMapping } from "../import/pipeline";
import type { MappningFalt, SKU_FALT } from "./mappningsfalt";

// Lagringsabstraktion för mappningar, fulfillment-tasks och idempotens.
//
// OBS: Standardimplementationen (memory.ts) är in-memory och överlever INTE en
// serverless-omstart. För produktion ska detta backas av en Wix Data-collection
// eller en databas. Interfacet hålls litet så bytet blir enkelt.

export type DraftStatus = "pending_review" | "published" | "rejected";

/** Per-bild verdict från Claude vision (sparas på mapping för granskning). */
export interface ImageAnalysisEntry {
  url: string;
  verdict: "ok" | "warn" | "reject";
  /** Svensk anledning, visas i /admin/queue. Tom om verdict=ok. */
  reason: string;
}

/** Claude-förslag på Wix-kategori. */
export interface CategorySuggestionRecord {
  collectionSlug: string | null;
  collectionId?: string;
  collectionName?: string;
  confidence: number;
  /** Svensk motivering, visas i kö-UI:t. */
  reason: string;
  /**
   * "auto" = redan tilldelad i Wix vid import (confidence > 0.7).
   * "suggested" = väntar på Leonards ett-klick (0.4–0.7).
   * "uncategorized" = för låg confidence eller fel — manuell hantering.
   */
  status: "auto" | "suggested" | "uncategorized";
}

/**
 * Vilken leverantör produkten kommer FRÅN. Saknas = "aliexpress" — alla rader
 * som skapades innan Aosom-importen fanns är AliExpress-produkter.
 *
 * Fältet är inte kosmetiskt. Hela synk-, prisbevaknings- och recensionskedjan
 * slår upp `supplierProductId` mot AliExpress API. Ett Aosom-artikelnummer
 * skickat dit är i bästa fall ett bortkastat anrop per produkt och körning, i
 * sämsta fall ett svar som tolkas som "listningen är borta". Se
 * lib/store/supplier.ts#isAliExpressMapping.
 *
 * ☠️ LISTAN OCH TYPEN HÄRLEDS UR SAMMA ARRAY, så de kan inte glida isär (samma
 * grepp som `ROUNDING_STRATEGIES`). En ny leverantör läggs till HÄR, och då
 * blir varje `switch` med `assertNever` som inte tar ställning till den ett
 * typfel, och `next build` stoppar bygget. VEVOR lades till 2026-10-21 utan
 * eget beteende: varje val gör ingenting för en VEVOR-rad tills dess steg är
 * byggt.
 */
export const LEVERANTORER = ["aliexpress", "aosom", "vevor"] as const;
export type MappingSupplier = (typeof LEVERANTORER)[number];

/**
 * Vad `mappingSupplier()` svarar: en känd leverantör, eller "okand" när
 * `supplier`-fältet bär ett värde utanför listan. Fältet är fri text i
 * databasen, och en sådan rad hoppas redan över av både AE- och Aosom-vägarna.
 * Att svara "okand" i stället för att kasta håller loopar över hela katalogen
 * vid liv, och varje `switch` måste ta ställning även till den.
 */
export type Leverantor = MappingSupplier | "okand";

/**
 * Granskningsköns filter (/admin/queue). Alla som är på måste stämma. Urvalet
 * står i två former som svarar exakt lika, i lib/store/granskningsko.ts.
 */
export interface KoFilter {
  /** Bara EU-lager: `hasEuWarehouse === true`. */
  euOnly?: boolean;
  /** Bara de som behöver AI-polering: `needsAiPolish === true`. */
  polishOnly?: boolean;
  /** Bara de prisspärrade: `priceUnverified` är en text. */
  priceOnly?: boolean;
  /** Bara den leverantören, som `mappingSupplier()` ser den. */
  leverantor?: MappingSupplier;
}

/** Köns ordning: nyast importerad först, eller EU-lager först och sedan nyast. */
export type KoSortering = "date" | "eu";

/** En läsning ur granskningskön. */
export interface KoLasning {
  filter?: KoFilter;
  /** Default "date". */
  sort?: KoSortering;
  /** Så många, i ordningen. Utan: alla som matchar. */
  limit?: number;
}

export interface ProductMappingRecord {
  supplierProductId: string;
  /** Leverantör. Saknas = "aliexpress" (back-compat med alla äldre rader). */
  supplier?: MappingSupplier;
  /**
   * AOSOM: fraktens andel av den landade kostnaden vid importen, 0-1.
   *
   * Finns för att poleringskön ska kunna sortera. Aosoms SE-frakt är per kolli
   * och skalar med vikten, och på 1 175 av 5 566 importerbara artiklar kostar
   * frakten MER än varan (andel > 0,5). De går att sälja, men marginalen är
   * borta innan påslaget ens är satt — den som poleras först ska vara den som
   * bär. Medianen över feeden är 0,40.
   */
  aosomFreightShare?: number;
  /**
   * AOSOM: lagersaldot vi SENAST skrev till Wix för den här produkten.
   *
   * Finns för att lagersynken ska slippa läsa Wix för varje produkt i varje
   * körning. Feeden ger 6 000 rader i ett anrop, men lagerskrivningen kräver en
   * Wix-GET per produkt för att få postens id och revision — och saldot ändras
   * bara för en minoritet mellan två körningar. Skiljer sig feedens siffra inte
   * från den här rörs Wix inte alls.
   *
   * Skrivs FÖRST efter en lyckad skrivning, aldrig före: annars hade ett
   * misslyckat anrop bokförts som synkat och produkten hoppats över för alltid.
   */
  aosomSyncedQty?: number;
  /** AOSOM: ISO-tid för senaste lyckade lager-/prissynk. */
  aosomSyncedAt?: string;
  /**
   * AOSOM: tillverkarens EGNA aggregat, taget rått ur produktsidans
   * `aggregateRating`.
   *
   * ☠️ FÅR ALDRIG RÄKNAS UR DE HÄMTADE TEXTERNA. JSON-LD bär högst fem
   * recensioner av ibland åttiotalet, och Aosoms urval lutar högt — uppmätt
   * snitt 4,86 över 30 spridda produkter ur vår katalog (2026-08-29). Räknas
   * snittet av de fem blir deras filter vår sanning, och sidan påstår "5,0 av
   * 5 recensioner" där verkligheten är "4,8 av 88".
   *
   * Paret är också det som gör härkomstraden ärlig: produktsidan visar
   * `aosomReviewCount`, inte antalet rader vi råkar ha sparat.
   */
  aosomRating?: number;
  /** AOSOM: antal omdömen bakom `aosomRating`. Se noten där. */
  aosomReviewCount?: number;
  /**
   * AOSOM: vilken KÄLLBILD varje uppladdad Wix-fil kom från.
   *
   * ☠️ DET HÄR FÄLTET ÄR SKILLNADEN MELLAN ATT LAGA EN BILD OCH ATT LADDA OM FEM.
   *
   * En wixstatic-adress avslöjar inte vilken av produktens fem källbilder den
   * hämtades från. Utan den kopplingen kunde bildreparationen inte veta VILKA
   * som saknades på en produkt med tre av fem, och laddade därför om alla fem
   * och ersatte listan. De gamla filerna blev föräldralösa — fyra körningar mot
   * en växande katalog gjorde att Wix-lagringen tog slut (2026-08-28), och
   * 37 000 filer fick städas bort efteråt.
   *
   * Med kopplingen sparad laddas bara det som faktiskt fattas om, och de
   * befintliga filerna behålls vid sitt id. Då uppstår inga föräldralösa alls.
   *
   * Saknas fältet härleds kopplingen ur Wix egen `sourceUrl`
   * (`getMediaSourceUrls`) — det är bootstrappen för allt som importerades
   * innan fältet fanns.
   */
  aosomBildFiler?: { kalla: string; fileId: string }[];
  wixProductId: string;
  variants: VariantMapping[];
  /**
   * Review-status. Nyimporterade produkter får "pending_review" och
   * visible:false i Wix tills Leonard publicerar via /admin/queue.
   * Saknar default = behandlas som "published" (back-compat med äldre rader).
   */
  draftStatus?: DraftStatus;
  /** ISO-tid när posten skapades. */
  createdAt?: string;
  /** ISO-tid när status-ändringen skedde (publish/reject). */
  reviewedAt?: string;
  /**
   * Sätts när den pensionerade radens Wix-produkt har raderats och raderingen
   * är BEKRÄFTAD (en läsning svarar 404). Skrivs bara av
   * lib/aosom/pensionerade.ts.
   *
   * ☠️ RADEN BEHÅLLS. Den är historiken (vilket utkast som blev färg var, och
   * när), och på en rad som pensionerats med artikelnumret kvar är det raden
   * som hindrar nattens import från att skapa samma utkast igen — se
   * `importSparr`.
   */
  wixRaderad?: { at: string; slug?: string };
  /**
   * `supplierProductId` som raden bar när dess Wix-produkt raderades.
   *
   * ☠️ LÄSES AV AOSOM-IMPORTENS DUBBLETTSPÄRR OCH INGEN ANNAN. Raderingen tömmer
   * `supplierProductId`, precis som pensioneringen av en givare gör, så att
   * synken, bildfixen, prisjämförelsen och konkurrentpriset hoppar över raden
   * av sig själva. Utan det här fältet hade spärren slutat se artikeln, och
   * nattens import hade skapat ett nytt utkast för en vara någon medvetet
   * pensionerat.
   */
  importSparr?: string;
  /** SEO-title som genererats vid import (visas i kön). */
  seoTitle?: string;
  /** Källadress till AliExpress-produkten — visas i kön. */
  sourceUrl?: string;
  /** Claude vision-analys per bild. Saknas = analyserades inte. */
  imageAnalysis?: ImageAnalysisEntry[];
  /** Claude-förslag på Wix-kategori. Saknas = ej kategoriserad. */
  categorySuggestion?: CategorySuggestionRecord;
  /**
   * Aggregerade warehouse-koder (t.ex. ["ES","CN"]). Tom/saknas = okänt.
   * Används av /admin/queue-filter och av sajten för EU-badge.
   */
  shipsFromCountries?: string[];
  /** True om någon variant skickas från EU-lager (snabbsorterings-flagga). */
  hasEuWarehouse?: boolean;
  /**
   * Klassificering: "EU" = alla varianter från EU; "CN" = inga; "MIXED" =
   * några varianter EU och några inte; "UNKNOWN" = saknar data.
   */
  warehouseClass?: "EU" | "CN" | "MIXED" | "UNKNOWN";
  /**
   * Sätts om Wix gav DUPLICATE_SLUG_ERROR och importen lade på ett suffix.
   * /admin/queue visar "Slug auto-justerad"-badge när detta är satt.
   */
  slugSuffix?: string;
  /**
   * Sync-prioritet (Feature 4 — prioriterad sync). Styr ordningen i
   * /api/cron/aliexpress-sync: "high" synkas före "normal"/"low" oavsett
   * lastCheckedAt. Saknas = behandlas som "normal" (back-compat).
   *   - "high": bestsellers (top-50 senaste 30 dgr) + nyss köpta produkter.
   *   - "normal": default rullande kö (äldsta lastCheckedAt först).
   *   - "low": avprioriterad (t.ex. långsam-säljare) — synkas sist.
   * Sätts av applyBestsellerPriority (daglig) + order-webhooken (vid köp).
   */
  priority?: "low" | "normal" | "high";
  /** Svensk motivering till varför priority sattes — visas i admin. */
  priorityReason?: string;
  /** ISO-tid då priority senast ändrades automatiskt. */
  priorityUpdatedAt?: string;
  /**
   * AliExpress seller/store-id (Feature 6 — säljar-score). Foreign key till
   * FyndplatsSuppliers. Sätts vid import om extensionen kunde skrapa säljaren.
   * Saknas = importerad innan säljarspårningen fanns (eller säljaren okänd).
   */
  supplierId?: string;
  /** AE-butikens namn (denormaliserat för admin-vyer, slipper extra uppslag). */
  supplierName?: string;
  /**
   * ISO-tid då vi senast LETADE efter AliExpress-recensioner för produkten.
   * Sätts även när AE inte hade några — utan den stämpeln kan en schemalagd
   * backfill inte se skillnad på "aldrig kollad" och "kollad, inget fanns", och
   * skulle hämta om de ~40 % recensionslösa produkterna vid varje körning i all
   * evighet. Stämpeln gör att körningen konvergerar och sedan blir en no-op.
   * Recensionslösa produkter kollas om efter REVIEW_RECHECK_DAYS (nya
   * recensioner dyker upp hos AE över tid).
   */
  reviewsCheckedAt?: string;
  /**
   * True när produkten importerades RÅ (AI_ENRICHMENT_ENABLED=false): ingen
   * Claude-text/kategori/bild-ranking kördes. /admin/queue visar då en
   * "✨ Behöver AI-polering"-badge + knapp för att polera via chatten. Saknas =
   * normalt AI-berikad import (back-compat med äldre rader).
   */
  needsAiPolish?: boolean;

  /**
   * Lås priset: Aosom-synken räknar om och skriver ALDRIG priset på den här
   * raden. Lagret synkas som vanligt.
   *
   * ☠️ ETT LÅS ÄR INTE ETT PRIS. Husets regel är `1,20 × landedCostSek`, och
   * synken tillämpar den på varje Aosom-rad var sjätte timme. Vill man hålla
   * ett pris ÖVER regeln — t.ex. en vara som redan säljer bra dyrare — finns
   * ingen annan väg än att säga åt synken att låta bli. Utan låset skriver
   * nästa körning tillbaka regelpriset, och det ser ut som om ändringen "inte
   * tog".
   *
   * ⚠️ PRISET SLUTAR DÅ OCKSÅ FÖLJA KOSTNADEN. Stiger Aosoms frakt äts
   * marginalen tyst. Därför räknas låsta rader i synkens summering
   * (`prisLasta`) i stället för att bara hoppas över — ett lås som ingen ser
   * är ett lås som glöms bort.
   */
  prisLast?: boolean;
  /**
   * true: produkten får aldrig medlemspris (medlemskapet E2, flaggad i admin).
   * Golvrutten (lib/medlem/golv.ts) ger den då inget golv, och butikens
   * prismotor lämnar raden på listpriset. Saknas: medlemspris när kostnaden
   * är känd.
   */
  ejMedlemspris?: boolean;
  /**
   * Dealproffsens pris för samma Aosom-artikel, sparat av
   * `/api/admin/konkurrentpris` läge `spara` (lib/pricing/konkurrentregel.ts).
   *
   * ☠️ BÄR ALDRIG ARTIKELNUMRET — raden är redan nycklad på det. Priset är
   * `price_amount` (vad kunden betalar), aldrig det överstrukna.
   *
   * ⚠️ `hamtad` ÄR REGELNS SÄKRING. Synken prissätter bara mot ett pris yngre
   * än KONKURRENT_MAX_ALDER_DAGAR; ett äldre fryser raden i stället för att
   * sänka den till golvet. Slutar jämförelsen köras syns det i `konkurrentFrysta`.
   */
  konkurrent?: {
    pris: number;
    hamtad: string;
  };
  /**
   * Prisläge mot dealproffsen: "A" = 2 % under, "B" = 5 % under
   * (marknadsplan v3, testet som avgör regeln). Lottas deterministiskt ur
   * wix-id:t av `/api/admin/konkurrentpris` läge `lotta`.
   *
   * ☠️ SAKNAS FÄLTET GÄLLER HUSETS REGEL, exakt som förut. Konkurrentregeln är
   * opt-in per rad; att deploya den ändrar inte ett enda pris.
   */
  prisgrupp?: "A" | "B";
  /**
   * Senaste genomförda prishöjningen på raden (lib/pricing/ae-prishojning.ts).
   *
   * ☠️ FÄLTET ÄR IDEMPOTENSEN, INTE EN LOGGRAD. Höjningen rör ~1 000 produkter
   * och rutten har 300 sekunder, så den MÅSTE kunna köras om. Utan en stämpel
   * kan planen inte skilja "ännu inte höjd" från "redan höjd": en omkörning
   * efter ett avbrott hade tagit 599 → 659 → 725, och ingenting i svaret hade
   * sett fel ut. Planen hoppar därför över varje rad som redan bär samma
   * `kampanj`.
   *
   * Kampanjnamnet är anroparens, inte ett datum: två höjningar samma dag ska
   * gå att skilja åt, och en avbruten körning ska gå att återuppta med exakt
   * samma namn.
   */
  prishojning?: {
    kampanj: string;
    fran: number;
    till: number;
    nar: string;
  };
  /**
   * Satt när variantpriserna inte gick att bekräfta vid import: alla varianter
   * delade inköpspris utan per-SKU-täckning (lib/import/price-trust.ts).
   * Produkten hålls som utkast och /admin/queue visar motiveringen, som är
   * värdet självt.
   */
  priceUnverified?: string;
  /**
   * Variantvärden/axelnamn som förblev (halv-)engelska vid importen (tabell+
   * cache+AI löste dem inte). Kö-badgen listar dem — de är key-låsta i Wix V3,
   * så fixen är omimport efter tabell-/AI-rättning, inte polering i efterhand.
   */
  unresolvedVariantValues?: string[];
  /**
   * VEVOR: det poleringen ska kontrollera före publicering
   * (lib/vevor/granskning.ts): GPSR-status, möjlig medicinteknik och
   * bildmönstret. Sätts av importen. GPSR-statusen skrivs om när uppgifterna
   * förs in (/api/admin/vevor-gpsr, lib/vevor/gpsr.ts); importen sätter bara
   * de två sista.
   *
   * ☠️ BÄR INGA IDENTIFIERARE. Poleringens läsning skriver ut fältet i en
   * publik Actions-logg, så det får aldrig bära artikelnummer eller adresser.
   */
  vevorGranskning?: {
    gpsr: "komplett" | "bara_tillverkare" | "saknas" | "manual_ej_last" | "ingen_manual";
    medicinteknik: boolean;
    bildmonster: "ny" | "gammal" | "okant";
    bildgranskning: boolean;
    /**
     * Ett vapenskåp eller vapenfodral (lib/vevor/kategorier.ts). Publiceras inte
     * (Leonards beslut 2026-10-31) och får ingen kategori. Saknas på rader från
     * före 2026-10-31 och på allt som inte är vapenskåp.
     */
    vapenskap?: boolean;
    /**
     * En destillator som uppenbarligen är ägnad för tillverkning av sprit
     * (alkohollagen 2 kap. 1 §, lib/vevor/kategorier.ts). Får inte överlåtas,
     * publiceras alltså inte och får ingen kategori. Saknas på rader från före
     * 2026-10-31 och på allt annat.
     */
    spritapparat?: boolean;
  };
  /**
   * VEVOR: varje artikel produkten bär, med prefix ("vevor:<artikel>"):
   * radens egen och, på en familj, varje variants (steg 8). Dubblettspärren
   * frågar efter fältet (`mappningarForLeverantorsId`), så en artikel som
   * sitter som variant är lika upptagen som en med egen rad.
   *
   * ☠️ BÄR ARTIKELNUMMER. Skrivs aldrig ut i en publik logg: poleringens
   * läsning (polish-mapping.yml) har en tillåtelselista som inte tar med det.
   */
  vevorArtiklar?: string[];
}

export interface AuditEntry {
  at: string;
  /** Typ av händelse, t.ex. "import", "price-alert", "stock", "order", "ship", "cancel". */
  kind: string;
  /** Referens (produkt-/order-/task-id). */
  ref?: string;
  detail?: string;
}

/**
 * Persisterad AliExpress OAuth-state. expiresAt är när access_token slutar
 * gälla (absolut timestamp, inte sekunder kvar) så Task B kan schemalägga
 * refresh utan att behöva känna till när den persisterades.
 */
export interface AliExpressTokenRecord {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

export interface Store {
  // --- Idempotens för webhooks ---
  hasSeenEvent(eventId: string): Promise<boolean>;
  markEventSeen(eventId: string): Promise<void>;

  // --- Produktmappningar ---
  saveMapping(record: ProductMappingRecord): Promise<void>;
  getMappingByWixProductId(wixProductId: string): Promise<ProductMappingRecord | null>;
  /** Flera rader på en gång, nycklade på Wix-produkt-id. En rad som saknas finns inte i svaret. */
  getMappingsByWixProductIds(wixProductIds: string[]): Promise<Map<string, ProductMappingRecord>>;
  /**
   * Sparar flera rader och svarar PER RAD: de som inte bevisligen sparades,
   * med skälet. I Wix räknas en rad bara när Wix uttryckligen bekräftat den
   * (`sparaManga`).
   */
  saveMappings(records: ProductMappingRecord[]): Promise<{ fel: { wixProductId: string; fel: string }[] }>;
  listMappings(): Promise<ProductMappingRecord[]>;
  /**
   * Bara de uppräknade fälten (och `wixProductId`), i samma ordning som
   * `listMappings()`. Med `forsta` bara de första raderna i den ordningen.
   *
   * För sidor som läser några fält ur många rader. Hela tabellen med hela
   * rader: 42 anrop, 27,4 MB och 19,0 sekunder. Med tre fält och 1 000 rader
   * per anrop: 21 anrop och 11,0 sekunder (mätt 2026-12-16, se
   * lib/store/mappningsfalt.ts).
   */
  listMappingFalt<K extends keyof ProductMappingRecord>(
    falt: readonly K[],
    opts?: { forsta?: number },
  ): Promise<MappningFalt<K>[]>;
  /**
   * Raderna som har en variant med exakt den här SKU:n, utan hänsyn till stora
   * och små bokstäver, med bara id, titel och varianter. Wix söker själv i
   * varianterna; förut lästes hela tabellen för en SKU.
   */
  mappningarMedSku(sku: string): Promise<MappningFalt<(typeof SKU_FALT)[number]>[]>;
  /**
   * Antalet utkast som väntar på granskning (`draftStatus` "pending_review",
   * uttryckligen satt, som granskningskön räknar), med köns filter om de ges.
   *
   * Översikten och kön läste förut alla rader för att räkna dem: 20 509 rader
   * i 42 anrop, 28,6 MB och 19,3 sekunder, mätt 2026-12-15. Wix räknade samma
   * sak på 0,26 sekunder, och med ett filter på 0,26–0,56 sekunder.
   */
  countPendingReview(filter?: KoFilter): Promise<number>;
  /**
   * Köns utkast i ordningen, som hela rader: korten visar bilder, varianter
   * och kategoriförslag. Med `limit` bara de första (300 hela rader läses på
   * 0,5 sekunder, 356 kB, mätt 2026-12-15).
   */
  listPendingReview(q: KoLasning): Promise<ProductMappingRecord[]>;
  /**
   * De `limit` publicerade eller avvisade raderna med nyast `createdAt`, alltså
   * nyast IMPORTERADE, inte nyast granskade. Kösidans "Senast granskade" har
   * alltid sorterat så.
   */
  listReviewedNewestFirst(limit: number): Promise<ProductMappingRecord[]>;
  /**
   * Tar bort raden. Bara för raderingen av opolerade VEVOR-utkast
   * (lib/vevor/radera-utkast.ts), som först raderat produkten i Wix och sett
   * en 404. En rad som redan var borta är inget fel.
   */
  deleteMapping(wixProductId: string): Promise<void>;
  /**
   * Raderna som bär något av id:na i `supplierProductId`, `importSparr` eller
   * `vevorArtiklar`.
   *
   * För en imports dubblettspärr: en fråga per tugga i stället för hela listan.
   * VEVOR-importen tar ~15 600 artiklar, och att läsa alla mappningar i varje
   * körning hade blivit 44 sidor om 500 rader var femte minut.
   */
  mappningarForLeverantorsId(ids: string[]): Promise<ProductMappingRecord[]>;
  /**
   * Raderna vars `supplierProductId` börjar med prefixet ("aosom:", "vevor:").
   *
   * För synkerna, som var och en arbetar med EN leverantörs rader. Att läsa
   * hela katalogen och filtrera i koden hade efter VEVOR-importen betytt runt
   * 22 000 rader per körning för Aosom-synkens ~5 000 (uppmätt 2026-10-29:
   * 4 827 av 7 398 bar prefixet "aosom:").
   */
  listMappingsMedPrefix(prefix: string): Promise<ProductMappingRecord[]>;

  // --- Fulfillment-tasks ---
  upsertTask(task: FulfillmentTask): Promise<void>;
  /** Skapar bara om taskId inte redan finns (idempotent per orderrad). */
  createTaskIfAbsent(task: FulfillmentTask): Promise<boolean>;
  listTasks(status?: TaskStatus): Promise<FulfillmentTask[]>;
  /**
   * Alla tasks för EN order (`${orderId}:${lineItemId}`-nycklar delar orderId).
   * Server-side-filtrerat i wix-data ({orderId}) — undviker full-scan per
   * refund/cancel-event. Används av F19 refund/cancel-grenen.
   */
  listTasksByOrderId(orderId: string): Promise<FulfillmentTask[]>;
  /**
   * Tasken bakom ETT spårningsnummer, eller null. Kundens /sparning slår upp
   * AliExpress-ordern den vägen (`/api/tracking-events`).
   *
   * ☠️ Finns som STORE-metod, inte som ett Wix Data-anrop i rutten. Rutten
   * frågade förr Wix direkt, och överlevde därför migreringen som en 404 för
   * varje spårningsnummer — koden var oberörd, datan var borta. En backend som
   * bara EN modul väljer är hela poängen (lib/store/backend.ts).
   */
  getTaskByTrackingNumber(trackingNumber: string): Promise<FulfillmentTask | null>;
  setTaskStatus(taskId: string, status: TaskStatus): Promise<void>;
  /** Uppdaterar delmängd av en task (merge). Saknad task = tyst no-op. */
  updateTask(taskId: string, patch: Partial<FulfillmentTask>): Promise<void>;
  /**
   * Atomiskt dubbel-order-lås (CAS). Sätter `claimToken=token` ENBART om tasken
   * varken är claimad eller redan beställd (aliexpressOrderId tom). true = vi vann
   * låset → lägg ordern; false = någon annan håller det / redan lagd → AVBRYT.
   * Kastar bara vid okänt fel (fail-closed: lägg aldrig ordern på okänt låstillstånd).
   */
  claimTask(taskId: string, token: string): Promise<boolean>;
  /** Släpper låset om VI håller det (claimToken === token). No-op annars. Kastar aldrig. */
  releaseTask(taskId: string, token: string): Promise<void>;
  /**
   * Atomiskt CAS: sätt status="cancelled" ENBART om tasken varken är claimad (pågående
   * orderläggning) eller redan beställd (aliexpressOrderId tom). Samma villkor som
   * claimTask → cancel och orderläggning är ÖMSESIDIGT uteslutande (stänger TOCTOU:n där
   * en cancel på en stale snapshot annars klobbrar en task place-order just hunnit claima).
   *   - "applied"   → vi avbröt rent (ingen orderläggning på gång).
   *   - "blocked"   → claimad ELLER redan beställd → anroparen läser om färskt och avgör
   *                   (avbeställ + AE-larm om order finns; annars flagga cancelMidOrder).
   *   - "not-found" → tasken finns inte.
   * Kastar bara vid okänt fel (anroparen avgör fail-open).
   */
  cancelTaskIfFree(taskId: string): Promise<"applied" | "blocked" | "not-found">;

  // --- Audit-logg (spårbarhet) ---
  appendAudit(entry: AuditEntry): Promise<void>;
  listAudit(limit?: number): Promise<AuditEntry[]>;
  /**
   * Raderar audit-rader äldre än `days` dygn. Utan den växer loggen obegränsat:
   * synk-loggen fick retention i #332, audit-loggen glömdes och stod på 4 723
   * rader. Ingen läser äldre rader — listAudit() hämtar de N senaste.
   *
   * Returnerar en kort statussträng för loggning (Wix svarar med ett jobId,
   * minnes-storen med antal raderade rader).
   */
  pruneAuditOlderThan(days: number, nowMs?: number): Promise<string>;

  // --- AliExpress OAuth-tokens ---
  /** Returnerar persisterade tokens, eller null om inga finns än (cold bootstrap). */
  getAliExpressTokens(): Promise<AliExpressTokenRecord | null>;
  /** Skriver tokens (overwrite). Last-write-wins; concurrency-lock är Task B:s ansvar. */
  saveAliExpressTokens(record: AliExpressTokenRecord): Promise<void>;
}
