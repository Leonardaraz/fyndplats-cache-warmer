import Image from "next/image";
import { jsonLdString } from "../lib/seo";
import { getHelaKatalogen, getProduct, getCollections, forListings, dedupeProducts, sortByNewest, mixByCategory } from "../lib/products";
import { forvaltPris } from "../lib/pdp-forval";
import { ProductCard } from "../components/productcard";
import { getReviewAggregates } from "../lib/review-aggregates";
import { Stars } from "../components/stars";
import { applyRatings, reviewCountLabel, tusental } from "../lib/rating";
import { pickHero, ensureRated } from "../lib/hero-picks";
import { buildGroupCards } from "../lib/category-groups";
import { getBlurDataURLs, SHIMMER_BLUR } from "../lib/lqip";
import { Newsletter } from "../components/newsletter";
import { getHiddenFromFeatured, PROBLEM_MAX_SCORE } from "../lib/image-scores";
import { formatPrice } from "../lib/price-range";
import { TidigarePris } from "../components/tidigare-pris";
import { getLiveAuctions } from "../lib/auction-view";
import { AuctionBannerText } from "../components/auction-banner-text";
import { FyndFilm } from "../components/fyndfilm";
import { aktivFilm } from "../lib/fyndfilm";
import { HeroLutning } from "../components/hero-lutning";
import { HeroEntre } from "../components/hero-entre";
import { tightFillUrl } from "../lib/wix-image";
import { getSocialProof } from "../lib/social-proof-live";
import { PrefetchLink } from "../components/prefetch-link";
import { categoryHero } from "../lib/category-groups";
import { unsplashIForm } from "../lib/bildformat";
import { getPosts } from "../lib/blog";
import { guideKort, GUIDER_FORST } from "../lib/guide-kort";
import { GuideKarusell } from "../components/guide-karusell";
import { CURATED_RESULT } from "../lib/curated-reviews";
import { initialer } from "../lib/initialer";
import { sprakLankar } from "../lib/dk/hreflang";
import { saleProducts } from "../lib/rea";
import { iRean, kortAntal, procentNed, REA_FORST, reaPagar, REJAL_SANKNING, valjReavaror } from "../lib/mellandagsrea";
import { aktivtTema, TEMA_PROV } from "../lib/sasongstema";
import { ReaSkylt, ReaSno } from "../components/rea-skylt";
// Förslaget till ny startsida (2026-11-12). Allt står under .hem2.
import "./startsida.css";

// ISR: startsidan renderas statiskt men regenereras i bakgrunden var timme, så
// nyimporterade produkter och kategori-ändringar dyker upp utan en ny deploy.
// (Pris/lager är inte tidskritiskt här — det visas på produktsidorna, som har
// egen 5-min-ISR + webhook-revalidering vid order_created.)
export const revalidate = 3600;

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "OnlineStore",
  name: "Fyndplats",
  url: "https://www.fyndplats.se/",
  description: "Fyndplats är en svensk e-handelsbutik som levererar i hela Sverige. Noga utvalda fynd, fri frakt över 499 kr, 30 dagars öppet köp.",
  email: "info@fyndplats.com",
  telephone: "+46736630990",
  areaServed: "SE",
  // Inga currenciesAccepted eller paymentAccepted här: i schema.org hör de till
  // LocalBusiness, inte OnlineStore, och Semrush flaggade startsidan för dem
  // som ogiltig strukturerad data (2026-10-10). Layoutens Organization-data
  // (app/layout.tsx) bär båda, med LocalBusiness som en av sina typer.
  sameAs: [
    // Google Business Profile — bidirektionell länk för entity-koppling
    "https://maps.google.com/?cid=13527624431203349873",
    "https://www.instagram.com/fyndplats/",
    "https://www.facebook.com/profile.php?id=100089607278056",
  ],
  // OBS: ingen aggregateRating här. Ett hårdkodat butiks-betyg på Organization/
  // OnlineStore-entiteten är "self-serving rating" som Googles riktlinjer
  // förbjuder i strukturerad data (måste komma från recensioner PÅ sajten) och
  // kan ge manuell åtgärd. Äkta betyg visas bara på produktsidorna (PDP), där
  // aggregateRating sätts enbart när det finns riktig recensionsdata. Google-
  // betyget 4,9 visas fortfarande som synlig text i sidfoten (helt OK).
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Fyndplats",
  alternateName: "Fyndplats.se",
  url: "https://www.fyndplats.se/",
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: "https://www.fyndplats.se/sok?q={search_term_string}",
    },
    "query-input": "required name=search_term_string",
  },
};

