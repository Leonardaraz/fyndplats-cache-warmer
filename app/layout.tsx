import type { Metadata } from "next";
import { jsonLdString } from "../lib/seo";
import { Geist } from "next/font/google";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
// Säsongstemat (Halloween 2026). Varje regel står under :root[data-tema="…"],
// som TEMA_SKRIPT sätter bara inom temats datum (lib/sasongstema.ts).
import "./sasongstema.css";
import { CartProvider } from "../components/cart";
import { SiteHeader, SiteFooter } from "../components/site";
import { WishlistProvider } from "../components/wishlist";
// Below-fold / interaction-only components — code-split via next/dynamic so
// they don't bloat the initial JS payload (round-2 perf). See components/deferred.tsx.
import {
  BackToTop,
  CookieConsent,
  CartDrawer,
  RensaSrsltid,
  WishlistDrawer,
} from "../components/deferred";
import { MetaPixel } from "../components/metapixel";
import { HeylinkKlick } from "../components/heylink-klick";
import { KlarnaSDK } from "../components/klarna-sdk";
import { consentBootstrapScript, taggLaddare } from "../lib/consent";
import { TIDIGA_KLICK_SKRIPT } from "../lib/tidiga-klick";
import { IOS_FORSKJUTNING_SKRIPT } from "../lib/ios-forskjutning";
import { WIX_BILD_IGEN_SKRIPT } from "../lib/wix-bild-igen";
import { ANKARE_HOPP_SKRIPT } from "../lib/ankare-hopp";
import { IOS_FOKUSZOOM_SKRIPT } from "../lib/ios-fokuszoom";
import { TRUSTPILOT_PROFIL_URL } from "../lib/trustpilot-profil";
import { TEMA_SKRIPT } from "../lib/sasongstema";
import { PLANBOK_SKRIPT } from "../lib/kassa/snabbkassa";
import { STORA_BILDER } from "../lib/stora-bilder";

const GA_MEASUREMENT_ID = "G-W6NZ87CX2Q";

// GA4 skrivs bara ut i skarp drift. Preview-deploys körde tidigare samma
// mät-ID mot samma egendom: GA4:s taggtäckning listade 8 sep 2026 hela 136
// sidor från fyndplats-headless-*.vercel.app, och panelen föreslog löpande nya
// preview-värdnamn som "nya domäner". Testtrafiken låg alltså i kundernas
// siffror.
//
// VERCEL_ENV, inte NODE_ENV — Vercel bygger BÅDE preview och production med
// NODE_ENV=production, så NODE_ENV kan inte skilja dem åt (samma resonemang som
// i lib/meta-capi.ts). Fungerar bara för att den här filen är en
// SERVERKOMPONENT: villkoret avgörs vid rendering och taggen utelämnas ur
// HTML:en. Görs filen någon gång om till klientkomponent slutar grinden
// fungera tyst, eftersom process.env inte finns i webbläsarbundlen.
const IS_PRODUCTION = (process.env.VERCEL_ENV || process.env.NODE_ENV || "").trim() === "production";

// Meta Pixel-ID läses server-side (icke-hemligt — syns ändå i sidans källkod).
// Tomt → MetaPixel renderar inget och CAPI-routen svarar "not_configured", så
// sajten fungerar oförändrat tills Leonard fyllt i env-variabeln i Vercel.
const META_PIXEL_ID = (process.env.META_PIXEL_ID || "").trim();

// Klarna On-Site Messaging client-id. Läses via NEXT_PUBLIC_ (behöver vara
// tillgänglig i browsern för SDK-script-taggen), inte hemligt: den syns
// ändå i sidans källkod som data-client-id. Tomt → KlarnaSDK renderar
// inget och KlarnaOSM-komponenten trippar sin fallback (statiska
// KlarnaMessage-raden). Sajten fungerar oförändrat tills Leonard sätter
// variabeln i Vercel.
const KLARNA_CLIENT_ID = (process.env.NEXT_PUBLIC_KLARNA_CLIENT_ID || "").trim();

