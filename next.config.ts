import type { NextConfig } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { danskBygge } from "./lib/dk/bygge.ts";
import { LAND } from "./lib/land.ts";

// Landet läses redan här, så att ett stavfel i NEXT_PUBLIC_LAND stoppar bygget i
// stället för att ge en svensk butik i fel projekt. Raden syns i Vercels bygglogg.
console.info(`Butiken byggs för ${LAND.kod}`);

// Utfasade Kina-produkter (2026-06): sortimentet går helt till EU-lager (snabb
// leverans). När dessa gamla produkter avpubliceras i Wix 301:as deras
// /produkt/<slug> till /alla-produkter — länkkraften bevaras och inga döda
// länkar/404:or uppstår (Googles rekommendation för utgångna produkter).
// KEEP_LIVE = ev. undantag som INTE fasas ut. TOM nu — hela Kina-batchen (alla
// 207, inkl. träningsvästarna) är utfasad; sortimentet är 100 % EU-lager.
const RETIRED_CHINA_SLUGS: string[] = JSON.parse(
  readFileSync(join(process.cwd(), "data/retired-china-slugs.json"), "utf8"),
);

// Gamla Wix-produkter som INTE finns i headless-katalogen (2026-08-28).
//
// Wildcarden /product-page/:slug → /produkt/:slug längre ner skrevs för de 204
// produkter vars slug var oförändrad vid migrationen. För allt annat gjorde den
// skada: den omdirigerade till en /produkt/-sida som inte finns, så Google fick
// en 308 rakt in i en 404 — sämre än en ren 404, eftersom den kostar två
// genomsökningar och ändå rapporteras som "Hittades inte".
//
// MÄTT i Search Console-exporten 2026-08-28: av 174 URL:er med 404 var 131
// exakt det här fallet (alla /product-page/…). Och det var inte bara
// genomsökningsspill — de bar 5 080 exponeringar och 68 klick på 92 dagar,
// alltså 6,7 % av sajtens exponeringar och 5,6 % av klicken, rakt in i väggen.
//
// Målen är kurerade per slug (nyckelordsmappning mot levande kategorier, sedan
// granskade mot exponeringsdatan) i stället för en klumpomdirigering till
// /alla-produkter: Google behandlar "många döda URL:er → en generisk sida" som
// soft-404 och släpper rankingen ändå, och en relevant kategori landar dessutom
// köparen på rätt hylla. Samma resonemang som RETIRED_REDIRECT_OVERRIDES ovan.
const LEGACY_WIX_REDIRECTS: Record<string, string> = JSON.parse(
  readFileSync(join(process.cwd(), "data/legacy-wix-redirects.json"), "utf8"),
);
const legacyWixRedirects = Object.entries(LEGACY_WIX_REDIRECTS).map(([slug, destination]) => ({
  source: `/product-page/${slug}`,
  destination,
  permanent: true,
}));
const KEEP_LIVE = new Set<string>([]);