// Golvet för hur många produkter på varje startsides-yta som ska ha omdömen
// (hjälten: 4 brickor, Veckans fynd: 8 kort). Ett GOLV, inte ett tak — resten
// väljs på nyast-först som förut, så nytt sortiment behåller sin exponering.
// Leonards regel 2026-08-19, efter att alla fyra hjälte-brickorna blivit
// "5,0 (1)": det ska vara blandat.
const MIN_MED_OMDOMEN = 2;

/** Reklamfilmen (lib/fyndfilm.ts), om den gäller vid renderingen, och tiden den prövades mot. */
function filmenNu() {
  const nu = Date.now();
  return { nu, film: aktivFilm(nu) };
}

/** Om mellandagsrean gäller vid renderingen (lib/mellandagsrea.ts). */
const reaNu = (antal: number) => reaPagar(aktivtTema(Date.now()), antal, TEMA_PROV);

export default async function Home() {
  // sida: "startsidan" ger raderna en timmes cache. Utan den gäller auktionssidans
  // 15 sekunder, och då byggs HELA startsidan om var femtonde sekund (se
  // hämtaAuktionsrader i lib/auction-motor.ts).
  const [allProductsRaw, cols, liveAuctions, sprak] = await Promise.all([getHelaKatalogen(), getCollections(), getLiveAuctions({ sida: "startsidan" }), sprakLankar("/")]);
  // Reklamfilmen i auktionsbandet. Sidan lever en timme i cachen, så filmen
  // släcker sig själv i webbläsaren när den slutar gälla (components/fyndfilm.tsx).
  const { nu: filmNu, film } = filmenNu();
  // Bannerns "pågår"-läge avgörs i AuctionBannerText (klientkomponent): den här
  // sidan har ISR-fönster på en timme och auktionsrotationen kl 19 invaliderar
  // den inte, så en serverberäknad flagga frös in och kunde påstå "sjunker just
  // nu" efter stängning (granskning 2026-08-14). Servern skickar bara raderna.
  // Dölj ev. slutsålda från alla kund-ytor på startsidan (hero + Veckans fynd)
  // när HIDE_OOS_FROM_LISTINGS är på. Default av → oförändrat.
  const allProducts = forListings(allProductsRaw);

  // ── Startsidan visar NYTT: hero + Veckans fynd drivs av de 100 senast ──────
  // skapade produkterna (Leonards önskemål 2026-06-23) i stället för en fast
  // handplockad slug-lista. Vi sorterar på createdAt (Wix numericId, auto-ökande)
  // och jobbar i den senaste 100-poolen. Kvaliteten skyddas fortfarande av:
  //   • MOSAIC_DENYLIST  — kända bilder med text-overlay/logga/förpackning,
  //   • merchant-gömda    — hidden=true i /admin/image-issues,
  //   • en MJUK bild-poäng-grind — vi släpper igenom oscorad (default 60) men
  //     stoppar känt dåliga (< PROBLEM_MAX_SCORE = 50), så en känd ful bild
  //     aldrig hamnar överst men nya (ännu oscorade) produkter syns direkt.
  const hiddenFromFeatured = await getHiddenFromFeatured();

  // MOSAIC_DENYLIST: produktbilder med text-overlays, brand-loggor eller plast­förpackningar
  // som inte ska visas på startsidan (homeCats använder buildGroupCards som har sin egen denylist).
  const MOSAIC_DENYLIST = new Set<string>([
    "sladdlos-handdammsugare-bil", "rgb-led-slinga", "digital-stektermometer",
    "tradlos-ergonomisk-mus-4000-dpi-99", "automatisk-tvaldispenser-touchless-sensor-skum",
    "doktorsset-i-silikon-pedagogisk-leksak", "tragavobox-for-bebis-handgjort-presentset",
    "massagepistol-led-skarm", "elektrisk-sonisk-tandborste",
    "tandgnisselskena-for-nattbruk-och-tandskydd",
    "tandblekningsremsor-effektiv-hemmablekning-med-mintsmak",
    "whiskey-stenar-i-rostfritt-stal-4", "oljesprayer-glas-2-i-1",
    "arcade-basketbollspel-for-hemmet-justerbart-stabil",
    "barnens-bilformade-lektalt-inomhus-playhouse-hopfallbart",
    // Hudvård/Hem — mått-overlays och text-overlays
    "svart-multifunktionell-makeupborste",  // "19.0cm/7.4in" mått
    "uppvarmd-ogonmask",                     // "28cm/11.02inch" mått
    "roterande-sminkforvaring-360",          // "360° rotating" text
    // Startsidans första bricka (Leonard 2026-10-01): mörk maskin med röda
    // siffror på panelen, sticker ut bland de ljusa möbel- och trädgårdsbilderna.
    "digital-ultraljudstvatt-2-15l",
    // Tog ultraljudstvättens plats på preview: ett larmpaket med display-text
    // och ett tjugotal småsaker — plottrigt bredvid möblerna.
    "tradlost-hemlarm-pgst-smart-larmsystem-wifi-4g",
  ]);

  // Kvalitetsgrind för start-ytorna: har bild, inte denylistad, inte gömd, och
  // inte KÄNT dålig (oscorad = default 60 → släpps igenom).
  const isCleanImage = (p: (typeof allProducts)[number]) =>
    Boolean(p.img) &&
    !MOSAIC_DENYLIST.has(p.slug) &&
    !hiddenFromFeatured.has(p.id) &&
    p.imageScore >= PROBLEM_MAX_SCORE;

  const latest100 = sortByNewest(allProducts).slice(0, 100);
  const freshClean = latest100.filter(isCleanImage);

  // Betygen hämtas EN gång (cachad aggregering för hela katalogen) och används
  // både för hjälte-urvalet nedan och för Veckans fynd längre ner.
  const ratingMap = await getReviewAggregates();

  // Google-betyget till trust-raderna. Live när API:t svarar, annars de
  // handavlästa siffrorna i lib/social-proof.ts.
  const proof = await getSocialProof();

  // Hero-mosaik (4 stora bilder): nyaste produkterna spridda över avdelningar för
  // en "breadth"-shot av nytillskotten. mixByCategory round-robinerar per
  // huvudkategori och behåller nyast-först inom varje bucket → de 4 första blir
  // nyaste produkten i var och en av de första avdelningarna.
  //
  // MINST 2 av de 4 brickorna ska ha omdömen (2026-08-19): hjälten ligger
  // ovanför vikningen och är butikens förtroende-shot, men brickorna stod utan
  // stjärnor eftersom urvalet var rent nyast-först och nya produkter är precis
  // de som ännu inte hunnit få omdömen (uppmätt: 0 av 12 produkter på
  // startsidan hade betyg, mot 55 % i katalogen som helhet).
  //
  // Golvet är 2, inte 4. Ett första försök prioriterade betygsatta så hårt det
  // gick och alla fyra brickorna blev "5,0 (1)" — fyra identiska ensamma
  // omdömen ser inte ut som förtroende utan som en tunn butik.
  //
  // De två reserverade platserna går till de BÄST recenserade i HELA katalogen,
  // inte till de först påträffade bland de 100 senaste. Preview-deployen visade
  // varför: när bara den färska poolen fick leverera blev hjälten "4,5 (2)" och
  // "5,0 (1)" medan Veckans fynd — som söker bredare — fick "(20)" och "(29)".
  // Bakvänt, för hjälten är ytan ovanför vikningen. Hjälten är alltså numera
  // "2 bäst recenserade + 2 nyaste", inte enbart nyast.
  //
  // Att skillnaden är stor är också mätt: över 28 kategorisidor har 84 av 328
  // betygsatta kort exakt ETT omdöme, och bara 33 har fler än sju. Svansen går
  // upp till 29, men den måste sökas upp aktivt — den ligger inte bland de
  // nyaste produkterna.
  //
  // Ett hårt filter vore fortfarande fel. Täckningen är ojämn per avdelning
  // — 100 % i hudvård och dator/gaming, 12 % i trädgård & utemöbler — så det
  // hade tömt hjälten på möbler och trädgård, alltså varorna med högst
  // ordervärde. De platser som inte är reserverade fylls därför som förut, i
  // mixByCategory-ordning, så bredden över avdelningar och nyast-först behålls.
  //
  // Själva urvalsregeln ligger i lib/hero-picks.ts med test — den gick inte att
  // verifiera här inne, eftersom betygskartan blir tom utan Wix-nyckel och alla
  // grenar då ser likadana ut.
  //
  // Sista argumentet är den defensiva fyllningen: räcker inte de 100 senaste
  // till 4 brickor (mycket litet/nytt sortiment) tas nyaste rena produkten ur
  // hela katalogen.
  //
  // Avdelningsnyckeln är samma regel som mixByCategory grupperar på (första
  // träffen i cols-ordning). Utan den bevaras bara ordningen, inte bredden:
  // har bara ett par avdelningar betygsatta produkter kan alla fyra brickorna
  // hamna i samma två — kollapsen som var argumentet MOT det hårda filtret.
  const avdelning = (p: { collectionIds?: string[] }) =>
    cols.find((c) => (p.collectionIds || []).includes(c.id))?.id ?? "";
  // Hela katalogen, nyast-först och med betyg påsatta. Används både som
  // hjältens reserv och som kandidatlista när Veckans fynd behöver fylla upp
  // sitt betygsgolv.
  const heleKatalogen = applyRatings(sortByNewest(allProducts).filter(isCleanImage), ratingMap);
  // Mellandagsrean: toppen visar varor som verkligen är nedsatta, och en rad till står under den.
  // Resten av året är reaVaror tom och allt är som vanligt.
  const nedsatta = saleProducts(allProducts);
  const antalRea = iRean(nedsatta).length;
  const rean = reaNu(antalRea);
  const reaVaror = rean ? valjReavaror(heleKatalogen, 12, avdelning, REA_FORST) : [];
  const reaIHjalten = reaVaror.length >= 12;
  const heroProducts = reaIHjalten
    ? reaVaror.slice(0, 4)
    : pickHero(
        mixByCategory(applyRatings(freshClean, ratingMap), cols),
        heleKatalogen,
        4,
        avdelning,
        MIN_MED_OMDOMEN,
      );
  const reaRad = reaIHjalten ? reaVaror.slice(4, 12) : [];

  // Äkta blur-up (8×8 webp från Wix-CDN, base64-cachad) för hjälte-mosaikens 4
  // bilder. Above-the-fold → litet antal, så server-fetchen är billig och tar
  // bort den tomma vita rutan på first paint som granskningen flaggade.
  const heroBlur = await getBlurDataURLs(heroProducts.map((p) => p.img));

  // Brickorna bär redan sina betyg från urvalet ovan. De är MEDVETET nästan
  // tomma — bild och pris, inget namn — så betyget renderas bara när det finns,
  // aldrig som en tom reserverad rad à la ProductCard.
  //
  // Priset under brickan är priset för varianten på bilden. Brickan visar
  // huvudbilden, och produktsidan öppnar på samma variant (lib/pdp-forval),
  // men listdatans pris är produktens lägsta: fåtöljen stod petrolblå för
  // 2 199 kr fast den petrolblå kostar 2 499 kr (Leonard 2026-10-03). Bara
  // produkter med olika pris per variant slås upp, och uppslaget delar cache
  // med produktsidan. Svarar det inte i tid står "Från X" som på korten.
  const hero = await Promise.all(
    heroProducts.map(async (p) => {
      if (!p.hasRange) return p;
      const full = await Promise.race([
        getProduct(p.slug).catch(() => undefined),
        new Promise<undefined>((r) => setTimeout(() => r(undefined), 4000)),
      ]);
      const pris = full ? forvaltPris(full) : null;
      if (!pris) return { ...p, visaFran: true };
      return {
        ...p,
        priceNum: pris.priceNum,
        onSale: pris.originalPriceNum != null,
        originalPriceNum: pris.originalPriceNum,
        originalPrice: "",
      };
    }),
  );
  // Veckans fynd får aldrig upprepa en produkt som redan ligger i hjälten.
  const usedHero = new Set([...heroProducts, ...reaRad].map((p) => p.slug));

  // Veckans fynd (8): nyaste produkterna ur de 100 senaste, MED en del REA
  // (onSale) inblandat — Leonards önskemål. Vi leder med upp till 3 nyaste
  // REA-fynd och fyller resten med nyaste rena produkter spridda över avdelningar
  // (mixByCategory). Finns ingen REA bland de 100 senaste blir raden bara nyast.
  const featPool = latest100.filter((p) => isCleanImage(p) && !usedHero.has(p.slug));
  const reaPicks = featPool.filter((p) => p.onSale).slice(0, 3);
  const reaSet = new Set(reaPicks.map((p) => p.slug));
  const restMixed = mixByCategory(featPool.filter((p) => !reaSet.has(p.slug)), cols);
  const veckansPicks = [...reaPicks, ...restMixed];
  // Säkerhetsfyllning om de 100 senaste rena inte ger 8: ta nyaste rena produkter
  // ur hela katalogen så raden aldrig blir gles.
  if (veckansPicks.length < 8) {
    const used = new Set(veckansPicks.map((p) => p.slug));
    for (const p of sortByNewest(allProducts).filter(isCleanImage)) {
      if (veckansPicks.length >= 8) break;
      if (usedHero.has(p.slug) || used.has(p.slug)) continue;
      veckansPicks.push(p); used.add(p.slug);
    }
  }
  // Samma golv som hjälten: minst 2 av de 8 ska ha omdömen. Raden är redan
  // ordnad (REA leder, sedan nyast spritt över avdelningar), så ensureRated
  // sorterar aldrig om — den byter ut de SISTA obetygsatta posterna mot de bäst
  // recenserade kandidaterna. Kandidaterna tas i första hand ur de 100 senaste
  // och först därefter ur hela katalogen, och aldrig ur hjälten.
  const products = ensureRated(
    applyRatings(dedupeProducts(veckansPicks).slice(0, 8), ratingMap),
    [...applyRatings(featPool, ratingMap), ...heleKatalogen].filter(
      (p) => !usedHero.has(p.slug),
    ),
    MIN_MED_OMDOMEN,
  );

  // Topp-4 huvudgrupper för hemsidan (sorterade efter produktantal). Använder samma
  // groupbuild som /butik så curated hero-bilder matchar — användaren ser samma
  // bild för "Hem & Inredning" på startsidan som på butik-landningen.
  const allGroups = buildGroupCards(allProducts, cols);
  // Förslaget: alla avdelningar i storleksordning, med EN bild var (samma bild
  // som /butik visar). Datorn visar de åtta största, mobilens rad visar alla.
  const homeCats = [...allGroups].sort((a, b) => b.count - a.count);

  // Köpguiderna, nyast först. Raden går att bläddra i genom ALLA inlägg
  // (2026-11-19: förut de tre senaste), men sidan bär bara de fyra första:
  // resten hämtas när någon rör raden (lib/guide-kort.ts, /api/guider).
  // Bloggen läses redan av sidhuvudet och sidfoten (samma modul-cache), så
  // startsidan gör ingen ny hämtning.
  const allaGuider = guideKort(await getPosts().catch(() => []));
  const guider = allaGuider.slice(0, GUIDER_FORST);

  // Tre riktiga Google-omdömen ur samma lista som /omdomen visar. Bara
  // femstjärniga med en text som ryms på ett kort utan att kapas.
  const roster = CURATED_RESULT.reviews
    .filter((r) => r.rating === 5 && r.text.length >= 80 && r.text.length <= 220)
    .slice(0, 3);

  // Hjältens tredje faktum: hur många varor som går att köpa just nu, avrundat
  // nedåt till närmaste hundratal ("6 500+"), så att talet aldrig lovar för mycket.
  const iLager = allProducts.filter((p) => p.inStock).length;
  const antalIHjalten = `${tusental(Math.floor(iLager / 100) * 100)}+`;

  // En bricka i hjälten. Den första är den utvalda och bär namn och etikett;
  // de andra bär bara pris och betyg, som förut. Bilden ligger i en egen ruta
  // ovanför texten: priset stod förut PÅ bilden och behövde mörk botten för att
  // synas mot vita varor.
  const heroBricka = (p: (typeof hero)[number], i: number) => (
    <PrefetchLink className={i === 0 ? "herotile herotile-stor" : "herotile"} key={p.slug} href={`/produkt/${p.slug}`}>
      <span className="hbild">
        <Image
          src={tightFillUrl(p.img, 800, 800)}
          alt={p.name}
          fill
          // `priority` utfasad i Next 16 → `preload`. Bara första brickan:
          // den är startsidans största bild på dator.
          {...(i === 0 ? { preload: true as const, fetchPriority: "high" as const } : {})}
          placeholder="blur"
          blurDataURL={heroBlur[i]}
          sizes={i === 0 ? "(max-width:880px) 112px, 280px" : "(max-width:880px) 112px, 180px"}
        />
        {p.onSale && p.inStock && <span className="sale-badge">Rea</span>}
      </span>
      {reaIHjalten && procentNed(p.priceNum, p.originalPriceNum) !== null && (
        <span className="mr-bara mr-procent">−{procentNed(p.priceNum, p.originalPriceNum)}<small>%</small></span>
      )}
      <span className="hinfo">
        {i === 0 && <span className="hinfo-etikett" aria-hidden="true">{reaIHjalten ? "Nedsatt just nu" : p.rating ? "Kundfavorit" : "Nytt i butiken"}</span>}
        {/* Namnet står redan i bildens alt-text, som bär länkens namn. */}
        {i === 0 && <span className="hnamn" aria-hidden="true">{p.name}</span>}
        <span className="hrad">
          {p.price && (
            <span className="htag">
              {"visaFran" in p && p.visaFran && p.priceFromNum
                ? `Från ${formatPrice(p.priceFromNum)}`
                : p.priceNum ? formatPrice(p.priceNum) : p.price}
              {p.onSale && (p.originalPriceNum || p.originalPrice) && (
                <TidigarePris
                  kort
                  belopp={p.originalPriceNum ? formatPrice(p.originalPriceNum) : p.originalPrice || ""}
                  className="htag-old"
                />
              )}
            </span>
          )}
          {p.rating && (
            <span className="hrating" role="img" aria-label={`Betyg ${p.rating.value} av 5, ${reviewCountLabel(p.rating.count)}`}>
              <span aria-hidden="true">{p.rating.value}</span>
              <span className="hrating-count" aria-hidden="true">({p.rating.count})</span>
            </span>
          )}
        </span>
      </span>
    </PrefetchLink>
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(websiteJsonLd) }} />

      {/* Danska startsidan för Google. Finns först när den butiken är öppen. */}
      {sprak && Object.entries(sprak).map(([l, adress]) => <link key={l} rel="alternate" hrefLang={l} href={adress} />)}
      <div className={reaIHjalten ? "har-rea" : undefined}>
      <div className="hem2">
      <section className="hero">
        {reaIHjalten && <ReaSno />}
        {/* Entrén startar när sidan är lugn (components/hero-entre.tsx), och
            varuväggen följer muspekaren några grader på dator (components/hero-lutning.tsx). */}
        <HeroEntre />
        <HeroLutning />
        <div className="container">
          <div className="herogrid">
            <div className="heroinner">
              <span className="badge">✦ Trygg svensk e-handel · Nya fynd varje vecka</span>
              {reaIHjalten && <ReaSkylt />}
              {/* Samma ord i samma ordning som förut ("Fyndplats — Noga utvalda
                  fynd, tryggt köp"), så rubriken läses likadant av Google och
                  skärmläsare. Butiksnamnet står som en liten etikett, eftersom
                  loggan står strax ovanför, och påståendet får två stora rader. */}
              <h1><span className="h1-marke">Fyndplats<span className="sr-only"> –</span></span> <span className="h1-rad">Noga utvalda</span> fynd, <em>tryggt köp</em></h1>
              {/* Kort ingress. Den långa versionen upprepade frakt och kundtjänst,
                  som står i USP-remsan strax under — hjälten sa alltså samma sak
                  två gånger innan besökaren sett en enda produkt. */}
              <p className="mr-annars">Handplockade fynd inom möbler, hem, kök och trädgård – noga utvalda för svenska hem.</p>
              {reaIHjalten && (
                <p className="mr-bara mr-text"><b>{kortAntal(antalRea)}</b> är sänkta med minst {REJAL_SANKNING}&nbsp;% just nu{nedsatta.length > antalRea && <>, och {kortAntal(nedsatta.length - antalRea)} till har lägre pris</>}.</p>
              )}
              {/* EN primärknapp. Två lika tunga knappar bredvid varandra tvingar
                  fram ett val innan man vet något; kategorierna får i stället en
                  tyst textlänk för den som hellre bläddrar. */}
              {reaIHjalten && (
                <div className="btns mr-bara mr-btns">
                  <PrefetchLink className="btn btn-primary" href="/rea">Se hela rean</PrefetchLink>
                  <PrefetchLink className="btn-quiet" href="/alla-produkter">Handla allt</PrefetchLink>
                </div>
              )}
              <div className="btns mr-annars">
                {/* Pilen bor på den tysta länken, inte här. Två pilar bredvid
                    varandra läste som två likvärdiga vägar — den fyllda knappen
                    behöver ingen, den syns ändå. */}
                <a className="btn btn-primary" href="/alla-produkter">Handla nu</a>
                <a className="btn-quiet" href="/butik">Se alla kategorier</a>
              </div>
              {/* TVÅ löften, inte fem. De tre som ströks — kundtjänst, öppet köp
                  och spårbar leverans — står redan både i USP-remsan och som
                  trygghetskort längre ned; i hjälten sköt de bara ned produkterna.
                  Kvar är de enda två som skiljer butiken från vilken annan som
                  helst, och de får varsitt eget märke i stället för fyra
                  likadana bockar. */}
              <div className="herotrust">
                <a className="ht-goog" href="/omdomen">
                  {/* Siffran och skalan står ihop — "4,9 av 5" är ETT
                      påstående. Stjärnorna är beviset, källan sist. */}
                  <span className="ht-tal">
                    <span className="ht-score">{proof.rating}</span>
                    <Stars rating={Number(proof.rating.replace(",", ".")) || 5} className="ht-stars" aria-hidden />
                  </span>
                  <span className="ht-etikett ht-sub"><span className="ht-lang">av 5 </span>på Google</span>
                </a>
                <a className="ht-eu" href="/blogg/nya-tullreglerna-2026-eu-lager">
                  <span className="ht-tal">0 kr</span>
                  <span className="ht-etikett ht-sub">i tull<span className="ht-lang"> – allt från EU-lager</span></span>
                </a>
                <a className="ht-antal" href="/alla-produkter">
                  <span className="ht-tal">{antalIHjalten}</span>
                  <span className="ht-etikett ht-sub"><span className="ht-lang">utvalda </span>produkter</span>
                </a>
              </div>
            </div>
            {/* PrefetchLink, inte <a>: ett vanligt <a> laddade om hela sidan, och
                produktsidan öppnades då inte vid bilderna som från korten
                (Leonard 2026-10-07, components/use-landa-vid-bilder.ts). */}
            <div className="heromosaic">
              <div className="mcol">{hero.slice(0, 2).map((p, i) => heroBricka(p, i))}</div>
              <div className="mcol mcol-offset">{hero.slice(2, 4).map((p, i) => heroBricka(p, i + 2))}</div>
            </div>
          </div>
        </div>
      </section>

      <div className="usp">
        <div className="container usprow">
          {/* Varje löfte länkar till sidan som styrker det. */}
          <a className="uspitem" href="/sparning"><svg viewBox="0 0 24 24" fill="none"><path d="M3 7h11v8H3zM14 10h4l3 3v2h-7z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><circle cx="7" cy="17" r="1.7" stroke="currentColor" strokeWidth="1.7" /><circle cx="17.5" cy="17" r="1.7" stroke="currentColor" strokeWidth="1.7" /></svg>Fri frakt över 499 kr</a>
          <a className="uspitem" href="/kopvillkor"><svg viewBox="0 0 24 24" fill="none"><path d="M12 2l8 4v6c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-4Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>Trygg Klarna-betalning</a>
          <a className="uspitem" href="/returer"><svg viewBox="0 0 24 24" fill="none"><path d="M9 14L4 9l5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /><path d="M4 9h11a5 5 0 0 1 5 5v1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>30 dagars öppet köp</a>
          {/* Stjärnan som SVG, inte som ⭐-emoji: de tre andra märkena är
              enfärgade streckikoner i accentfärgen, och en gul färgemoji bredvid
              dem läser som ett främmande element i raden. */}
          {/* Förslaget: Google-betyget står redan i hjälten strax ovanför och i
              omdömena längre ned. Platsen går till kundtjänsten, som förut bara
              stod i korten längst ner. */}
          <a className="uspitem" href="/kontaktaoss"><svg viewBox="0 0 24 24" fill="none"><path d="M21 11.5a8.5 8.5 0 0 1-12.2 7.7L3 21l1.8-5.8A8.5 8.5 0 1 1 21 11.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></svg>Svensk kundtjänst</a>
        </div>
      </div>

      {reaRad.length > 0 && (
        <section className="sec mr-bara mr-rad" aria-label="Mellandagsrea">
          <div className="container">
            <div className="h2rad">
              <div>
                <div className="eyebrow">Mellandagsrea</div>
                <h2>Nedsatt just nu</h2>
              </div>
              <PrefetchLink className="h2lank" href="/rea">Alla {kortAntal(antalRea)} <span aria-hidden="true">→</span></PrefetchLink>
            </div>
            <div className="prodgrid listgrid">
              {reaRad.map((p) => (
                <ProductCard p={p} key={p.slug} tvaKolumner />
              ))}
            </div>
          </div>
        </section>
      )}

      {homeCats.length > 0 && (
        <section className="homecat-sec" id="kategorier">
          <div className="container">
            <div className="h2rad">
              <div>
                <div className="eyebrow">Utforska kategorier</div>
                <h2>Hitta dina nästa fynd</h2>
              </div>
              <PrefetchLink className="h2lank" href="/butik">Alla kategorier <span aria-hidden="true">→</span></PrefetchLink>
            </div>
            <div className="katrad">
              {homeCats.map((c) => {
                // Samma bild som /butik visar för avdelningen. Saknas stämningsbild
                // visas en vara, på vitt i en tunn ram (.kat-produkt i app/startsida.css).
                const stamning = unsplashIForm(categoryHero(c.main.name), "4:3");
                const bild = stamning || c.heroImg || c.thumbs[0];
                return (
                  <PrefetchLink className="kat" key={c.main.id} href={`/kategori/${c.main.slug}`}>
                    <span className={stamning ? "kat-bild" : "kat-bild kat-produkt"} aria-hidden="true">
                      {bild && (
                        <Image
                          src={tightFillUrl(bild, 560, 420)}
                          alt=""
                          fill
                          placeholder="blur"
                          blurDataURL={SHIMMER_BLUR}
                          // 128 px, inte rutans 148: på en telefon med tre pixlar per punkt
                          // väljer webbläsaren då 384 px i stället för 640 (mätt lokalt:
                          // 115 kB per bild vid 640). 384 px i en ruta på 148 är 2,6 pixlar per punkt.
                          sizes="(max-width:880px) 128px, 270px"
                          // Stämningsbilder tål lägre kvalitet än varubilder. 60 i stället
                          // för laddarens 80 (lib/image-loader.ts) sparar en dryg tredjedel.
                          quality={60}
                        />
                      )}
                    </span>
                    <span className="kat-text">
                      <span className="kat-namn">{c.main.name}</span>
                      <span className="sr-only">, </span>
                      <span className="kat-antal">{tusental(c.count)} st<span className="sr-only"> i kategorin</span></span>
                    </span>
                  </PrefetchLink>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Fyndauktionen-banner: visas bara när det finns live-auktioner (fail-open:
          tom lista → ingen banner, startsidan opåverkad). Data hämtas server-side
          via lib/auction-view och lever en timme, som sidan. */}
      {liveAuctions.length > 0 && (
        <section className={`auktionsrad${film ? " med-film" : ""}`}>
          <div className="container">
            <a className="auction-banner" href="/fyndauktion">
              {/* Reklamfilmen (lib/fyndfilm.ts) spelar utan ljud i bandet tills
                  den slutar gälla. Länkens text är bandets egen. */}
              {film && <FyndFilm film={film} lage="band" nuMs={filmNu} />}
              {film && (
                <span className="auction-banner-rubrik">
                  Priset sjunker <em>varje timme</em>
                </span>
              )}
              <AuctionBannerText
                // Bara fälten bannern läser — hela vyn (bild-URL:er, namn,
                // priser) hamnade annars i flight-payloaden på startsidans
                // LCP-kritiska väg (granskning 2026-08-14).
                rows={liveAuctions.map((a) => ({
                  startsAt: a.startsAt,
                  startAt: a.startAt,
                  nextDropAt: a.nextDropAt,
                  discountPercent: a.discountPercent,
                  serverNowMs: a.serverNowMs,
                }))}
              />
              <span className="auction-banner-cta">Till auktionen →</span>
            </a>
          </div>
        </section>
      )}

      <section className="sec" id="produkter">
        <div className="container">
          <div className="h2rad">
            <div>
              <div className="eyebrow">Populärt just nu</div>
              <h2>Veckans fynd</h2>
            </div>
            <PrefetchLink className="h2lank bara-dator" href="/alla-produkter">Hela sortimentet <span aria-hidden="true">→</span></PrefetchLink>
          </div>
          {/* Två kort i bredd på mobil, som listsidorna (se .listgrid i globals.css). */}
          <div className="prodgrid listgrid">
            {products.map((p) => (
              <ProductCard p={p} key={p.slug} tvaKolumner />
            ))}
          </div>
          <div className="efter-rad"><a className="linkbtn" href="/alla-produkter">Visa hela sortimentet →</a></div>
        </div>
      </section>

      {allaGuider.length >= 3 && (
        <section className="sec guidesek">
          <div className="container">
            <div className="h2rad">
              <div>
                <div className="eyebrow">Köpguider</div>
                <h2>Välj rätt innan du köper</h2>
              </div>
              <PrefetchLink className="h2lank" href="/blogg">Alla guider <span aria-hidden="true">→</span></PrefetchLink>
            </div>
            <GuideKarusell guider={guider} totalt={allaGuider.length} />
          </div>
        </section>
      )}

      {roster.length === 3 && (
        <section className="sec">
          <div className="container">
            <div className="h2rad">
              <div>
                <div className="eyebrow">{proof.rating} av 5 på Google</div>
                <h2>Det här säger kunderna</h2>
              </div>
              <PrefetchLink className="h2lank" href="/omdomen">Alla omdömen <span aria-hidden="true">→</span></PrefetchLink>
            </div>
            {/* På mobilen (och i en inzoomad webbläsare) rullar raden i sidled.
                Utan tabIndex når tangentbordet aldrig det andra och tredje
                omdömet (axe: scrollable-region-focusable, 2026-11-20). */}
            <div className="roster" tabIndex={0} role="group" aria-label="Omdömen från kunder">
              {/* Nyckeln är ett löpnummer, inte r.id: id:t i lib/curated-reviews.ts
                  är kundens namn som slug ("saad-said"), och en nyckel på ett
                  element i en serverkomponent följer med i sidans React-data.
                  Tre namn stod så i startsidans HTML till 2026-11-25. */}
              {roster.map((r, i) => (
                <figure className="rost" key={`omdome-${i}`}>
                  <Stars rating={r.rating} aria-hidden />
                  <blockquote className="rost-text">{r.text}</blockquote>
                  <figcaption className="rost-fot">
                    {/* Initialer, aldrig hela namnet (Leonard 2026-10-07 för /omdomen och
                        2026-11-12 för startsidan): kundens integritet. */}
                    <span className="rost-namn">{initialer(r.author)}</span>
                    <span className="rost-kalla">Omdöme på Google</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      <Newsletter />
      </div>
      </div>
    </>
  );
}