const geist = Geist({ variable: "--font-sans", subsets: ["latin"] });
// Rubriktypsnittet: Newsreader (Leonard 2026-11-16: "folk tycker vårt f ser lite
// konstigt ut, och j:et"). Fraunces f har en kort krok och dess j går knappt
// under raden; Newsreader har vanliga former. Filerna i app/typsnitt är bantade
// (app/typsnitt/LICENS.md säger hur): bara latinska tecken, optisk storlek låst
// vid 40 och vikterna 500–700 (rak) och 500–600 (kursiv). 75 kB mot Fraunces
// 79 kB; hela Newsreader med båda axlarna väger 271 kB.
const rubrik = localFont({
  variable: "--font-display",
  src: [
    { path: "./typsnitt/newsreader-rak.woff2", weight: "500 700", style: "normal" },
    { path: "./typsnitt/newsreader-kursiv.woff2", weight: "500 600", style: "italic" },
  ],
  display: "swap",
  // 6 % större än teckenstorleken: Newsreaders små bokstäver är lägre än
  // Fraunces, och med 106 % blir rubrikerna lika breda som förut. Butikens mått
  // (radbrytningar, kortens höjder) står då kvar utan att varje regel ändras.
  declarations: [{ prop: "size-adjust", value: "106%" }],
  // Nexts egen reserv bygger på Arial. De här två har Times och Noto Serifs
  // former och Newsreaders mått, så rubrikerna inte hoppar när typsnittet byter
  // in sig (app/globals.css, lib/typsnitt-reserv.test.ts).
  // Enkla citattecken: Turbopack skriver listan rakt in i en JS-sträng med
  // dubbla, och ett dubbelt citattecken här fäller bygget.
  adjustFontFallback: false,
  fallback: ["'Newsreader Reserv'", "'Newsreader Reserv N'"],
});

// Organization + LocalBusiness-hybrid — ger Google både företagsinfo för
// Knowledge Graph OCH address/opening-hours som kan trigga rich results.
const orgJsonLd = {
  "@context": "https://schema.org",
  // Multi-type: Organization + OnlineStore + LocalBusiness. Sistnämnda ger
  // schema.org-hemvist åt `paymentAccepted` + `currenciesAccepted` (definierade
  // på LocalBusiness, inte OnlineStore).
  "@type": ["Organization", "OnlineStore", "LocalBusiness"],
  "@id": "https://www.fyndplats.se/#organization",
  name: "Fyndplats",
  alternateName: "Fyndplats.se",
  url: "https://www.fyndplats.se/",
  logo: {
    "@type": "ImageObject",
    "@id": "https://www.fyndplats.se/#logo",
    url: "https://www.fyndplats.se/logo.svg",
    contentUrl: "https://www.fyndplats.se/logo.svg",
    caption: "Fyndplats",
  },
  image: "https://www.fyndplats.se/logo.svg",
  email: "info@fyndplats.com",
  telephone: "+46736630990",
  description:
    "Svensk webbutik med noga utvalda fynd inom hem, trädgård, kök och fritid. Smarta priser, Klarna och fri frakt över 499 kr.",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Bergviksgatan 10",
    postalCode: "152 44",
    addressLocality: "Södertälje",
    addressRegion: "Stockholms län",
    addressCountry: "SE",
  },
  areaServed: { "@type": "Country", name: "Sweden" },
  currenciesAccepted: "SEK",
  paymentAccepted: ["Klarna", "Visa", "Mastercard", "American Express", "Direktbetalning via bank", "Apple Pay", "Google Pay"],
  vatID: "SE950914403701",  // enskild firma — SE + org.nr (utan bindestreck) + 01
  sameAs: [
    // Google Business Profile — kritisk bidirektionell länk för Knowledge Graph
    "https://maps.google.com/?cid=13527624431203349873",
    "https://www.instagram.com/fyndplats/",
    "https://www.facebook.com/profile.php?id=100089607278056",
    // Tredjepartsuppslag som redan pekar ut Fyndplats som samma entitet.
    // sameAs är unidirektionellt: Google följer våra utpekningar för att
    // konsolidera Knowledge Graph-noden, oavsett om katalogens sida länkar
    // tillbaka. Även "stale" listningar (t.ex. Cylex utan hemsida) räknas
    // som samma-entitet-signal — de bekräftar adress + telefon + namn.
    "https://www.hitta.se/verksamhet/fyndplats-ctelcsyhi",
    "https://sodertalje.cylex.se/company/fyndplats-12359708.html",
    "https://moovitapp.com/index/sv/offentlig_transit-Fyndplats-Stockholm-site_256953464-1083",
    // Trustpilot-profilen, som omdömessidan länkar till (2026-10-22).
    TRUSTPILOT_PROFIL_URL,
  ],
  contactPoint: [
    {
      "@type": "ContactPoint",
      telephone: "+46-736-630-990",
      contactType: "customer service",
      email: "info@fyndplats.com",
      areaServed: "SE",
      availableLanguage: ["Swedish", "English"],
    },
  ],
};