// Utfasade produkter med FAKTISK Google-ranking/exponeringar pekas till närmaste
// RELEVANTA kategori i stället för generiska /alla-produkter. Skäl: Google
// behandlar ofta "många döda URL:er → en generisk samlingssida" som en soft-404
// och släpper rankingen ändå; en topikalt relevant kategori bevarar länkkraften
// OCH landar köparen på rätt EU-hylla (bättre konvertering än en 400+ produkters
// vägg). Bara sluggar med reella exponeringar kureras här — resten faller på
// /alla-produkter nedan. Alla mål verifierade som levande kategorier (≥1 produkt)
// 2026-07-09. Örhängen har inget relevant mål (smycken-kategorin är tom → /butik),
// så den lämnas medvetet på /alla-produkter.
const RETIRED_REDIRECT_OVERRIDES: Record<string, string> = {
  "robust-paraply-med-uv-skydd": "/kategori/solskydd-paviljonger",
  "traningsvastar-for-lag-numrerade-sportvastar": "/kategori/traning-gym",
  "vikbar-skotbadd-vattentat-och-portabel-skotmatta": "/kategori/baby-smabarn",
  "vagghangd-utfallbar-kladhangare-i-tra-platsbesparande": "/kategori/forvaring-organisering",
  "elektrisk-aggkokare": "/kategori/koksmaskiner-apparater",
  // Semrush 2026-09-23: de här två rankade fortfarande (390 resp. 110 sökningar/mån)
  // men landade på /alla-produkter. Dammsugaren har en direkt efterträdare i
  // katalogen; ögonmasken har ingen, så närmaste levande kategori.
  "sladdlos-handdammsugare-bil": "/produkt/sladdlos-handdammsugare-30000pa-borstlos-bil",
  "uppvarmd-ogonmask": "/kategori/kropp-valbefinnande",
  // SEO-rapporten 2026-12-27: varorna vars gamla adress visades minst åtta gånger
  // i Google på sex månader och där butiken säljer något av samma slag. Glas,
  // myggdödare, smycken och mobilskal har ingen egen hylla och ligger kvar på
  // /alla-produkter. Projektorn och nackfläkten har varsin guide.
  "4k-stod-projektor-med-300-ansi": "/blogg/barbar-projektor-kopguide-2026",
  "bladlos-nackflakt": "/blogg/bladlos-nackflakt-kopguide-2026",
  "spikmatta-akupressurmatta-kudde-rygg-nacke": "/kategori/massage-aterhamtning",
  "infrarod-led-terapi-pad-rodljus": "/kategori/massage-aterhamtning",
  "shiatsu-massageapparat-for-nacke-och-axel": "/kategori/massage-aterhamtning",
  "handhallen-kladangare": "/kategori/hushallsapparater",
  "elektrisk-luddborttagare": "/kategori/hushallsapparater",
  "elektrisk-rengoringsborste-8-i-1-sladdlos": "/kategori/hushallsapparater",
  "speedy-tail-2-0-olika-interaktiv": "/kategori/lek-tillbehor-for-husdjur",
  "duschmunstycke-hogtryck": "/kategori/badrumsrenovering",
  "bidedusch-toalett": "/kategori/badrumsrenovering",
  "manuell-mathackare": "/kategori/koksredskap-tillbehor",
  "silikonmatta-for-diskbank-vattensamlare-och-avlastningsyta": "/kategori/koksredskap-tillbehor",
  "digital-stektermometer": "/kategori/koksredskap-tillbehor",
  "hopfallbart-mikrovagslock-stankskydd": "/kategori/koksredskap-tillbehor",
  "whiskey-stenar-i-rostfritt-stal-4": "/kategori/koksredskap-tillbehor",
  "svamphallare-diskho-sjalvhaftande-rostfritt-stal": "/kategori/koksredskap-tillbehor",
  "elektrisk-konservoppnare": "/kategori/koksredskap-tillbehor",
  "mandolinskarare-rostfritt-stal": "/kategori/koksredskap-tillbehor",
  "snabbtorkande-diatomitmatta-for-kok-och-badrum": "/kategori/badrum-hemtextil",
  "badrumshylla-vaggmonterad-duschhylla-i-rostfritt-stal": "/kategori/badrum-hemtextil",
  "duschskrapa-i-silikon-for-glas-speglar": "/kategori/badrum-hemtextil",
  "hopfallbar-djurhage-sexkantig-lekbur-for-smadjur": "/kategori/valphagar-hundhagar",
  "babyleksak-vattenfylld-tummy-time-lekmatta-100": "/kategori/baby-smabarn",
  "barnsked-i-mjuk-silikon-traningssked": "/kategori/baby-smabarn",
  "silikonbitring-for-bebis-mjuk-och-saker": "/kategori/baby-smabarn",
  "babygym-i-tra-stabil-aktivitetsstallning": "/kategori/baby-smabarn",
  "barnsakerhet-horn-och-kantsskydd-i-mjuk": "/kategori/baby-smabarn",
  "napphallare-i-silikon-och-tra-saker": "/kategori/baby-smabarn",
  "hopfallbar-matstol-for-barn-justerbar": "/kategori/barnmobler",
  "transparent-dorrstopp-i-silikon-sjalvhaftande": "/kategori/dorrar-dorrbeslag",
  "tuggskyddad-hamsterbur-med-tillbehor-rymlig": "/kategori/hamsterburar-gnagarburar",
  "digital-bagagevag": "/kategori/friluftsliv-resa",
  "lyxig-necessar-med-flera-fack": "/kategori/friluftsliv-resa",
  "resenacessar-vattentalig-och-rymlig-necessar": "/kategori/friluftsliv-resa",
  "1-ars-fotobanner-12-manader-fodelsedagsgirlang": "/kategori/kalas-fest",
  "nackkudde-for-bil-memory-foam-universal": "/kategori/biltillbehor",
  "elektrisk-klovard-husdjur": "/kategori/palsvard-skotsel",
  "mjuk-skyddskrage-for-katt-sot-design": "/kategori/palsvard-skotsel",
  "hundbajspasehallare-med-krok-praktisk-dispenser": "/kategori/selar-koppel-transport",
  "elektrisk-precisionsskruvdragare": "/kategori/elverktyg",
  "solnedgangslampa-projektionslampa-med-16-farger": "/kategori/belysning",
  "portabel-fruktmixer-med-12-blad": "/kategori/koksmaskiner-apparater",
  "elektrisk-vinoppnare": "/kategori/vinstall-vinkylar",
  "sminkspegel-10x-led": "/kategori/speglar",
  "montessori-koksleksak-i-tra-pedagogiskt-kokset": "/kategori/leksakskok",
  "traleksak-med-bondgardsdjur-stapel-och-balansleksak": "/kategori/leksaker-spel",
  "digital-hopprep": "/kategori/traning-gym",
  "magtranare-ab-hjul": "/kategori/traning-gym",
  "mini-luftfuktare": "/kategori/varme-ventilation-ac",
  "varmluftsborste-med-lock-och-stylingfunktion-160": "/kategori/har-rakning",
};
// Målet för en utfasad produkts adress. De tre /product-page/-raderna med ny
// slug läser samma mål, så att de inte pekar på en adress som själv
// omdirigeras: en kedja kostar Google två genomsökningar per adress.
const retiredDestination = (slug: string) => RETIRED_REDIRECT_OVERRIDES[slug] ?? "/alla-produkter";
const chinaRedirects = RETIRED_CHINA_SLUGS.filter((s) => !KEEP_LIVE.has(s)).map((slug) => ({
  source: `/produkt/${slug}`,
  destination: retiredDestination(slug),
  permanent: true,
}));
// Samma mål från varans ännu äldre Wix-adress, i ett steg. Utan de här raderna
// går /product-page/<slug> först till /produkt/<slug> och sedan vidare.
const chinaWixRedirects = Object.entries(RETIRED_REDIRECT_OVERRIDES)
  .filter(([slug]) => !(slug in LEGACY_WIX_REDIRECTS))
  .map(([slug, destination]) => ({ source: `/product-page/${slug}`, destination, permanent: true }));

// OBS: tömda kategorier hanteras INTE här längre. Kategori-routen
// (app/kategori/[slug]/page.tsx) redirectar tomma/okända kategorier → /butik och
// återupplivar dem automatiskt så fort de får ≥1 synlig produkt. Det gör att en
// kategori-import inte kräver någon config-ändring.

const nextConfig: NextConfig = {
  experimental: {
    // Nexts egen typkoll hoppar över testfilerna. I 16.5 kör bygget annars
    // projektets tsc över ALLT i tsconfig, och testernas importer med
    // .ts-ändelse (som node behöver) fäller då bygget (2026-12-23).
    useTypeScriptCli: false,
    // `next dev` skriver annars ett stycke i AGENTS.md som ber varje AI-chatt
    // att uppgradera Next på egen hand. Uppgraderingar är Leonards beslut.
    agentUpgrade: false,
  },
  images: {
    // Global loader (lib/image-loader.ts): serverar varje <Image> direkt från
    // bildens egen CDN (Wix / Unsplash) med responsiv srcset, i stället för via
    // Vercels /_next/image-optimerare (kallstart + extra hop). remotePatterns
    // behålls som dokumentation av tillåtna värdar; optimeraren är förbikopplad.
    loaderFile: "./lib/image-loader.ts",
    // ☠️ Bredderna i srcset är butikens egna, inte Nexts (2026-11-25). På datorn
    // är kortets bildruta 247 px (265 till 2026-12-30) och produktsidans
    // huvudbild 542 px. Finns exakt de bredderna ritas filen pixel för pixel i
    // stället för att skalas om (530 är kortets fil på en telefon), och det är skillnaden
    // mellan en mjuk och en skarp bild (lib/bild-sizes.ts har mätningen).
    // Nexts 256 och 1080 är utbytta, inte kompletterade: varje bredd här
    // skrivs ut i varje bilds srcset, och en bredd strax över en annan ruta
    // gör den rutans bilder suddiga. Lägg inte till en bredd utan att mäta.
    // lib/bild-sizes.test.ts jämför talen med BILD_BREDDER_SMA och _STORA.
    imageSizes: [32, 48, 64, 96, 128, 247, 384, 530, 542],
    deviceSizes: [640, 750, 828, 1084, 1200, 1920, 2048, 3840],
    // Kvaliteter som <Image quality> får be om. Laddaren ovan skickar talet
    // vidare till bildens egen CDN; utan raden varnar Next i utvecklingsläget.
    qualities: [60, 75],
    remotePatterns: [
      { protocol: "https", hostname: "static.wixstatic.com" },
      // Curated kategori-hero-bilder (lib/category-groups.ts → CATEGORY_HERO_IMAGES).
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  async rewrites() {
    // ☠️ Flödena: den som tar emot gzip får adressen som alltid svarar
    // komprimerat. CDN:en håller en kopia per Accept-Encoding-sträng om svaret
    // varierar på rubriken, så variationen görs HÄR, före CDN:en, och blir två
    // adresser med var sin kopia (lib/feed/prisjakt-svar.ts, mätt 2026-11-11).
    // beforeFiles: /feed/<fil> är en riktig rutt och hade annars gått före.
    const komprimeradeFloden = ["google.xml", "products.xml", "pinterest.xml"].map((fil) => ({
      source: `/feed/${fil}`,
      has: [{ type: "header" as const, key: "accept-encoding", value: "(.*[, ])?gzip([,; ].*)?" }],
      destination: `/feed/gz/${fil}`,
    }));
    return {
      beforeFiles: komprimeradeFloden,
      fallback: [],
      afterFiles: [
      // 17TRACK-push: dashboardens webhook-URL ärvdes från Velo och pekar på
      // /_functions/track_webhook. Sen DNS-cutovern är fyndplats.se → Vercel, så
      // vi serverar den legacy-vägen vidare till den nya headless-handlern. Då
      // återupptas pushen UTAN att röra 17TRACK-dashboarden. (Next behandlar
      // mappar som börjar med "_" som privata → ingen riktig route kan ligga
      // där; därför en rewrite i stället för en fil under app/_functions/.)
      { source: "/_functions/track_webhook", destination: "/api/track17-webhook" },
      // ☠️ Sitemapen byggs av /api/sidkarta. En rutt som HETER sitemap.xml gör
      // Next till en fast fil som byggs vid deployen och aldrig förnyas (mätt
      // på www 2026-12-03: HIT med 13,5 timmars ålder). Se app/api/sidkarta.
      { source: "/sitemap.xml", destination: "/api/sidkarta" },
      ],
    };
  },
  // Säkerhetsheaders på alla svar. Förut skickades bara HSTS (extern audit
  // 2026-10-07). Ingen Content-Security-Policy ännu: den måste provas mot
  // Klarna, Wix bilder, GA4, Meta, Stripe (js.stripe.com och dess ramar) och
  // Vercels skript innan den slås på.
  // Ingen sida ramar in butiken, så inramning tillåts bara från samma källa.
  // ☠️ Permissions-Policy får aldrig stänga `payment`: Apple Pay och Google Pay i
  // kassan körs i Stripes ram och behöver den (app/kassa, lib/kassa/stripe-klient.ts).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        // Butikens typsnitt för Stripes ramar (lib/kassa/stripe-klient.ts, TYPSNITT_FIL):
        // ramen ligger på js.stripe.com, och ett typsnitt från en annan origin laddas
        // bara med CORS. Versionen står i filnamnet, så filen kan cachas ett år.
        source: "/fonts/:fil*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        // Betalsättens märken (components/payment-marks.tsx) på produktsidan, i
        // varukorgen och i kassan: förut frågade webbläsaren om dem på varje
        // sida (max-age=0). Filnamnen bär ingen version, så de får ett dygn och
        // sedan en vecka då den sparade visas medan en ny hämtas.
        source: "/payments/:fil*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        // ☠️ Inget flöde ska hamna i ett sökindex (Leonard 2026-11-26). Flödena
        // bär hela katalogen med pris, lager och EAN, och de öppna adresserna
        // saknade rubriken: länkar någon till en flödesfil kan en sökmotor ta
        // med den. Regeln gäller varje svar under /feed/, också 404 och de
        // komprimerade adresserna. Den hindrar ingen läsare från att hämta
        // filen. Bildsitemapen (/api/feed/image-sitemap.xml) är en sitemap som
        // sökmotorerna ska läsa, och har ingen regel.
        // lib/feed/hemlig-adress.test.ts håller regeln kvar.
        source: "/feed/:fil*",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
      {
        source: "/api/feed/products.xml",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
  async redirects() {
    return [
      // --- SEO-migration: gamla Wix-sajtens produkt-URL:er → headless ---
      // Google har indexerat /product-page/[slug] från gamla fyndplats.se.
      // Headless serverar produkterna på /produkt/[slug]. 204 av 207 produkter
      // har identisk slug → wildcard nedan tar dem. 301 (permanent) för att
      // föra över länkstyrka.

      // 3 produkter fick ny slug vid V1→V3-migrationen — explicita redirects
      // måste ligga FÖRE wildcarden (Next matchar i ordning, första träff vinner).
      //
      // VIKTIGT: source matchas mot URL-encoded pathname, INTE decoded.
      // Browsern skickar /product-page/%C3%A4ppelskalare... (ä → %C3%A4).
      // Om vi skriver "ä" rakt här matchar inte — wildcarden vinner istället
      // och pekar mot /produkt/[V1-slug-med-åäö] som inte finns → 404.
      // Därför är "ä" här %C3%A4, "ö" %C3%B6. Tredje slug:en har inga åäö.
      //
      // Alla tre är utfasade sedan dess, så de pekar direkt dit deras
      // /produkt/-adress pekar (retiredDestination överst).
      { source: "/product-page/%C3%A4ppelskalare-3-i-1-skalar-k%C3%A4rnar-ur-och-skivar", destination: retiredDestination("appelskalare-3-i-1-skalar-karnar-skivar"), permanent: true },
      { source: "/product-page/mini-soptunna-f%C3%B6r-bilen-550-ml-med-smart-trycklock", destination: retiredDestination("mini-soptunna-bil-550-ml-trycklock"), permanent: true },
      { source: "/product-page/vaggmonterad-solcellsdriven-uv-tandborststerilisator-automatisk-tankramspress", destination: retiredDestination("vaggmonterad-uv-tandborststerilisator-solcell"), permanent: true },

      // Gamla Wix-produkter som inte finns kvar — MÅSTE ligga före wildcarden,
      // annars skickar den dem till en /produkt/-sida som 404:ar. Se
      // LEGACY_WIX_REDIRECTS överst för mätningen som motiverar listan.
      ...legacyWixRedirects,
      ...chinaWixRedirects,

      // Wildcard: täcker de 204 produkter vars slug är oförändrad.
      { source: "/product-page/:slug", destination: "/produkt/:slug", permanent: true },

      // Gamla Wix V1-URL-strukturen /products/[slug] — Wix lagrar fortfarande den
      // som canonical/og:url i produkternas seoData, och Google kan ha indexerat
      // den från Wix-eran. Headless servar /produkt/[slug], så /products/ 404:ar.
      // 301 hit så de leder rätt i stället för att tappa länkstyrka.
      { source: "/products/:slug", destination: "/produkt/:slug", permanent: true },

      // Gamla Wix-kategori-URL:er → headless /kategori/[slug].
      // Slugs verifierade mot V3-katalogens faktiska huvudkategorier (2026-06-04).
      // Tidigare pekade /elektronik och /kok-och-matlagning på slugs som 404:ade
      // (elektronik / kok-matlagning finns inte — rätt är elektronik-tillbehor /
      // kok-husgerad), och Sport/Skönhet pekade på underkategorier trots att
      // huvudkategorierna numera finns (sport-fritid / skonhet-halsa).
      { source: "/elektronik", destination: "/kategori/smart-hem-sakerhet", permanent: true },
      { source: "/hem-och-inredning", destination: "/kategori/hem-inredning", permanent: true },
      { source: "/kok-och-matlagning", destination: "/kategori/kok-husgerad", permanent: true },
      { source: "/sport-och-fritid", destination: "/kategori/sport-fritid", permanent: true },
      { source: "/skonhet-och-halsa", destination: "/kategori/skonhet-halsa", permanent: true },
      { source: "/mode-och-accessoarer", destination: "/kategori/friluftsliv-resa", permanent: true },
      // /smycken har ingen regel längre. Kategorin Smycken finns inte, så regeln
      // gav en 308 rakt in i en 404 (mätt 2026-10-08). Vi säljer inga smycken,
      // och granskningen 2026-09-24 valde en ärlig 404 för den sortens adress.
      { source: "/husdjur", destination: "/kategori/husdjur", permanent: true },

      // Wix-sajtens "blank-7"-sida var omdömessidan.
      { source: "/blank-7", destination: "/omdomen", permanent: true },

      // --- GSC-städning 2026-08-17: de 37 kvarvarande 404:orna ---
      // Search Console rapporterade 183 adresser. 130 /product-page/… 308:ar redan
      // (föråldrad GSC-data) och 7 /produkt/… är lagade via CMS-kollektionen
      // FyndplatsRedirects. 8 är crawler-skräp (/$, /&, /_next/…) som SKA fortsätta
      // 404:a — en redirect där är brus som döljer verkliga fel i GSC. Resterande 37
      // kräver regler HÄR: FyndplatsRedirects slås bara upp av /produkt/[slug] och
      // når alltså varken /kategori/…, roten eller /blog/… (mätt: en testrad gav 308
      // på /produkt/hem-och-inredning men /kategori/hem-och-inredning fortsatte 404:a).
      //
      // OBS åäö: source matchas mot den URL-KODADE sökvägen — samma fallgrop som
      // /product-page-raderna ovan. ä = %C3%A4, å = %C3%A5, ö = %C3%B6. Elva av
      // raderna nedan har svenska tecken (två av dem är bloggposter).
      // Alla mål verifierade som levande (HTTP 200) mot produktion 2026-08-17.

      // Kategorier: gamla "-och-"-formen samt nedlagda kategorier vars sortiment
      // flyttat. musmatta/tangentbord slogs ihop till dator-gaming, ljud-horlurar
      // till elektronik-tillbehor. "ovrigt" har inget tematiskt mål → /alla-produkter.
      { source: "/kategori/hem-och-inredning", destination: "/kategori/hem-inredning", permanent: true },
      { source: "/kategori/mode-och-accessoarer", destination: "/kategori/friluftsliv-resa", permanent: true },
      { source: "/kategori/skonhet-och-halsa", destination: "/kategori/skonhet-halsa", permanent: true },
      { source: "/kategori/ljud-horlurar", destination: "/kategori/smart-hem-sakerhet", permanent: true },
      { source: "/kategori/musmatta", destination: "/kategori/skrivbord", permanent: true },
      { source: "/kategori/tangentbord", destination: "/kategori/skrivbord", permanent: true },
      // Rankade på "mus till dator" (590/mån, plats 56) och svarade 404 (Semrush 2026-09-24).
      { source: "/kategori/datormus", destination: "/kategori/skrivbord", permanent: true },
      { source: "/kategori/ovrigt", destination: "/alla-produkter", permanent: true },

      // Kategoriflytten 2026-09-30: de här kategorierna döljs i Wix, och deras
      // produkter har fått riktiga hem. Elektronik & Tillbehör bestod till mer än
      // hälften av kontorsstolar och skrivbord, och Mode av fem produkter.
      // Adresserna är indexerade, så de ska inte börja svara 404. Raderna ovan
      // som pekade hit är omskrivna till samma mål, så ingen kedja uppstår.
      { source: "/kategori/elektronik-tillbehor", destination: "/kategori/smart-hem-sakerhet", permanent: true },
      { source: "/kategori/dator-gaming", destination: "/kategori/gamingstolar", permanent: true },
      { source: "/kategori/laddare-kablar", destination: "/kategori/elbilsladdning-solenergi", permanent: true },
      { source: "/kategori/mobiltillbehor", destination: "/kategori/bil-slap", permanent: true },
      { source: "/kategori/horlurar-ljud", destination: "/kategori/smart-hem-sakerhet", permanent: true },
      { source: "/kategori/mode-accessoarer", destination: "/kategori/friluftsliv-resa", permanent: true },
      { source: "/kategori/keps", destination: "/kategori/friluftsliv-resa", permanent: true },
      { source: "/kategori/vaskor-necessarer", destination: "/kategori/friluftsliv-resa", permanent: true },
      { source: "/kategori/servering-glas", destination: "/kategori/vinstall-vinkylar", permanent: true },
      { source: "/kategori/burar-klader-tillbehor", destination: "/kategori/husdjur", permanent: true },

      // Skärmtak & entrétak hette skarmtak-entr-tak tills é slutade bli ett
      // bindestreck (lib/category-slug.ts, 2026-09-24). Den gamla adressen ligger
      // kvar i Googles index och svarade 404: 59 visningar och 2 klick på 28 dygn
      // (Search Console 2026-10-11 till 2026-11-07).
      { source: "/kategori/skarmtak-entr-tak", destination: "/kategori/skarmtak-entretak", permanent: true },

      // Search Console 2026-10-08: sex äldre kategoriadresser svarade 404. Fem
      // är samma kategori under ett nytt namn, och Mode följer mode-raderna ovan.
      // Kategorier för varor vi inte säljer (högtalare, mobilladdare, iPhoneskal,
      // armband, halsband, datorväska, mobil & surfplatta) får fortsätta svara
      // 404, som granskningen 2026-09-24 bestämde: en sida utan varan är ingen
      // bättre träff än en ärlig 404.
      { source: "/kategori/barn-och-familj", destination: "/kategori/barn-familj", permanent: true },
      { source: "/kategori/hemtextil-badrum", destination: "/kategori/badrum-hemtextil", permanent: true },
      { source: "/kategori/kok-matlagning", destination: "/kategori/kok-husgerad", permanent: true },
      { source: "/kategori/forvaring-stad", destination: "/kategori/forvaring-organisering", permanent: true },
      // Leksaker & Aktivering var barnens kategori, inte husdjurens: adressen
      // rankade på "aktiv lek" och "sportleksaker barn" (Semrush 2026-09-24).
      { source: "/kategori/leksaker-aktivering", destination: "/kategori/leksaker-spel", permanent: true },
      { source: "/kategori/mode", destination: "/kategori/friluftsliv-resa", permanent: true },

      // VEVOR-trädet 2026-10-31: Verktyg & Fordon heter Verktyg & Maskiner i Wix.
      // Butiken räknar adressen ur namnet (lib/category-slug.ts), så den gamla
      // adressen hade svarat 404 efter namnbytet. Bil & släp och Elbilsladdning &
      // solenergi flyttade till Bil & Garage men har kvar sina adresser.
      { source: "/kategori/verktyg-fordon", destination: "/kategori/verktyg-maskiner", permanent: true },

      // Runda S20 (2026-12-30). Verktyg & Hemmafix blandade sågbockar, dörrar,
      // bordsben och pumpar, och varorna ligger nu i sin rätta kategori. Bil &
      // Cykel sålde cykeltillbehör och heter det. Prissidorna följer med: en av
      // dem fick ett klick från Google i december.
      { source: "/kategori/verktyg-hemmafix", destination: "/kategori/verktyg-maskiner", permanent: true },
      { source: "/kategori/bil-cykel", destination: "/kategori/cyklar-cykeltillbehor", permanent: true },
      ...[200, 500, 1000].flatMap((pris) => [
        { source: `/under-${pris}-kr/verktyg-hemmafix`, destination: `/under-${pris}-kr/verktyg-maskiner`, permanent: true },
        { source: `/under-${pris}-kr/bil-cykel`, destination: `/under-${pris}-kr/cyklar-cykeltillbehor`, permanent: true },
      ]),

      // Gamla Wix-sajtens rot-adresser (ihopskrivna slugs, ofta med åäö).
      { source: "/barn-och-familj", destination: "/kategori/barn-familj", permanent: true },
      { source: "/hem-elektronik", destination: "/kategori/smart-hem-sakerhet", permanent: true },
      { source: "/heminredning", destination: "/kategori/hem-inredning", permanent: true },
      { source: "/horlurar", destination: "/kategori/smart-hem-sakerhet", permanent: true },
      { source: "/h%C3%B6rlurar", destination: "/kategori/smart-hem-sakerhet", permanent: true },
      // Konstväxter har egen kategori sedan runda S6 (2026-09-24), och den tar
      // konstgjorda blommor och växter. Adressen rankar på "blommor dekoration".
      { source: "/konstgjordablommor", destination: "/kategori/konstvaxter", permanent: true },
      { source: "/leksakerbarnbebisar", destination: "/kategori/leksaker-spel", permanent: true },
      // GSC listar även /mobiltillbehör?page=2. Query-strängar ingår inte i source-
      // matchningen och följer automatiskt med till destination, så raden nedan
      // fångar båda (page=2 är ofarlig på kategorisidan — verifierad 200).
      { source: "/mobiltillbeh%C3%B6r", destination: "/kategori/bil-slap", permanent: true },
      // Samma adress utan ö. Den rankade på "mobil tillbehör" (480/mån, plats 55)
      // och svarade 404 (Semrush 2026-09-24, Search Console 2026-10-08).
      { source: "/mobiltillbehor", destination: "/kategori/bil-slap", permanent: true },
      { source: "/modeochaccessoarer", destination: "/kategori/friluftsliv-resa", permanent: true },
      { source: "/sk%C3%B6nhetochh%C3%A4lsa", destination: "/kategori/skonhet-halsa", permanent: true },
      { source: "/shop", destination: "/butik", permanent: true },
      { source: "/kundtj%C3%A4nst", destination: "/kundtjanst", permanent: true },
      { source: "/vanligafr%C3%A5gor", destination: "/vanliga-fragor", permanent: true },
      { source: "/v%C3%A5rabutikpolicyer", destination: "/vara-butikspolicyer", permanent: true },
      // PUNKT 2: /basta-i-test/<type> heter numera /kopguider/<type>. Sidorna är
      // indexerade under den gamla adressen, så den får inte bara försvinna —
      // 301 flyttar över både besökare och rankning. Regeln måste ligga FÖRE
      // rot-regeln nedan? Nej: Next matchar hela sökvägen, och "/basta-i-test"
      // (exakt) och "/basta-i-test/:type" kan aldrig matcha samma URL. Ordningen
      // är därför likgiltig här — men de hör ihop och står bredvid varandra.
      //
      // Massagepistolerna är undantaget, och deras regler MÅSTE stå före den
      // generella: Next tar första regeln som matchar. Butiken säljer inga
      // massagepistoler, så köpguiden är tunn och /kopguider/massagepistoler
      // svarar 307 → /butik. /basta-i-test/massagepistoler rankade ändå på
      // "massageapparat bäst i test" (plats 18), "massagepistol bäst i test"
      // och "bästa massagepistolen", sammanlagt 2 990 sökningar/mån
      // (Semrush 2026-09-24). Kedjan slutade på /butik och tog rankningen med
      // sig. Bloggens guide svarar på samma fråga.
      { source: "/basta-i-test/massagepistoler", destination: "/blogg/massagepistol-kopguide-2026", permanent: true },
      { source: "/kopguider/massagepistoler", destination: "/blogg/massagepistol-kopguide-2026", permanent: true },
      // Samma sak för två guider till (Search Console 2026-12-02, tre månader):
      // /basta-i-test/nattlampor-och-projektorer hade 21 klick och 515
      // visningar ("stjärnprojektor vuxen bäst i test" på plats 5,8), och
      // /basta-i-test/koksredskap 1 klick och 108 visningar. Båda är tunna som
      // köpguider och gick 308 → 307 → /butik, som Google läser som en sida
      // som inte finns. Nu går de i ett steg till det som svarar på frågan:
      // bloggens stjärnprojektorguide och kategorin för köksredskap.
      // /basta-i-test/laddare-och-kablar (7 klick) står kvar på den generella
      // regeln: butiken har inga mobilladdare eller kablar att visa.
      { source: "/basta-i-test/nattlampor-och-projektorer", destination: "/blogg/stjarnprojektor-kopguide-2026", permanent: true },
      { source: "/kopguider/nattlampor-och-projektorer", destination: "/blogg/stjarnprojektor-kopguide-2026", permanent: true },
      { source: "/basta-i-test/koksredskap", destination: "/kategori/koksredskap-tillbehor", permanent: true },
      { source: "/kopguider/koksredskap", destination: "/kategori/koksredskap-tillbehor", permanent: true },
      { source: "/basta-i-test/:type", destination: "/kopguider/:type", permanent: true },

      // PUNKT 16: rean har fått en egen permanent adress, /rea.
      //
      // /kategori/rea har ALDRIG funnits som kategori — navigationen pekade dit
      // en gång och fick 307 till /butik. Raden nedan finns ändå: adressen kan
      // ligga kvar i någons bokmärke eller i en extern länk, och /rea är
      // numera ett svar i stället för en omväg. Kostar en rad, gissar ingenting.
      { source: "/kategori/rea", destination: "/rea", permanent: true },

      // /alla-produkter?rea=1 lämnas MED FLIT orörd.
      //
      // Frestelsen är att skicka den vidare till /rea, men frågesträngen sätts
      // av rea-kryssrutan i shopbrowser via router.replace() — en riktig
      // navigering. En redirect där hade ryckt undan sidan under en kund som
      // bara bockade i ett filter. Och den behövs inte: /alla-produkter
      // self-canonicalar utan frågesträng, så ?rea=1 konkurrerar aldrig med
      // /rea i indexet. Samma familj som den oändliga ?kategori=-loopen som en
      // gång bevisades på preview — se noten i app/alla-produkter/page.tsx.

      // /kopguider och /for-dig-som har bara dynamiska barn ([type] resp.
      // [interest]) och saknar indexsida → roten 404:ar. Exakt source träffar bara
      // roten, så /kopguider/<type> och /for-dig-som/<interest> är orörda.
      { source: "/basta-i-test", destination: "/blogg", permanent: true },
      { source: "/kopguider", destination: "/blogg", permanent: true },
      { source: "/for-dig-som", destination: "/butik", permanent: true },

      // Bloggen ligger på /blogg, inte /blog. De fyra inläggen finns kvar men med
      // andra sluggar — de måste ligga FÖRE en ev. framtida generell /post/-regel.
      { source: "/post/barbar-projektor-kopguide-2026", destination: "/blogg/barbar-projektor-kopguide-2026", permanent: true },
      { source: "/post/bladlos-nackflakt-kopguide-2026", destination: "/blogg/bladlos-nackflakt-kopguide-2026", permanent: true },
      { source: "/post/b%C3%A4rbar-projektor-till-hemmabio-s%C3%A5-v%C3%A4ljer-du-r%C3%A4tt-k%C3%B6pguide-2026", destination: "/blogg/barbar-projektor-kopguide-2026", permanent: true },
      { source: "/post/v%C3%A4lkommen-till-fyndplats-smarta-fynd-f%C3%B6r-hela-familjen", destination: "/blogg/valkommen-till-fyndplats", permanent: true },
      // Search Console 2026-10-08: fyra till. Tre har samma slug i /blogg, och
      // nackfläktens långa Wix-adress har fått en kortare.
      { source: "/post/massagepistol-kopguide-2026", destination: "/blogg/massagepistol-kopguide-2026", permanent: true },
      { source: "/post/stjarnprojektor-kopguide-2026", destination: "/blogg/stjarnprojektor-kopguide-2026", permanent: true },
      { source: "/post/valkommen-till-fyndplats", destination: "/blogg/valkommen-till-fyndplats", permanent: true },
      { source: "/post/bladl%C3%B6s-nackfl%C3%A4kt-2026-k%C3%B6pguide-test-och-3-saker-att-kolla", destination: "/blogg/bladlos-nackflakt-kopguide-2026", permanent: true },
      // Tre av Wix-taggarna har ett entydigt ämnesmatchande inlägg kvar. De pekas
      // dit i stället för till bloggindexet: Google behandlar ofta "många döda
      // URL:er → en generisk samlingssida" som soft-404 och släpper värdet ändå
      // (samma skäl som RETIRED_REDIRECT_OVERRIDES överst). Måste ligga FÖRE
      // /blog/:path* — Next matchar i ordning, första träff vinner.
      //
      // "projektor" matchar i dag TVÅ guider (bärbar projektor + stjärnprojektor).
      // Den pekas mot den bärbara: taggen är från Wix-tiden, då stjärnprojektor-
      // guiden inte fanns, och det är den bärbara som ligger i GSC-listan.
      //
      // Övriga taggar lämnas på /blogg med flit: "sommar-2026" matchar tre inlägg
      // (cykel, uteplats, uteliv) och "återhämtning" har ingen tagg-lista att luta
      // sig mot — där vore ett enskilt inlägg en gissning, inte en matchning.
      { source: "/blog/tags/projektor", destination: "/blogg/barbar-projektor-kopguide-2026", permanent: true },
      { source: "/blog/tags/hemmabio", destination: "/blogg/barbar-projektor-kopguide-2026", permanent: true },
      { source: "/blog/tags/nackfl%C3%A4kt", destination: "/blogg/bladlos-nackflakt-kopguide-2026", permanent: true },

      // Resten av /blog/… (index, /categories/…, övriga /tags/…) saknar
      // motsvarighet i headless — bloggen har inga taxonomisidor — så de samlas
      // på /blogg.
      // Båda raderna behövs: :path* garanterar inte bara-/blog utan efterföljande segment.
      { source: "/blog", destination: "/blogg", permanent: true },
      { source: "/blog/:path*", destination: "/blogg", permanent: true },

      // Två syskonlänkar i produkttexterna pekar på adresser som aldrig funnits.
      // Ordet klappbart byttes mot fällbart i texterna 2026-09-07 och slugen
      // behölls, men i de här två länkarna byttes ordet även i adressen.
      // Hittade när hela sajtens interna länkar kontrollerades 2026-10-08.
      { source: "/produkt/f%C3%A4llbart-skrivbord-70-cm-skarmhylla", destination: "/produkt/klappbart-skrivbord-70-cm-skarmhylla", permanent: true },
      { source: "/produkt/f%C3%A4llbart-skrivbord-80-cm-hjul", destination: "/produkt/klappbart-skrivbord-80-cm-hjul", permanent: true },

      // Döda adresser som fortfarande visas i Google (SEO-rapporten 2026-12-27).
      // Varje mål är samma sorts vara eller den sida adressen skulle ha gått
      // till. Hönät, tandborstar, smycken, laddare och högtalare säljer vi inte,
      // så de adresserna svarar 404 med flit.
      { source: "/produkt/stor-fagelbur", destination: "/produkt/fagelbur-med-lekplats-hjul", permanent: true },
      { source: "/produkt/fagelbur-med-tillbehor", destination: "/produkt/fagelbur-svart-stal-bricka-matlador-76-cm", permanent: true },
      { source: "/produkt/bollkastare-for-hund", destination: "/produkt/bollkastare-hund-tre-kastlangder-sex-bollar", permanent: true },
      { source: "/produkt/kolgrill-hopfallbar-justerbar-hojd-sidobord", destination: "/produkt/hopfallbar-kolgrill-sidobord", permanent: true },
      { source: "/produkt/krakfotsnyckel-sats-14-delar-27-50-mm", destination: "/produkt/krakfotsnycklar-27-50-mm", permanent: true },
      { source: "/produkt/snoskyffel-stalskaft-d-handtag-46-cm-bla", destination: "/produkt/snoskyffel-stalkant-d-handtag", permanent: true },
      { source: "/produkt/upblasbar-vinkande-tomte-184-cm", destination: "/produkt/uppblasbar-vinkande-tomte-184-cm", permanent: true },
      { source: "/produkt/elektrisk-multikokare-mini-riskokare-non-stick", destination: "/kategori/koksmaskiner-apparater", permanent: true },
      { source: "/produkt/baseus-vd1-bilkamera-3k-fram-och-bak", destination: "/kategori/biltillbehor", permanent: true },
      { source: "/kategori/elektronik", destination: "/kategori/smart-hem-sakerhet", permanent: true },
      { source: "/post/astronaut-stj%C3%A4rnprojektor-2026-s%C3%A5-f%C3%B6rvandlar-du-barnrummet-till-en-galax", destination: "/blogg/stjarnprojektor-kopguide-2026", permanent: true },
      { source: "/blogg/hobby-for-vuxen", destination: "/blogg/hobby-for-vuxna", permanent: true },
      { source: "/sekrestesspolicy", destination: "/sekretesspolicy", permanent: true },

      // Utfasade Kina-produkter → /alla-produkter (se RETIRED_CHINA_SLUGS överst).
      // Specifika /produkt/<slug>-paths; matchar före ev. framtida wildcard.
      ...chinaRedirects,
    ];
  },
};

export default LAND.kod === "DK" ? danskBygge(nextConfig) : nextConfig;