// WebSite + SearchAction → aktiverar Google Sitelinks Search Box i SERP:en
// (den där sökrutan under vår resultat-rad). Måste peka på vår interna /sok?q=
// för att Google ska visa den — se docs.google.com/en/webmasters/sitelinks-searchbox.
const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://www.fyndplats.se/#website",
  url: "https://www.fyndplats.se/",
  name: "Fyndplats",
  publisher: { "@id": "https://www.fyndplats.se/#organization" },
  inLanguage: "sv-SE",
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: "https://www.fyndplats.se/sok?q={search_term_string}",
    },
    "query-input": "required name=search_term_string",
  },
};

const SIDBYTE_SKRIPT =
  // Tillståndet ligger på linjen själv, inte på <html>: vid en mjuk navigering
  // skriver React om <html>-klassen och linjen släcktes innan den syntes.
  // Den släcks när adressen bytts (mjuk navigering) eller sidan visats (hel).
  "(function(){var t,i,u0,lt;function el(){return document.querySelector('.sidbyte')}" +
  // ☠️ BAKÅT OCH OMLADDNING STÄLLER PLATSEN DIREKT, UTAN GLID (2026-11-20). Sidan
  // har scroll-behavior:smooth, och då glider webbläsaren mjukt mot platsen den
  // minns, från sidans topp. Listan ställer tillbaka sina kort och hoppar till
  // rätt plats under tiden (lib/sidminne.ts), och hoppet mitt i glidet hamnade
  // 49–109 px fel (mätt i Chromium, audit/loggan-spar.cjs). Glidet stängs av
  // medan platsen ställs tillbaka: 1,2 s efter ett steg i historiken, och från
  // att ett dokument laddats med bakåt eller om till 1,2 s efter att det är
  // färdigladdat. Fingrets rullning påverkas inte.
  "function lugn(){var h=document.documentElement;h.style.scrollBehavior='auto';clearTimeout(lt);lt=setTimeout(function(){h.style.scrollBehavior=''},1200)}" +
  "try{var nv=performance.getEntriesByType('navigation')[0];if(nv&&(nv.type==='back_forward'||nv.type==='reload')){lugn();addEventListener('load',lugn)}}catch(f){}" +
  "function av(){var b=el();if(b)b.removeAttribute('data-pa');clearTimeout(t);clearInterval(i)}" +
  "document.addEventListener('click',function(e){if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;" +
  "var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a||a.target&&a.target!=='_self'||a.hasAttribute('download'))return;" +
  // Hjärtat på produktkortet är en knapp inne i kortets länk. React stoppar
  // navigeringen först efter den här lyssnaren, så linjen lyste i 8 s.
  "var k=e.target.closest('button,[role=button],input,select,textarea');if(k&&a.contains(k))return;" +
  "var u=new URL(a.href,location.href);if(u.origin!==location.origin)return;" +
  "if(u.pathname===location.pathname&&u.search===location.search)return;" +
  // Signalerna till lib/sidminne.ts: ett tryck mot en sökväg, och bakåt/framåt.
  "window.__fpKlick={p:u.pathname,t:Date.now()};" +
  // Samma signal för en länk som laddar om hela sidan (LANDA_SKRIPT).
  "try{sessionStorage.setItem('fp-klick',JSON.stringify(window.__fpKlick))}catch(f){}" +
  "var b=el();if(!b)return;b.removeAttribute('data-pa');void b.offsetWidth;b.setAttribute('data-pa','1');" +
  "clearTimeout(t);clearInterval(i);u0=location.href;t=setTimeout(av,8000);" +
  "i=setInterval(function(){if(location.href!==u0)setTimeout(av,150)},100)});" +
  // Bakåt och framåt: när, och vilken adress steget landade på.
  "addEventListener('pageshow',av);addEventListener('popstate',function(){window.__fpTrav=Date.now();window.__fpTravTill=location.pathname+location.search;lugn();av()});" +
  // En ny post i historiken: kunden har gått vidare, också när det inte var
  // ett tryck på en länk (sökrutans knappar, chips och Enter). Next och Googles
  // tagg lägger sig runt samma metod efter oss och anropar den här.
  "try{var ps=history.pushState;history.pushState=function(){window.__fpNy=Date.now();return ps.apply(this,arguments)}}catch(f){}" +
  // Sidan dokumentet laddades på: ett dokument som laddats med bakåt har
  // kommit med historiken bara till den adressen.
  "window.__fpStart=location.pathname+location.search})()";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.fyndplats.se"),
  title: {
    default: "Fyndplats | Noga utvalda fynd till smarta priser",
    template: "%s | Fyndplats",
  },
  description:
    "Fyndplats – svensk webbutik med noga utvalda fynd inom hem, trädgård, kök och fritid. Smarta priser, Klarna och fri frakt över 499 kr.",
  keywords: ["fyndplats", "webbutik", "fynd", "smarta priser", "svensk e-handel"],
  openGraph: {
    type: "website",
    locale: "sv_SE",
    siteName: "Fyndplats",
    url: "https://www.fyndplats.se/",
    title: "Fyndplats | Noga utvalda fynd till smarta priser",
    description:
      "Svensk webbutik med noga utvalda fynd till smarta priser. Klarna och fri frakt över 499 kr.",
  },
  // Bara max-image-preview:large, aldrig index eller follow (lib/stora-bilder.ts).
  // "index, follow" är webbens standard — taggen tillför ingenting när den säger
  // ja, men den ÄRVS ner i varje sida, inklusive 404:an. Next lägger automatiskt
  // noindex på not-found, så sidan fick två motstridiga direktiv samtidigt:
  //     <meta name="robots" content="noindex"/>
  //     <meta name="robots" content="index, follow"/>
  // Sidor som faktiskt ska hållas ur indexet (/sok, /sparning, /avregistrera,
  // /admin/*, tom /blogg) sätter sin egen robots i respektive page.tsx, och den
  // ersätter raden här.
  robots: STORA_BILDER,
  alternates: { canonical: "https://www.fyndplats.se/" },
  verification: {
    ...(process.env.GOOGLE_SEARCH_CONSOLE_TOKEN && {
      google: process.env.GOOGLE_SEARCH_CONSOLE_TOKEN,
    }),
    other: {
      'facebook-domain-verification': '8xp88bilq389lzbfgavv60cijsx2mr',
      ...(process.env.BING_VERIFICATION_TOKEN && {
        'msvalidate.01': process.env.BING_VERIFICATION_TOKEN,
      }),
      // Trustpilot domain-verifiering. Leonard skapar gratis-kontot på
      // trustpilot.com/business och klistrar in meta-koden i env. Tom →
      // taggen renderas inte (Trustpilot bryr sig inte om en tom tag, och
      // sajten är oförändrad tills verifieringen aktiveras). Se
      // docs/trustpilot-setup.md.
      ...(process.env.TRUSTPILOT_VERIFICATION_ID && {
        'trustpilot-one-time-domain-verification-id':
          process.env.TRUSTPILOT_VERIFICATION_ID,
      }),
    },
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Varukorgens förslag hämtas av varukorgen själv från /api/kundvagn-forslag.
  // De låg förut här och därmed i varje sidas data, så ett ändrat pris gjorde
  // alla sidor "nya".
  // data-scroll-behavior: Next 16 rör inte längre scroll-behavior vid
  // sidbyte. Med vår mjuka scroll gled produktsidan upp från listans position
  // efter ett tryck på ett kort (CLS 0,33, 2026-10-01). Med attributet byter
  // Next direkt, och mjuk scroll gäller fortfarande inom sidan.
  // suppressHydrationWarning: TEMA_SKRIPT sätter data-tema och PLANBOK_SKRIPT
  // data-planbok på <html> innan React tar över, och attributen finns inte i
  // serverns HTML. Gäller bara <html>-elementets egna attribut, inte något
  // under det.
  return (
    <html lang="sv" data-scroll-behavior="smooth" className={`${geist.variable} ${rubrik.variable}`} suppressHydrationWarning>
      <head>
        {/* Hint browsers to open the TLS connection to Wix's image CDN early —
            every product image (hero, mosaic, PDP) is hosted at static.wixstatic.com,
            and the LCP is one of those images. preconnect saves the ~300ms
            DNS+TCP+TLS handshake on the first image fetch.
            ☠️ UTAN crossOrigin (2026-11-20). Bilder hämtas utan CORS, och en
            anslutning som öppnats med crossOrigin="anonymous" ligger i en annan
            pott som bilderna inte får använda: raden hjälpte bara typsnitt och
            fetch, och ingetdera hämtas härifrån. */}
        <link rel="preconnect" href="https://static.wixstatic.com" />
        <link rel="dns-prefetch" href="https://static.wixstatic.com" />
        {/* Klarna OSM. Widgeten under priset på varje PDP kan inte visa något
            förrän tre anrop gått i följd — mätt 2026-08-26 från serverhall:
              klarna.js  500 ms  (76 kB, varav 430 ms TLS-handskakning)
              sdk.js    1125 ms  (710 kB)
              OSM-API    350-530 ms
            Handskakningen är den enda delen vi rår på, och preconnect tar bort
            den ur kedjan. Alla tre ligger på js.klarna.com, så en räcker.
            Ovillkorlig: den öppnar bara en TLS-anslutning och sätter inga
            cookies, så den är samtyckesneutral (SDK:t självt är gated). */}
        <link rel="preconnect" href="https://js.klarna.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://js.klarna.com" />
        {/* Klarnas bricka i widgeten hämtas härifrån. */}
        <link rel="dns-prefetch" href="https://osm.klarnaservices.com" />
      </head>
      <body>
        {/* Säsongstemat först, innan något syns: skriptet sätter data-tema på
            <html> om dagens datum ligger inom ett tema (lib/sasongstema.ts),
            så att sidhuvudet och startsidan ritas med temat från början.
            Datumet läses i webbläsaren, så temat försvinner av sig självt
            efter sista dagen, även på sidor som ligger cachade. */}
        <script dangerouslySetInnerHTML={{ __html: TEMA_SKRIPT }} />
        {/* iOS zoomar in hela sidan när ett fält får fokus om kunden har
            Safaris sidzoom under 100 %. Skriptet tar bort den inzoomningen,
            bara på iOS (lib/ios-fokuszoom.ts). */}
        <script dangerouslySetInnerHTML={{ __html: IOS_FOKUSZOOM_SKRIPT }} />
        {/* Vilken plånbok väntas i webbläsaren: Apple Pay, Google Pay eller
            ingen? Kassan håller plats för snabbkassans knapp, ritar rätt
            platshållare och nämner rätt namn redan från första ritningen,
            också när kunden kommer till /kassa med ett mjukt sidbyte
            (lib/kassa/snabbkassa.ts, PLANBOK_SKRIPT). */}
        <script dangerouslySetInnerHTML={{ __html: PLANBOK_SKRIPT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(orgJsonLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(websiteJsonLd) }} />
        {/* Laddningslinjen överst vid sidbyte. Ett tryck på en länk lät den
            gamla sidan stå orörd i 1–2 s på mobil innan nästa ritades, så
            det såg ut som att inget hänt (uppmätt på 4G 2026-10-01). Linjen
            syns direkt vid trycket och försvinner med sidan. Bara vanliga
            vänsterklick på länkar inom butiken, inte nya flikar, nedladdningar
            eller länkar som redan hanterats (loggan på startsidan). */}
        <div className="sidbyte" aria-hidden="true" />
        {/* Första tabbstoppet: förbi sidhuvudet och menyn (extern audit 2026-10-07). */}
        <a className="hoppa" href="#innehall">Hoppa till innehållet</a>
        <script dangerouslySetInnerHTML={{ __html: SIDBYTE_SKRIPT }} />
        {/* Filterknapparna syns innan de fungerar; trycken sparas och görs
            om när sidan är redo (lib/tidiga-klick.ts). */}
        <script dangerouslySetInnerHTML={{ __html: TIDIGA_KLICK_SKRIPT }} />
        {/* iOS 26.0: köpraden och varukorgen hamnade för högt efter tangentbordet
            (lib/ios-forskjutning.ts). Gör ingenting i en frisk webbläsare. */}
        <script dangerouslySetInnerHTML={{ __html: IOS_FORSKJUTNING_SKRIPT }} />
        {/* Wix svarar ibland 400 på en ny bildstorlek: en kort- eller galleribild
            som inte laddar hämtas en gång till, annars döljs den (lib/wix-bild-igen.ts).
            Före allt innehåll, så att fel som kommer före hydreringen också fångas. */}
        <script dangerouslySetInnerHTML={{ __html: WIX_BILD_IGEN_SKRIPT }} />
        {/* Länkar med data-hopp (produktsidans "N omdömen →") rullar till målet
            och rättas när sidan stannat; ett tryck till under färden gör
            ingenting (lib/ankare-hopp.ts). Fångar trycket redan före hydreringen. */}
        <script dangerouslySetInnerHTML={{ __html: ANKARE_HOPP_SKRIPT }} />
        <CartProvider>
          <WishlistProvider>
            <SiteHeader />
            <main id="innehall" tabIndex={-1}>{children}</main>
            <SiteFooter />
            <CartDrawer />
            <WishlistDrawer />
            <BackToTop />
          </WishlistProvider>
        </CartProvider>
        <CookieConsent />
        {/*
          GA4 + Consent Mode v2.

          Rå <script>, inte next/script: raden MÅSTE köras synkront och före
          gtag.js. Dels för att klient-eventer (view_item, add_to_cart,
          purchase) som fyras i React-useEffects ska hitta window.gtag — de
          köas i dataLayer och plockas upp när biblioteket anländer. Dels för
          att en consent-default som anländer EFTER gtag.js är verkningslös.

          Innehållet byggs i lib/consent.ts så att flaggnamnen har en enda
          källa, delad med pushConsentUpdate() som körs vid klick i bannern.
        */}
        {/*
          gtag.js hämtas när besökaren rör sidan, direkt på tacksidan och
          annars 10 s efter load (taggLaddare i lib/consent.ts, Leonard
          2026-11-12). Förut lazyOnload: biblioteket (202 kB packat) kördes då
          i sidans första sekunder och höll telefonens processor upptagen
          ungefär 0,2 s på varje produktsida. Kön ovan tar hand om allt som
          händer innan biblioteket kommer.
        */}
        {IS_PRODUCTION && (
          <script
            dangerouslySetInnerHTML={{ __html: consentBootstrapScript(GA_MEASUREMENT_ID) + taggLaddare(GA_MEASUREMENT_ID) }}
          />
        )}
        {/*
          Googles ?srsltid=… från sökresultaten tas bort ur adressfältet först
          när gtag.js har läst den och besökaren har valt i cookiebannern, så
          mätningen blir densamma. Se lib/srsltid.ts.
        */}
        {IS_PRODUCTION && <RensaSrsltid />}
        {/*
          Heylink, åt GoWish (Leonard 2026-11-25): fångar klick-id:t (?hltid=…)
          när någon landar från GoWish. Sparar bara med samtycke, och hämtar
          ingenting från Heylink. Köpet lämnas från servern (lib/heylink-s2s.ts);
          Heylinks skript används inte. Se lib/heylink.ts.
        */}
        {IS_PRODUCTION && <HeylinkKlick />}
        {/*
          Vercel Web Analytics (cookie-free, privacy-friendly) — no consent gate
          needed, so it sits outside <CookieConsent />. Beacons to
          /_vercel/insights/view. SpeedInsights reports real-user Core Web Vitals
          (LCP/CLS/INP) to /_vercel/speed-insights/vitals.
        */}
        <Analytics />
        <SpeedInsights />
        {/*
          Meta Pixel (Facebook/Instagram-annonsering). Gated på marknadssamtycke
          inuti komponenten (lib/consent) — laddas BARA efter "Godkänn alla".
          Konverteringsevent fyras via lib/analytics → lib/meta (Pixel + CAPI med
          delad event_id för deduplicering). Server-side CAPI: /api/meta/capi.
        */}
        {META_PIXEL_ID && <MetaPixel pixelId={META_PIXEL_ID} />}
        {/*
          Klarna On-Site Messaging SDK. Consent-gated inuti komponenten (samma
          som MetaPixel). Laddar Klarnas web-sdk med data-client-id, som sedan
          hydrerar alla <klarna-placement>-taggar på sidan (se components/
          klarna-osm.tsx). Klarnas ruta uppdateras av Klarna och får visa
          villkoren. Vår egen rad säger bara "Betala med Klarna"
          (components/klarna-message.tsx): egen kredittext kräver Klarnas
          riskvarning från 2026-11-20.
        */}
        {KLARNA_CLIENT_ID && <KlarnaSDK clientId={KLARNA_CLIENT_ID} />}
      </body>
    </html>
  );
}
