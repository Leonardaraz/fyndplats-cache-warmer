"use client";
// Inte "Image": galleriet nedan förladdar bilder med webbläsarens egen Image.
import NextImage from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { forvarmKundvagn, useCart } from "./cart";
import { FavoritKnapp } from "./wishlist";
import { GowishKnapp } from "./gowish-knapp";
import { FAVORITBILD_KANT } from "../lib/favoriter";
import { Gallery } from "./gallery";
import type { ProduktVideo } from "../lib/produkt-video";
import { synligaBilder, synligaBilderForKombination, type Kopplingar } from "../lib/variant-bilder";
import { RestockForm } from "./restock-form";
import { trackAddToCart, trackSlutForslag, trackViewItem } from "../lib/analytics";
import { tightFillUrl } from "../lib/wix-image";
import { findVariant, reconcileSelection, choiceStatus, andradeAxlar } from "../lib/variant-multi";
import { forvalIndex, forvalKombination, prisTal } from "../lib/pdp-forval";
import { colorKeysOf } from "../lib/variant-color-image";
import { flestaHarBild, variantLage, visaAxelnamn, visaValnamn } from "../lib/variant-lage";
import { DeliveryEstimate } from "./delivery-estimate";
import { PaymentMarks } from "./payment-marks";
import { KlarnaOSM } from "./klarna-osm";
import { Medlemspris, type VisatMedlemspris } from "./medlemspris";
import { TidigarePris } from "./tidigare-pris";
import { formatPrice } from "../lib/price-range";
import { ratingSummary } from "../lib/rating";
import { Stars } from "./stars";
import { GPSR_FLIK_RE, GPSR_FLIK_TITEL } from "../lib/gpsr-flik";
import { rullaDirekt, useLandaVidBilder } from "./use-landa-vid-bilder";
import { LANDA_SKRIPT } from "../lib/sidminne";
import { flikRubriker } from "../lib/flik-rubriker";
import { KONTAKT_FLIK_HTML, kontaktFlikLankar, normVariant } from "../lib/kontakt/kontakt";
import { fraktRad } from "../lib/shipping";
import { delaBeskrivning } from "../lib/om-produkten";
import type { MattUppgifter } from "../lib/spec-facets";
import type { MattFoto } from "../lib/foto-matt";
import { MattSektion } from "./matt-sektion";
import { PrefetchLink } from "./prefetch-link";
import type { SlutForslag } from "../lib/slut-forslag";
import { NamnText } from "./namn-text";
import { gangertecken, hartHtml, hartMellanslag } from "../lib/hart-mellanslag";

// V1-sajten visade dessa fyra sektioner som expanderbara accordion-flikar
// under produktbeskrivningen. Migrationen fogade in dem som H2-block i
// plainDescription → vi splittar och renderar dem som <details> så UX:n
// matchar V1 (klickbart, kollapsat by default). Toleranta mot åäö-variationer
// + valfri "Ofta ställda frågor"-formulering.
const FLIK_TITLE_PATTERNS = [
  /Tekniska\s+[Ss]pecifikationer/,
  /Anv[äa]ndning\s+och\s+sk[öo]tsel/,
  /(Vanliga\s+fr[åa]gor|Ofta\s+st[äa]llda\s+fr[åa]gor)/,
  /Kontakta\s+oss/,
  // Poleringens säkerhetsavsnitt. Blir en egen flik om motorn inte svarar;
  // annars slås det ihop med tillverkaruppgifterna (se buildFlikar).
  /Produkts[äa]kerhet/,
];

type Flik = { title: string; contentHtml: string };

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const SPEC_FLIK_RE = /Tekniska\s+[Ss]pecifikationer/;
const CONTACT_FLIK_RE = /Kontakta\s+oss/;

// Slår ihop beskrivningens H2-baserade flikar med syntetiserade flikar så ALLA
// produkter (gamla med V1-block + nya importer) får samma tabb-struktur:
//  • Tekniska specifikationer — från specLines om beskrivningen saknar den fliken
//  • Kontakta oss — statisk och identisk på varje sida (KONTAKT_FLIK_HTML i
//    lib/kontakt/kontakt.ts), läggs alltid till om den saknas (sist), så att
//    även nya import-produkter utan V1:s H2-block får fliken
function buildFlikar(descFlikar: Flik[], specLines: string[], gpsrHtml?: string | null): Flik[] {
  const out = [...descFlikar];
  if (!out.some((f) => SPEC_FLIK_RE.test(f.title)) && specLines.length > 0) {
    const items = specLines.map((s) => `<li>${escapeHtml(s)}</li>`).join("");
    // Lägg specifikationerna efter beskrivningen men före Kontakta oss.
    out.push({ title: "Tekniska specifikationer", contentHtml: `<ul>${items}</ul>` });
  }
  // Produktsäkerhet (GPSR, lib/gpsr-flik.ts) — före Kontakta oss, som alltid
  // står sist. Saknas uppgifterna visas ingen flik.
  if (gpsrHtml) {
    // Beskrivningens eget säkerhetsavsnitt ingår redan i gpsrHtml (sidan
    // byggde den med sakerhetUrBeskrivning) — två flikar vore en dubblett.
    for (let i = out.length - 1; i >= 0; i--) if (GPSR_FLIK_RE.test(out[i].title)) out.splice(i, 1);
    const kontakt = out.findIndex((f) => CONTACT_FLIK_RE.test(f.title));
    const flik = { title: GPSR_FLIK_TITEL, contentHtml: gpsrHtml };
    if (kontakt >= 0) out.splice(kontakt, 0, flik);
    else out.push(flik);
  }
  if (!out.some((f) => CONTACT_FLIK_RE.test(f.title))) {
    out.push({ title: "Kontakta oss", contentHtml: KONTAKT_FLIK_HTML });
  }
  return out;
}

function splitFlikar(html: string): { mainHtml: string; flikar: { title: string; contentHtml: string }[] } {
  const combined = FLIK_TITLE_PATTERNS.map((p) => p.source).join("|");
  const regex = new RegExp(`<h2[^>]*>\\s*(${combined})\\s*</h2>`, "gi");
  const matches: { idx: number; len: number; title: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(html)) !== null) {
    matches.push({ idx: m.index, len: m[0].length, title: m[1] });
  }
  if (matches.length === 0) return { mainHtml: html, flikar: [] };
  const mainHtml = html.substring(0, matches[0].idx);
  const flikar = matches.map((mm, i) => {
    const contentStart = mm.idx + mm.len;
    const contentEnd = i + 1 < matches.length ? matches[i + 1].idx : html.length;
    return { title: mm.title, contentHtml: html.substring(contentStart, contentEnd) };
  });
  return { mainHtml, flikar };
}

type Choice = { label: string; image: string; color?: string; variantId: string; price: string; priceNum: number; originalPrice: string; inStock?: boolean };

// Wixstatic-bilder har samma fil-id men olika transform-params (w_400 vs w_800).
// Dedup:a på fil-id:t så variantbilden inte dyker upp dubbelt i galleriet.
function mediaKey(url: string): string {
  const m = (url || "").match(/\/media\/([^/]+)/);
  return m ? m[1] : url || "";
}

// Variant-pillens miniatyr visas 38×38 px, men c.image pekade på full w_800-bild
// (~90 KB styck). Med 5–7 varianter laddades 300–600 KB onödigt som stal band-
// bredd från hjältebildens LCP (Lighthouse image-delivery: ~304 KB savings, LCP
// sköt i höjden på simulerat 4G). Skala ner till en liten center-cropped webp
// direkt från Wix-CDN (samma mekanism som hjältebildens loader). 120 px täcker
// 38 px @3× retina.
function thumbUrl(url: string): string {
  if (!(url || "").includes("static.wixstatic.com")) return url;
  // tightFillUrl: crop när detection-cache har bbox, annars samma w_120 fill-URL
  // som tidigare. Säker fallback bevarar gamla beteendet vid tom cache.
  return tightFillUrl(url, 120, 120, 80);
}

// Visuell putsning av måttetiketter: 590x790 → 590 × 790. Endast siffra-x-siffra
// byts (multiplikationstecken), så färgnamn m.m. ("Blue-Green") aldrig mangas.
function fmtDim(s: string): string {
  // Lookahead på nästa siffra så mellansiffran INTE konsumeras — annars blir
  // kedjor med ensiffriga segment halvkonverterade ("3x3x3" → "3 × 3x3").
  // Valnamnet som kunden ska se: rättade namn, tum som cm, stor bokstav
  // (lib/variant-lage).
  return visaValnamn(s || "").replace(/(\d)\s*[xX]\s*(?=\d)/g, "$1 × ");
}

type VariantCardItem = {
  key: string;
  label: string;
  active: boolean;
  avail: boolean;
  price?: string;
  thumb?: string; // variantbild (image-läge) — visas som miniatyr i kortet
  dot?: string; // färgkod (color-läge) — visas som färgprick i kortet
  // Kombinationen finns inte alls (Svart görs inte i 177 cm). Inte samma sak
  // som slut: valet dämpas men får aldrig ordet "Slut".
  saknas?: boolean;
  saknasI?: string; // "177 cm" — för title/aria
  onPick: () => void;
};

// Skärmläsar- och hovringstext för ett val.
function valTitel(it: VariantCardItem, shown: string): string {
  if (it.saknas) return it.saknasI ? `${shown} – finns inte i ${it.saknasI}` : `${shown} – finns inte i den kombinationen`;
  return it.avail ? shown : `${shown} – slut i lager`;
}

// Hybrid-beslut: långa etiketter (mått, flerordsvärden som "590x790x40 mm-1 st")
// blir svårlästa som pillar och döljer lätt att det finns fler val → staplade
// valkort. Korta etiketter (färger, "M/L/40") funkar utmärkt som kompakta swatches.
function shouldUseCards(labels: string[]): boolean {
  return labels.reduce((m, l) => Math.max(m, (l || "").length), 0) > 14;
}

// Vänster-visual i kort/swatch: miniatyr (image), färgprick (color) eller inget.
function variantMediaLeft(it: VariantCardItem, cls: "varcard" | "varswatch") {
  if (it.thumb) {
    return (
      <span className={`${cls}-thumb`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumbUrl(it.thumb)} alt="" loading="lazy" width={cls === "varcard" ? 46 : 38} height={cls === "varcard" ? 46 : 38} decoding="async" />
      </span>
    );
  }
  if (it.dot) return <span className={`${cls}-dot`} style={{ background: it.dot }} />;
  return null;
}

// Staplade valkort: en rad per val, allt synligt på en gång, valt kort inramat.
// Miniatyr/färgprick visas när varianten har en (annars en radio-ring). Pris per
// rad bara när varianterna faktiskt skiljer sig i pris (annars upprepat brus).
// visaSlut: ordet "Slut" i knappen. Bara när läget är fast (en axel). Med flera
// axlar beror det på de andra valen, och då dök ordet upp och försvann inne i
// knapparna så att raderna bröts om vid varje byte (2026-10-01). Läget syns ändå
// på stilen och i title/aria-label.
function renderVariantCards(items: VariantCardItem[], visaSlut = true) {
  const priceVaries = new Set(items.map((it) => it.price).filter(Boolean)).size > 1;
  return (
    <div className="varcards">
      {items.map((it) => {
        const media = variantMediaLeft(it, "varcard");
        const shown = fmtDim(it.label);
        return (
          <button
            key={it.key}
            type="button"
            className={`varcard ${media ? "has-media" : ""} ${it.active ? "active" : ""} ${it.saknas ? "na" : it.avail ? "" : "oos"}`}
            onClick={it.onPick}
            aria-pressed={it.active}
            aria-label={valTitel(it, shown)}
            title={valTitel(it, shown)}
          >
            {media || <span className="varcard-radio" aria-hidden="true" />}
            <span className="varcard-main">
              <span className="varcard-label">{shown}</span>
              {visaSlut && !it.avail && !it.saknas && <span className="varcard-oos">Slut i lager</span>}
            </span>
            {priceVaries && it.price ? <span className="varcard-price">{it.price}</span> : null}
            <span className="varcard-check" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

// Kompakta swatch-pillar (korta etiketter): miniatyr/färgprick + namn, radbryter.
function swatchKnapp(it: VariantCardItem, visaSlut: boolean, kompakt = false) {
  const media = variantMediaLeft(it, "varswatch");
  const shown = fmtDim(it.label);
  return (
    <button
      key={it.key}
      type="button"
      className={`varswatch ${it.thumb ? "image" : it.dot ? "color" : "text"} ${kompakt ? "kompakt" : ""} ${it.active ? "active" : ""} ${it.saknas ? "na" : it.avail ? "" : "oos"}`}
      onClick={it.onPick}
      aria-pressed={it.active}
      aria-label={valTitel(it, shown)}
      title={valTitel(it, shown)}
    >
      {media}
      {!kompakt && <span className="varswatch-name">{shown}</span>}
      {!kompakt && visaSlut && !it.avail && !it.saknas && <span className="varswatch-oos">Slut</span>}
    </button>
  );
}

// Fler än åtta färger: ett kompakt rutnät med bara bilderna, sex synliga plus
// "+N fler" (sju rutor = en rad på dator, två på mobil). Linnets 29 färger tog annars över en skärmhöjd på mobil. Namnet på
// den valda står i rubriken ovanför, och varje ruta har namnet i title.
const KOMPAKT_FRAN = 8;
function VariantSwatches({ items, visaSlut = true }: { items: VariantCardItem[]; visaSlut?: boolean }) {
  const [alla, setAlla] = useState(false);
  const kompakt = items.length > KOMPAKT_FRAN && items.every((it) => it.thumb || it.dot);
  if (!kompakt) return <div className="varswatches">{items.map((it) => swatchKnapp(it, visaSlut))}</div>;
  const synliga = (() => {
    if (alla) return items;
    const forsta = items.slice(0, KOMPAKT_FRAN - 2);
    const vald = items.find((it) => it.active);
    // Den valda färgen syns alltid, även om den ligger längre ner i listan.
    if (vald && !forsta.includes(vald)) return [...forsta.slice(0, -1), vald];
    return forsta;
  })();
  const dolda = items.length - synliga.length;
  return (
    <div className="varswatches kompakt">
      {synliga.map((it) => swatchKnapp(it, visaSlut, true))}
      {dolda > 0 && (
        <button type="button" className="varswatch kompakt varswatch-fler" onClick={() => setAlla(true)} aria-label={`Visa alla ${items.length} färger`}>
          +{dolda} fler
        </button>
      )}
    </div>
  );
}

export function ProductView({
  productId,
  slug,
  name,
  price,
  inStock,
  stockQuantity,
  blurb,
  descriptionHtml,
  originalPrice,
  onSale,
  medlemsVarianter,
  specLines,
  images,
  mainBlur,
  variants,
  options,
  variantAxes,
  variantTable,
  imageOwners,
  imageKopplingar,
  imageAlts,
  video,
  category,
  priceNum,
  reviewCount,
  reviewAverage,
  gpsrHtml,
  slutForslag = [],
  nyckelfakta = [],
  matt = null,
  mattFoto = null,
}: {
  productId: string;
  /** Produktens adress. Fliken "Kontakta oss" länkar till formuläret med den förvald. */
  slug: string;
  name: string;
  price: string;
  inStock: boolean;
  stockQuantity?: number;
  blurb: string;
  descriptionHtml?: string;
  originalPrice?: string;
  onSale?: boolean;
  /** Produktens variant-id till medlemsrutan (lib/medlem/tidig.ts sidansVarianter). */
  medlemsVarianter?: string[];
  specLines: string[];
  images: string[];
  mainBlur?: string;
  variants: { id: string; label: string }[];
  options?: { name: string; choices: Choice[] } | null;
  variantAxes?: { name: string; choices: { label: string; image: string; color: string }[] }[];
  variantTable?: { choices: Record<string, string>; variantId: string; price: string; priceNum: number; originalPrice: string; inStock: boolean; image: string }[];
  imageOwners?: Record<string, string>;
  // Alla kopplingar per bild (lib/variant-bilder.ts): en bild kopplad till en färg
  // OCH en storlek visas bara för den kombinationen. Saknas → imageOwners som förut.
  imageKopplingar?: Kopplingar;
  // Wix alt-texter per bild (mediaKey → altText) — skickas vidare till Gallery.
  imageAlts?: Record<string, string>;
  // Produktens video (lib/produkt-video.ts). Egen ruta i galleriet, aldrig en
  // post i bildlistan: variantvalet räknar index i den.
  video?: ProduktVideo | null;
  category?: string;
  priceNum: number;
  // Betygssammandraget. Samma siffror som recensionssektionen längre ner —
  // sidan hämtar dem en gång och skickar hit, inget extra anrop.
  reviewCount?: number;
  reviewAverage?: number | null;
  // Flikens färdiga HTML (lib/gpsr-flik.ts), byggd på servern. Null = ingen flik.
  gpsrHtml?: string | null;
  // Varor av samma sort i lager, när den här är slutsåld (lib/slut-forslag.ts). Tom annars.
  slutForslag?: SlutForslag[];
  // Rutan vid priset: de fyra första punkterna under "Egenskaper", ordagrant
  // (lib/om-produkten.ts, forstaEgenskaper). Tom lista = ingen ruta.
  nyckelfakta?: string[];
  // Måttsektionen före beskrivningen (lib/spec-facets.ts, mattUppgifter).
  // Null när varans val gäller storlek: då gäller måtten bara ett av valen.
  matt?: MattUppgifter | null;
  // Huvudbilden med varans ram för måttlinjerna (lib/foto-matt.ts). Null när
  // bilden inte klarar spärrarna: då visas bara tabellen.
  mattFoto?: MattFoto | null;
}) {
  const { add, busy } = useCart();
  const ratingHead = ratingSummary(reviewCount ?? 0, reviewAverage ?? null);
  // Förvalet: valet med produktens huvudbild (den kortet visar), annars första
  // valet i lager (lib/pdp-forval). Index 0 rakt av öppnade sidan på
  // "Slutsåld" när just den färgen var slut, fast andra fanns
  // (Hollywoodgungan, 2026-09-28), och första i lager öppnade linnet i brunt
  // fast kortet visade svart (2026-10-01).
  const forstaVal = forvalIndex(options?.choices, images[0]);
  const [sel, setSel] = useState(forstaVal);
  // Medlemspriset rutan visar, så att mobilens fasta köprad säger samma pris
  // (components/medlemspris.tsx). Null för alla andra: då står listpriset.
  const [medlemsVisat, setMedlemsVisat] = useState<VisatMedlemspris | null>(null);
  const [added, setAdded] = useState(false);
  // Beskrivningen efter första stycket, bakom "Läs mer" (Leonard 2026-12-06).
  const [helaBeskrivningen, setHelaBeskrivningen] = useState(false);
  // "Visa mindre" fäller ihop texten igen (Leonard 2026-12-07: "det går inte
  // att backa så det blir lite text igen"). Knappen står under den utfällda
  // texten, så kunden står långt ner när den trycks: utan att flytta sidan låg
  // hen kvar bland recensionerna när texten krympte. Om produkten ställs då
  // under sidhuvudet, och fokus går tillbaka till "Läs mer".
  const omRef = useRef<HTMLDivElement>(null);
  const lasMerRef = useRef<HTMLButtonElement>(null);
  const fallIhop = useRef(false);
  useLayoutEffect(() => {
    if (helaBeskrivningen || !fallIhop.current) return;
    fallIhop.current = false;
    const sek = omRef.current;
    if (sek) {
      // Sidhuvudets höjd, som i components/use-landa-vid-bilder.ts: på mobilen
      // glider det fram när sidan rullar uppåt, och rubriken ska stå under det.
      const huvud = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
      const topp = sek.getBoundingClientRect().top;
      if (topp < huvud) rullaDirekt(scrollY + topp - huvud - 16);
    }
    lasMerRef.current?.focus({ preventScroll: true });
  }, [helaBeskrivningen]);

  // Multi-axel (Färg × Storlek): en väljare per axel. `picked` = valt val per axel
  // (startar på första variant i lager). currentVariant = varianten för hela den
  // valda kombinationen → driver pris/lager/bild/kundvagn nedan.
  const axes = variantAxes ?? [];
  const table = variantTable ?? [];
  const multiAxis = axes.length >= 2 && table.length >= 1;
  const [picked, setPicked] = useState<Record<string, string>>(() => (multiAxis ? forvalKombination(table, images[0]) : {}));
  // Andra val som fick bytas när kunden klickade (se andradeAxlar). Visas som en
  // rad under väljaren tills nästa klick.
  const [andring, setAndring] = useState<{ axel: string; fran: string; till: string; klick: string; pris?: number } | null>(null);
  const currentVariant = multiAxis ? findVariant(table, picked) : undefined;

  // GA4 view_item — fires once per produkt-sidvisning. productId i dep-arrayen
  // gör att events skickas korrekt vid client-side route mellan produkter.
  useEffect(() => {
    if (!productId) return;
    trackViewItem({ id: productId, name, priceNum, category });
  }, [productId, name, priceNum, category]);

  const imageChoices = options?.choices || [];
  const hasImageVariants = imageChoices.length >= 2;
  // Galleriet hoppar till valets bild när (nästan) varje val har en — oavsett
  // hur väljaren ritas (lib/variant-lage, flestaHarBild).
  const allHaveImage = hasImageVariants && flestaHarBild(imageChoices);
  // Rendering-läge för variant-pickern: bild > färg-swatch > text-pill, och
  // måttaxlar (volym, storlek …) alltid som text (lib/variant-lage).
  const variantMode = hasImageVariants ? variantLage(options?.name || "", imageChoices) : "text";

  // Galleriet behåller sin NATURLIGA ordning (huvudbild → detaljbilder, så som Wix
  // lagrar dem). Variantbilderna hoistas INTE längre först — det skramlade ordningen
  // vid varje variantbyte. I stället ligger varje variants bild kvar på sin naturliga
  // plats och vi HOPPAR dit vid val (matchat på Wix fil-id). Ev. variantbild som inte
  // redan finns i galleriet läggs sist (sällsynt — linkedMedia pekar normalt på en
  // galleribild). Deduppar på fil-id (mediaKey), inte exakt URL.
  const variantImgList = multiAxis
    ? table.map((t) => t.image)
    : allHaveImage
      ? imageChoices.map((c) => c.image)
      : [];
  const allaBilder = (() => {
    if (!variantImgList.length) return images;
    const seen = new Set(images.map(mediaKey));
    const missing: string[] = [];
    for (const u of variantImgList) {
      if (!u) continue;
      const k = mediaKey(u);
      if (seen.has(k)) continue;
      seen.add(k);
      missing.push(u);
    }
    return missing.length ? [...images, ...missing] : images;
  })();
  // Den valda variantens/kombinationens bild (huvudbild för valet).
  const selectedVariantImage = multiAxis
    ? currentVariant?.image
    : allHaveImage
      ? imageChoices[sel]?.image
      : undefined;
  // Varje färg visar sina EGNA bilder + de gemensamma (måttkort, färgkort),
  // med valets huvudbild först — som när varje färg är en egen artikel.
  // imageOwners (linkedMedia + alt-text, lib/variant-bilder.ts) avgör vilken
  // färg en bild visar. Äger det valda valet ingen bild visas hela galleriet
  // som förut.
  const valdaEtiketter = (
    multiAxis ? Object.values(picked) : hasImageVariants ? [imageChoices[sel]?.label] : []
  ).filter(Boolean) as string[];
  // En bild som är kopplad till val i flera optioner syns bara när alla dess
  // optioner har ett av dess val valt (imageKopplingar). Utan kopplingarna gäller
  // en ägare per bild som förut.
  const galleryImages = imageKopplingar
    ? synligaBilderForKombination(allaBilder, imageKopplingar, valdaEtiketter, selectedVariantImage)
    : synligaBilder(allaBilder, imageOwners, valdaEtiketter, selectedVariantImage);
  const galleriFiltrerat = galleryImages !== allaBilder;
  // Hitta en variants bild på dess naturliga plats i galleriet (fil-id-match så rätt
  // slide hittas även om variantens URL har andra transform-params). Saknas → 0.
  const galleryIndexOf = (img?: string): number => {
    if (!img) return 0;
    const k = mediaKey(img);
    const i = galleryImages.findIndex((u) => mediaKey(u) === k);
    return i >= 0 ? i : 0;
  };
  // Vilken bild som visas stort HÄRLEDS ur valet, i samma rendering som valet
  // ändras. Tidigare låg den i ett eget tillstånd som en effekt synkade efteråt,
  // så första renderingen efter ett färgbyte visade bilden på det GAMLA indexet
  // i den NYA listan. Bläddrar kunden själv gäller den bilden tills valet eller
  // listan ändras.
  const visningsNyckel = mediaKey(selectedVariantImage || "") + "|" + galleryImages.map(mediaKey).join(",");
  const [bladdrad, setBladdrad] = useState<{ nyckel: string; bild: string } | null>(null);
  const aktivBild = bladdrad && bladdrad.nyckel === visningsNyckel ? bladdrad.bild : selectedVariantImage;
  const galleryIdx = galleryIndexOf(aktivBild);
  // Räknas upp när valet kommer ur adressen (annonslänk): galleriet släpper då
  // den förvalda färgens bild i stället för att visa den tills den rätta laddat.
  const [glomVisad, setGlomVisad] = useState(0);

  // Pickern väljer variant; galleriet följer med via aktivBild ovan.
  const pickVariant = (i: number) => { setSel(i); setBladdrad(null); };
  // Manuell bläddring speglar tillbaka till pickern BARA om bilden tillhör EXAKT EN
  // variant. Delar flera val samma bild (vanligt: 14 val men 6 galleribilder) går det
  // inte att härleda vilket val som avses → då lämnas valet orört (man tittar bara på
  // bilden). Annars kunde en delad/detaljbild tyst byta vald variant → fel variantId/
  // pris/lager i kundvagnen.
  const onGalleryActive = (j: number) => {
    const bild = galleryImages[j] || "";
    const k = mediaKey(bild);
    const matches = imageChoices.filter((c) => c.image && mediaKey(c.image) === k);
    if (matches.length === 1) { setSel(imageChoices.indexOf(matches[0])); setBladdrad(null); return; }
    setBladdrad({ nyckel: visningsNyckel, bild });
  };
  const onMultiGalleryActive = (j: number) => setBladdrad({ nyckel: visningsNyckel, bild: galleryImages[j] || "" });
  // FÖRVAL UR ADRESSEN: ?variant=<variant-id>. Google-flödet länkar varje färg
  // hit med sin egen variant (app/feed/google.xml), så den som klickar på den
  // grå varianten i Shopping landar på den grå — med dess bild och pris — i
  // stället för på första färgen. Läses i webbläsaren efter mount: sidan är
  // ISR-cachad och får inte bli dynamisk för en parameter, och canonical är
  // fortfarande /produkt/<slug>. Okänt id → inget händer.
  //
  // ?farg=<färgnyckel> kommer från listsidornas färgfilter: har kunden filtrerat
  // på "Blå" visar kortet den blå bilden och länkar hit med färgen, så sidan
  // öppnar på den blå varianten i stället för på första färgen. Ett val i lager
  // vinner över ett slutsålt med samma färg.
  //
  // Valet görs i en layout-effekt, alltså innan webbläsaren ritar den hydrerade
  // sidan. Sidan (page.tsx) döljer dessutom pris, väljare och huvudbild redan
  // före hydreringen när adressen pekar på ett annat val än förvalet, så att en
  // annonsklickare inte ser Mörkgrön för 599 kr i en sekund innan Mörkgrå för
  // 549 kr (2026-10-01). Den döljningen tas bort här, oavsett utfall.
  useLandaVidBilder();

  useLayoutEffect(() => {
    const visa = () => document.getElementById("pdp-val-vantar")?.remove();
    let vid: string | null = null;
    let farg: string | null = null;
    try {
      vid = new URLSearchParams(window.location.search).get("variant");
      farg = new URLSearchParams(window.location.search).get("farg");
    } catch { /* ingen adress */ }
    const valjFarg = (nyckel: string): boolean => {
      const harFarg = (text: string | undefined) => !!text && colorKeysOf(text).has(nyckel);
      // Har förvalet redan färgen står det kvar. Servern döljer ingenting i
      // det läget (page.tsx), så ett byte här hade synts som ett hopp i pris
      // eller nyans efter hydreringen.
      if (multiAxis) {
        if (Object.values(picked).some(harFarg)) return false;
        const med = table.filter((t) => Object.values(t.choices).some(harFarg));
        const rad = med.find((t) => t.inStock) ?? med[0];
        if (!rad || findVariant(table, picked) === rad) return false;
        setPicked({ ...rad.choices });
        return true;
      }
      if (harFarg(imageChoices[sel]?.label)) return false;
      const kandidater = imageChoices.map((c, i) => ({ c, i })).filter(({ c }) => harFarg(c.label));
      const val = kandidater.find(({ c }) => c.inStock !== false) ?? kandidater[0];
      if (!val || !hasImageVariants || val.i === sel) return false;
      pickVariant(val.i);
      return true;
    };
    const valjId = (vid: string): boolean => {
      if (multiAxis) {
        const rad = table.find((t) => t.variantId === vid);
        if (!rad || findVariant(table, picked) === rad) return false;
        setPicked({ ...rad.choices });
        return true;
      }
      const i = imageChoices.findIndex((c) => c.variantId === vid);
      if (hasImageVariants && i >= 0) {
        if (i === sel) return false;
        pickVariant(i);
        return true;
      }
      const j = variants.findIndex((v) => v.id === vid);
      if (j >= 0 && j !== sel) { setSel(j); return true; }
      return false;
    };
    const bytt = vid ? valjId(vid) : farg ? valjFarg(farg) : false;
    // Sidans tidiga skript kan ha lagt valets bild i bildrutan (lib/pdp-val-bild.ts).
    // Galleriet tar bort den när dess eget lager visas; blev det inget byte gör vi det här.
    if (!bytt) document.getElementById("pdp-val-bild")?.remove();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- engångsval ur adressen, före första målningen
    if (bytt) setGlomVisad((n) => n + 1);
    // Ett setState i en layout-effekt renderas om synkront, före målningen;
    // nästa bildruta är alltså efter det nya valet.
    const id = window.requestAnimationFrame(visa);
    return () => { window.cancelAnimationFrame(id); visa(); };
    // Bara vid mount — ett senare val i väljaren ska inte skrivas över.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const hasTextVariants = !multiAxis && !hasImageVariants && variants.length > 1;
  const variantId = multiAxis
    ? currentVariant?.variantId
    : hasImageVariants
      ? imageChoices[sel]?.variantId
      : variants.length > 1
        ? variants[sel]?.id
        : variants[0]?.id;
  // Valet står i adressen (?variant=), så en kopierad länk öppnar samma val
  // (extern audit 2026-10-07). Förvalet skrivs inte dit, bara ett val ur
  // adressen eller av kunden. replaceState, inte router.replace: sidan är
  // ISR-cachad och canonical är fortfarande /produkt/<slug>.
  const forstaVariantId = useRef(variantId);
  useEffect(() => {
    if (!variantId) return;
    const u = new URL(window.location.href);
    if (u.searchParams.get("variant") === variantId) return;
    if (variantId === forstaVariantId.current && !u.searchParams.has("variant")) return;
    u.searchParams.set("variant", variantId);
    u.searchParams.delete("farg");
    window.history.replaceState(null, "", u.pathname + u.search + u.hash);
  }, [variantId]);
  // Wix färdiga sträng, kvar som reserv. Product.price rörs inte — feed-parsern
  // i app/api/feed/products.xml läser den.
  const wixPrisStrang = multiAxis
    ? currentVariant?.price || price
    : hasImageVariants && imageChoices[sel]?.price
      ? imageChoices[sel].price
      : price;
  const displayOriginal = multiAxis
    ? currentVariant?.originalPrice || ""
    : hasImageVariants
      ? imageChoices[sel]?.originalPrice || ""
      : onSale
        ? originalPrice || ""
        : "";
  // Det ordinarie priset visas i hela kronor, som priset bredvid. Strängen
  // kommer från Wix eller variantdatan med två decimaler ("2 999,00 kr").
  const ordinarie = prisTal(displayOriginal);
  // Numeriskt pris för den VALDA varianten/kombinationen → Klarna-delbeloppet
  // (pris/3) matchar exakt det pris kunden ser. Samma logik som onAdd:s itemPrice.
  const currentPriceNum = multiAxis
    ? currentVariant?.priceNum || priceNum
    : hasImageVariants && imageChoices[sel]?.priceNum
      ? imageChoices[sel].priceNum
      : priceNum;
  // Priset skrivs från talet, inte från Wix sträng: "1 379 kr" i stället för
  // "1 379,00kr". Produktsidan var den SISTA ytan med det gamla formatet —
  // korten, hjältebrickorna och varukorgen byttes 2026-08-22 men den här
  // missades, vilket gjorde den till hela butikens enda avvikare. Samma
  // formatPrice() driver prisreglagets etiketter, så filter och sida aldrig
  // kan säga samma pris på två sätt.
  const displayPrice = currentPriceNum ? formatPrice(currentPriceNum) : wixPrisStrang;
  const needsVariant = multiAxis ? true : hasImageVariants || variants.length > 0;
  // Etikett för vald variant/kombination — visas i pickern och sticky-knappen.
  const variantLabel = multiAxis
    ? axes.map((a) => picked[a.name]).filter(Boolean).join(" / ")
    : hasImageVariants
      ? imageChoices[sel]?.label || ""
      : hasTextVariants
        ? variants[sel]?.label || ""
        : "";

  // Per-variant lager (V3-hydrerat): den VALDA variantens/kombinationens lager styr
  // köp-knappen så att en slut-variant inte kan läggas i kundvagn. inStock===false =
  // explicit slut; undefined/saknat → i lager. I multi-axel måste kombinationen
  // dessutom EXISTERA (currentVariant) för att vara köpbar.
  const selVariantInStock = multiAxis
    ? !!currentVariant?.inStock
    : hasImageVariants
      ? imageChoices[sel]?.inStock !== false
      : true;
  const buyable = inStock && selVariantInStock && (!multiAxis || !!currentVariant);
  const variantOnlyOOS = inStock && !buyable; // produkten finns men vald variant/kombination ej köpbar

  const onAdd = async () => {
    // GA4: skicka add_to_cart med variantens pris om det finns, annars listpris.
    const itemPrice = multiAxis
      ? currentVariant?.priceNum || priceNum
      : hasImageVariants && imageChoices[sel]?.priceNum
        ? imageChoices[sel].priceNum
        : priceNum;
    // GA4 och Meta först när lådan ritats: trycket ritar lådan, mätningen
    // väntar en bild (mätt 2026-11-07 i en telefon med fyrdubbelt strypt
    // processor: lådan efter 67 i stället för 133–157 ms; händelsen är densamma).
    requestAnimationFrame(() => setTimeout(() => trackAddToCart({ id: productId, name, priceNum: itemPrice, category }), 0));
    // Lådan öppnas direkt med varan som väntande rad (components/cart.tsx).
    setAdded(true);
    // Alltid en: antalväljaren togs bort 2026-12-06 (Leonard), antalet ändras
    // i varukorgen.
    const ok = await add(productId, variantId || undefined, 1, {
      // Bilden som redan står i galleriet, ur webbläsarens cache.
      namn: name, val: valtNamn || undefined, prisNum: itemPrice || undefined,
      bild: [...document.querySelectorAll<HTMLImageElement>(".pdp .gmain img.is-shown")].pop()?.currentSrc
        || (galleryImages[0] ? tightFillUrl(galleryImages[0], 160, 160) : undefined),
    });
    if (!ok) { setAdded(false); return; }
    setTimeout(() => setAdded(false), 1500);
  };
  // Kassans kod (forvarmKundvagn i components/cart.tsx) hämtas när sidan är
  // ledig EFTER kundens första rörelse på sidan: ett finger, en mus som rör sig,
  // ett hjul eller en tangent. Inte direkt vid laddningen: koden är ~100 kB och
  // gav en lång uppgift på 0,3 s på varje produktsida (Lighthouse, mobil,
  // 2026-10-07). Inte heller först vid köpknappen: då bekräftades första
  // "Lägg i kundvagn" 0,3–0,6 s senare (mätt samma dag). Den som scrollar
  // eller rör musen innan köpet får koden i förväg som förut.
  // Besökarnyckeln hämtas fortfarande först när fingret når knappen.
  useEffect(() => {
    const handelser = ["pointerdown", "pointermove", "touchstart", "wheel", "keydown"] as const;
    let id: number | undefined;
    const ledig = "requestIdleCallback" in window;
    const forsta = () => {
      for (const h of handelser) window.removeEventListener(h, forsta);
      id = ledig ? window.requestIdleCallback(() => forvarmKundvagn(), { timeout: 3000 }) : window.setTimeout(() => forvarmKundvagn(), 200);
    };
    for (const h of handelser) window.addEventListener(h, forsta, { passive: true });
    return () => {
      for (const h of handelser) window.removeEventListener(h, forsta);
      if (id !== undefined) { if (ledig) window.cancelIdleCallback(id); else window.clearTimeout(id); }
    };
  }, []);
  // Fingret på knappen: besökarnyckeln, och radens bild i lådan (160 px, samma
  // adress som lådan ber om när Wix svarat) hämtas medan trycket pågår. Förut
  // stod rutan tom en stund efter Wix svar (median 154 ms, mätt 2026-11-07).
  const avsiktAttKopa = () => {
    forvarmKundvagn(true);
    const visad = [...document.querySelectorAll<HTMLImageElement>(".pdp .gmain img.is-shown")].pop()?.currentSrc || galleryImages[0];
    const liten = visad ? tightFillUrl(visad, 160, 160) : "";
    if (liten && liten !== visad) new Image().src = liten;
  };
  // Mobilens fasta köprad glider undan medan sidans egen köpknapp syns, så att
  // det aldrig står två köpknappar i samma skärm (mätt på en riktig iPhone
  // 2026-11-20). Raden täcker skärmens nederkant: en knapp som ligger bakom
  // den räknas som synlig, raden glider undan och knappen kommer fram.
  // Sidhuvudet ligger fast överst och täcker knappen när den rullar in
  // uppifrån, så den delen av skärmen räknas inte (rootMargin).
  // intersectionRatio, inte isIntersecting: webbläsarna är inte överens om
  // isIntersecting under tröskeln. Utan IntersectionObserver står raden kvar.
  const kopKnapp = useRef<HTMLButtonElement>(null);
  const [kopSyns, setKopSyns] = useState(false);
  useEffect(() => {
    const knapp = kopKnapp.current;
    if (!knapp || typeof IntersectionObserver !== "function") return;
    const huvud = Math.round(document.querySelector("header.sidhuvud")?.getBoundingClientRect().height ?? 0);
    // ☠️ Telefonens sidhuvud följer med sidan ur bild (components/huvud-gom.tsx,
    // 2026-11-24). Är det borta täcker det ingenting, och knappen syns ända upp
    // till skärmens kant: med bara mätningen under sidhuvudet stod sidans
    // köpknapp och köpraden i samma skärm i 160 px av rörelsen. Därför två
    // mätningar, och sidhuvudets läge (data-huvud-borta på <html>) väljer.
    const rot = document.documentElement;
    let under = false;
    let hela = false;
    const valj = () => setKopSyns(rot.hasAttribute("data-huvud-borta") ? hela : under);
    const ioUnder = new IntersectionObserver(([e]) => { under = e.intersectionRatio >= 0.6; valj(); }, { threshold: 0.6, rootMargin: `-${huvud}px 0px 0px 0px` });
    const ioHela = new IntersectionObserver(([e]) => { hela = e.intersectionRatio >= 0.6; valj(); }, { threshold: 0.6 });
    ioUnder.observe(knapp);
    ioHela.observe(knapp);
    const huvudLage = new MutationObserver(valj);
    huvudLage.observe(rot, { attributes: true, attributeFilter: ["data-huvud-borta"] });
    return () => {
      ioUnder.disconnect();
      ioHela.disconnect();
      huvudLage.disconnect();
    };
  }, []);

  // De galleribilder som tillhör den VALDA varianten → markeras i galleriet (ram).
  // En variant kan ha FLERA bilder: imageOwners (mediaKey → variant-etikett) är läst
  // ur ALLA linkedMedia, inte bara första. Multi-axel: alla valda axel-etiketter;
  // single/text: den valda variantens etikett. Matchar inget → tom → ingen markering.
  const selectedVariantLabels = (
    multiAxis
      ? Object.values(picked)
      : hasImageVariants
        ? [imageChoices[sel]?.label]
        : hasTextVariants
          ? [variants[sel]?.label]
          : []
  ).filter(Boolean) as string[];
  // Valets namn som sidan visar det ("Röd · 140 × 200 cm"), för lådans rad och
  // kontaktlänkarna. Tomt för en produkt utan val.
  const valtNamn = selectedVariantLabels.map((l) => visaValnamn(l)).filter(Boolean).join(" · ");
  const variantImageIndices = imageOwners && selectedVariantLabels.length && !galleriFiltrerat
    ? galleryImages.reduce<number[]>((acc, u, i) => {
        const owner = imageOwners[mediaKey(u)];
        if (owner && selectedVariantLabels.includes(owner)) acc.push(i);
        return acc;
      }, [])
    : [];

  // Multi-axel: en väljare PER axel (t.ex. Färg + Storlek). Återanvänder swatch-
  // stilen; varje axel får eget läge (bild/färg/text). Slut/omöjliga kombinationer
  // dämpas men går att klicka (visar då slut-läget) → inga återvändsgränder.
  const multiVariantPicker = multiAxis ? (
    <div className="pdp-variants">
      {axes.map((axis) => {
        const mode = variantLage(axis.name, axis.choices);
        const ovriga = axes
          .filter((a) => a.name !== axis.name)
          .map((a) => fmtDim(picked[a.name] || ""))
          .filter(Boolean)
          .join(" / ");
        const axisItems: VariantCardItem[] = axis.choices.map((c) => {
          const status = choiceStatus(table, axis.name, c.label, picked);
          return {
            key: c.label,
            label: c.label,
            active: picked[axis.name] === c.label,
            avail: status === "ok",
            saknas: status === "saknas",
            saknasI: ovriga,
            thumb: mode === "image" ? c.image || undefined : undefined,
            dot: mode === "color" || (mode === "image" && !c.image) ? c.color || "#e5e7eb" : undefined,
            onPick: () => {
              const next = reconcileSelection(table, axis.name, c.label, picked);
              const byten = andradeAxlar(picked, next, axis.name);
              const fore = findVariant(table, picked)?.priceNum;
              const efter = findVariant(table, next)?.priceNum;
              setAndring(
                byten.length
                  ? { ...byten[0], klick: c.label, pris: efter && fore && efter !== fore ? efter : undefined }
                  : null,
              );
              setPicked(next);
              setBladdrad(null);
            },
          };
        });
        return (
          <div className="pdp-axis" key={axis.name}>
            <div className="varhead">
              <span className="varhead-key">{visaAxelnamn(axis.name)}</span>
              <strong className="varhead-val">{fmtDim(picked[axis.name] || "")}</strong>
              {axis.choices.length >= 3 && <span className="varcount">{axis.choices.length} val</span>}
            </div>
            {shouldUseCards(axis.choices.map((c) => c.label))
              ? renderVariantCards(axisItems, false)
              : <VariantSwatches items={axisItems} visaSlut={false} />}
          </div>
        );
      })}
      {/* Inget byts tyst: fick ett annat val bytas för att kombinationen inte
          finns, står det här tills nästa klick. */}
      {andring && (
        <p className="varnote" role="status">
          {fmtDim(andring.fran)} finns inte i {fmtDim(andring.klick)}, så {andring.axel.toLowerCase()} blev{" "}
          <strong>{fmtDim(andring.till)}</strong>
          {andring.pris ? <>. Priset är nu <strong>{formatPrice(andring.pris)}</strong></> : null}.
        </p>
      )}
    </div>
  ) : null;

  // En enhetlig variant-picker (named swatches): cirkelbild/färgprick + namn,
  // tydlig vald-state och dimmade övriga. Renderas en gång; CSS-order lyfter den
  // direkt under hero-bilden på mobil men håller den kvar på höger sida på desktop.
  const singleItems: VariantCardItem[] = hasImageVariants
    ? imageChoices.map((c, i) => ({
        key: c.variantId,
        label: c.label,
        active: sel === i,
        avail: c.inStock !== false,
        // Hela kronor som priset ovanför ("2 119 kr", inte Wix "2 119,00 kr").
        price: c.priceNum > 0 ? formatPrice(c.priceNum) : c.price,
        thumb: variantMode === "image" ? c.image || undefined : undefined,
        dot: variantMode === "color" || (variantMode === "image" && !c.image) ? c.color || "#e5e7eb" : undefined,
        onPick: () => pickVariant(i),
      }))
    : variants.map((v, i) => ({
        key: v.id,
        label: v.label,
        active: sel === i,
        avail: true,
        onPick: () => setSel(i),
      }));
  const singleCount = singleItems.length;
  // Hybrid: långa etiketter → staplade valkort (med ev. miniatyr), korta → swatches.
  const singleCards = shouldUseCards(singleItems.map((it) => it.label));
  const variantPicker = (hasImageVariants || hasTextVariants) ? (
    <div className="pdp-variants">
      <div className="varhead">
        <span className="varhead-key">{hasImageVariants ? visaAxelnamn(options?.name || "Variant") : "Variant"}</span>
        <strong className="varhead-val">{fmtDim(variantLabel)}</strong>
        {singleCount >= 3 && <span className="varcount">{singleCount} val</span>}
      </div>
      {singleCards ? renderVariantCards(singleItems) : <VariantSwatches items={singleItems} />}
    </div>
  ) : null;

  return (
    <>
    {/* Alternativet som visas, för varukorgens länk (lib/kundvagn-lank.ts,
        arSammaSida): förvalet står inte i adressen. */}
    <div className="pdp" data-vald-variant={variantId || undefined}>
      <Gallery
        // Ingen key: galleriet byter bilder på plats och tonar över (gallery.tsx).
        // Blur-förhandsvisningen gäller bara sidans första bild; galleriet
        // använder den bara för det initiala lagret.
        images={galleryImages}
        alt={name}
        imageAlts={imageAlts}
        mainBlur={mainBlur}
        glomVisad={glomVisad}
        active={multiAxis || allHaveImage ? galleryIdx : undefined}
        onActiveChange={multiAxis ? onMultiGalleryActive : allHaveImage ? onGalleryActive : undefined}
        // Variantbilderna ligger nu utspridda i galleriet (naturlig ordning), så
        // förladda hela serien (efter LCP, gated i Gallery) → varje variantbyte blir
        // en direkt cache-träff oavsett var bilden ligger. Capad så payloaden hålls nere.
        eagerCount={multiAxis || allHaveImage ? Math.min(galleryImages.length, 12) : 1}
        variantImageIndices={variantImageIndices}
        behallRutor={allaBilder.length > 1}
        video={video}
      />

      <div className="pinfo">
        <div className="pdp-head">
          {/* Raden "Fyndplats" ovanför namnet togs bort 2026-12-06 (Leonard). */}
          <h1><NamnText text={name} /></h1>
          {/* Betyget hör hemma FÖRE köpknappen. Länken hoppar till sektionen
              med själva omdömena, som ligger längre ner på sidan. data-hopp:
              skriptet i layouten gör färden och rättar landningen (Leonard
              2026-12-07: ett snabbt tryck hamnade ibland långt under
              recensionerna; lib/ankare-hopp.ts). */}
          {ratingHead && (
            <a className="pdp-rating" href="#recensioner" data-hopp="">
              <Stars rating={ratingHead.exact} />
              <strong>{ratingHead.value}</strong>
              {/* Skiljetecken: utan det står "5,0" och "11" intill varandra och
                  läses ett ögonblick som ett enda tal. Samma prick som
                  sammandraget i recensionssektionen. */}
              <span className="pdp-rating-dot" aria-hidden="true">·</span>
              <span className="pdp-rating-count">{ratingHead.label}</span>
              {/* Riktningsvisare: raden ÄR en länk till #recensioner, men inget
                  sa det. Dekorativ — skärmläsaren har redan länktexten. */}
              <span className="pdp-rating-arrow" aria-hidden="true">→</span>
            </a>
          )}
          {/* Rutan står bara när HELA varan är slut; det ändras inte av ett
              klick. Är bara det valda alternativet slut står det under valen
              (vid köpknappen): en röd ruta här ovanför sköt annars ner valen
              ~120 px under musen vid varje byte, och den sa "ovan" fast valen
              ligger nedanför (2026-10-01). */}
          {!inStock && (
            <div className="oos-banner" role="status">
              <span className="oos-banner-chip">Slutsåld</span>
              <span className="oos-banner-text">Varan är tillfälligt slut hos oss – bevaka nedan så hör vi av oss.</span>
            </div>
          )}
          {/* Upp till tre varor av samma sort som går att köpa, direkt under
              beskedet (lib/slut-forslag.ts). Listan står utanför rutan med
              role="status": ett besked ska läsas upp, inte tre länkar. */}
          {!inStock && slutForslag.length > 0 && (
            <div className="oos-forslag">
              <p className="oos-forslag-rubrik" id="oos-forslag">{slutForslag.length === 1 ? "En liknande vara i lager" : "Liknande varor i lager"}</p>
              <ul aria-labelledby="oos-forslag">
                {slutForslag.map((f) => (
                  <li key={f.slug}>
                    <PrefetchLink className="oos-forslag-rad" href={`/produkt/${f.slug}`} hjaltebild={f.bild} vidKlick={() => trackSlutForslag(f.slug)}>
                      <NextImage className="oos-forslag-bild" src={f.bild} alt="" width={64} height={64} />
                      <span className="oos-forslag-text">
                        <span className="oos-forslag-namn"><NamnText text={f.namn} /></span>
                        <span className="oos-forslag-pris">{f.pris}</span>
                      </span>
                    </PrefetchLink>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {/* Det ordinarie priset är svart, så att köpknappen är det enda
              orange (Leonard 2026-12-06). Reapriset är som förut. */}
          <div className={ordinarie > 0 ? "pdp-price pdp-price-rea" : "pdp-price"}>
            {displayPrice}
            {ordinarie > 0 && <span className="pdp-sale">Rea</span>}
          </div>
          {/* Det tidigare priset med Konsumentverkets uttryck direkt framför
              (7 a § prisinformationslagen). Talet är Wix jämförpris, som motorn
              räknar som det lägsta priset de 30 dagarna före sänkningen. */}
          {ordinarie > 0 && <TidigarePris belopp={formatPrice(ordinarie)} className="pdp-price-old" />}
          {/* Medlemspriset hämtas i webbläsaren för en inloggad medlem; sidan
              själv är densamma för alla (medlemskapet E2-2). */}
          <Medlemspris
            produktId={productId}
            variantId={variantId}
            varianter={medlemsVarianter}
            rea={Boolean(onSale)}
            onVisat={setMedlemsVisat}
          />
          <KlarnaOSM priceNum={currentPriceNum} />
          {/* Lagerstatus visas i leveransboxen ("✓ I lager · Beräknad leverans…")
              — en fristående pill här såg övergiven ut. Slut-i-lager-läget bärs
              redan av oos-bannern ovan + köpknappens text. */}
          {buyable && typeof stockQuantity === "number" && stockQuantity > 0 && stockQuantity <= 5 && (
            <div className="low-stock-warn">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3c.6 3.4 5.5 5.6 5.5 10.6a5.5 5.5 0 0 1-11 0c0-2 .9-3.4 2.1-4.6.3 1.6 1 2.4 1.9 2.8C10 8.6 10.4 5.4 12 3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
              <span>Endast <strong>{stockQuantity}</strong> kvar i lager</span>
            </div>
          )}
          {/* Nyckelfakta: de fyra första punkterna under Egenskaper, ordagrant.
              Finns inga punkter visas ingen ruta. */}
          {nyckelfakta.length > 0 && (
            <ul className="pdp-nyckel" aria-label="Det viktigaste">
              {nyckelfakta.map((f, i) => (
                <li key={i}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  <span>{hartMellanslag(f)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {multiAxis ? multiVariantPicker : variantPicker}

        <div className="buybox pdp-actions">
          {variantOnlyOOS && (
            <p className="varnote varnote-slut" role="status">
              <strong>{fmtDim(variantLabel)}</strong> är slut just nu. Välj ett annat alternativ, eller bevaka varan nedan så hör vi av oss.
            </p>
          )}
          {/* Antalväljaren togs bort 2026-12-06 (Leonard): köpknappen lägger
              alltid en, och antalet ändras i varukorgen. */}
          {/* Hjärtat står bredvid köpknappen (components/wishlist.tsx). Varans
              namn och bild följer med till favoriternas låda; priset bara när
              varan saknar val, annars visar lådan "Från …" ur butikens svar. */}
          <div className="buy-rad">
            <button
              ref={kopKnapp}
              className="buy"
              disabled={busy || !productId || !buyable || (needsVariant && !variantId)}
              onClick={onAdd}
              onPointerDown={avsiktAttKopa}
              onTouchStart={avsiktAttKopa}
            >
              {!buyable ? (variantOnlyOOS ? "Slut i denna variant" : "Slutsåld") : added ? "✓ Tillagd i varukorgen" : busy ? "Lägger till…" : "Lägg i varukorgen"}
            </button>
            <FavoritKnapp
              slug={slug}
              namn={name}
              pris={!options && !multiAxis && priceNum ? formatPrice(priceNum) : undefined}
              bild={images[0] ? tightFillUrl(images[0], FAVORITBILD_KANT, FAVORITBILD_KANT) : undefined}
              medText
            />
            {/* GoWish önskelista, en ruta bredvid hjärtat
                (components/gowish-knapp.tsx). Bara när varan finns i lager: en
                önskan om en slutsåld vara skickar den som ska köpa presenten
                till en sida utan köpknapp. Är bara det valda alternativet slut
                står knappen kvar, varan går att köpa. */}
            {inStock && <GowishKnapp slug={slug} />}
          </div>

          {!buyable && productId && <RestockForm productId={productId} />}

          {/* Premium leverans-callout — högst upp, direkt under köpknappen, egen
              ruta så den sticker ut (bara i lager). */}
          {/* Leveranstid bara för det som går att köpa. */}
          {buyable && <DeliveryEstimate showStock />}

          <div className="pdp-trust">
            <span>
              {/* present = "gratis" (lastbilen äger leverans-callouten ovan) */}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="20 12 20 22 4 22 4 12" />
                <rect x="2" y="7" width="20" height="5" />
                <line x1="12" y1="22" x2="12" y2="7" />
                <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" />
                <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
              </svg>
              {/* Varans eget pris för det valda alternativet avgör (fraktKr i
                  lib/shipping.ts): "Fri frakt på den här varan" eller gränsen. */}
              {fraktRad(currentPriceNum)}
            </span>
            <span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 14L4 9l5-5" />
                <path d="M4 9h11a5 5 0 0 1 5 5v1" />
              </svg>
              30 dagars öppet köp
            </span>
            <span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 2l8 4v6c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-4Z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
              Trygg betalning med Klarna
            </span>
            {/* Raden "4,9 av 5 på Google" togs bort här 2026-11-12 på Leonards
                begäran. Betyget står kvar på startsidan, i sidfoten och på
                /omdomen. */}
            {/* Raden "Skickas från EU-lager – ingen importtull …" togs bort här
                2026-09-24 på ägarens begäran. Garanti-sidan (/eu-lager-garanti),
                kundvagnen och villkoren bär fortfarande upplysningen. */}
          </div>

          {/* Officiella betal-loggor — trygghet i själva köpögonblicket */}
          <PaymentMarks />
        </div>

        <div className="pdp-detail">
        {(() => {
          // Bygg en enhetlig tabb-uppsättning: beskrivningens egna H2-flikar +
          // syntetiserad Tekniska specifikationer (från specLines) + statisk
          // Kontakta oss. Specbox:en nedan visas BARA om specifikationerna inte
          // redan hamnat i en flik (undviker dubbletter).
          const split = descriptionHtml ? splitFlikar(descriptionHtml) : { mainHtml: "", flikar: [] as Flik[] };
          const flikar = buildFlikar(split.flikar, specLines, gpsrHtml);
          const specInFlik = flikar.some((f) => SPEC_FLIK_RE.test(f.title));
          // Formuläret och e-posten får produkten och, när produkten har val,
          // det val som sidan visar. Också förvalet: lager och pris kan skilja
          // mellan valen, så kundtjänst behöver veta vilket kunden såg.
          // Adressfältet utelämnar förvalet för att en kopierad länk ska vara
          // kanonisk; det skälet gäller inte här.
          const harVal = multiAxis || hasImageVariants || hasTextVariants;
          const kontaktLank = {
            slug,
            namn: name,
            variantId: harVal ? normVariant(variantId) : undefined,
            val: valtNamn || null,
          };
          // Första stycket syns, resten (mellanrubriker och Egenskaper) ligger
          // bakom "Läs mer" (Leonard 2026-12-06). Resten står kvar i HTML:en,
          // dold med hidden, så ingen text försvinner för Google.
          const beskrivning = delaBeskrivning(split.mainHtml);
          return (
            <>
              {matt && matt.rader.length > 0 && <MattSektion matt={matt} foto={mattFoto} />}
              <div className="pdp-section pdp-om" ref={omRef}>
                <h2>Om produkten</h2>
                {descriptionHtml ? (
                  <>
                    <div className="pdp-desc" dangerouslySetInnerHTML={{ __html: hartHtml(beskrivning.forsta) }} />
                    {beskrivning.resten && (
                      <>
                        <div
                          id="pdp-om-resten"
                          className="pdp-desc pdp-desc-resten"
                          hidden={!helaBeskrivningen}
                          tabIndex={-1}
                          dangerouslySetInnerHTML={{ __html: hartHtml(beskrivning.resten) }}
                        />
                        {!helaBeskrivningen && (
                          <button
                            ref={lasMerRef}
                            type="button"
                            className="pdp-las-mer"
                            aria-expanded={false}
                            aria-controls="pdp-om-resten"
                            onClick={() => {
                              setHelaBeskrivningen(true);
                              // Knappen försvinner; fokus till texten den fällde ut.
                              requestAnimationFrame(() => document.getElementById("pdp-om-resten")?.focus({ preventScroll: true }));
                            }}
                          >
                            Läs mer
                          </button>
                        )}
                        {helaBeskrivningen && (
                          <button
                            type="button"
                            className="pdp-las-mer"
                            aria-expanded={true}
                            aria-controls="pdp-om-resten"
                            onClick={() => {
                              fallIhop.current = true;
                              setHelaBeskrivningen(false);
                            }}
                          >
                            Visa mindre
                          </button>
                        )}
                      </>
                    )}
                  </>
                ) : blurb ? (
                  <p className="pdp-blurb">{hartMellanslag(blurb)}</p>
                ) : null}
                {flikar.length > 0 && (
                  <div className="pdp-flikar">
                    {flikar.map((f, i) => (
                      <details key={i} className="pdp-flik">
                        <summary>{f.title}</summary>
                        <div
                          className="pdp-flik-body"
                          dangerouslySetInnerHTML={{
                            __html: flikRubriker(hartHtml(CONTACT_FLIK_RE.test(f.title) ? kontaktFlikLankar(f.contentHtml, kontaktLank) : f.contentHtml)),
                          }}
                        />
                      </details>
                    ))}
                  </div>
                )}
              </div>

              {specLines.length > 0 && !specInFlik && (
                <div className="specbox">
                  <h2>Specifikationer</h2>
                  <ul>{specLines.map((s, i) => <li key={i}>{s}</li>)}</ul>
                </div>
              )}
            </>
          );
        })()}
        </div>
      </div>
    </div>
    {/* Sticky köp-knapp på mobil — visas bara på små skärmar (CSS), och inte
        medan sidans egen köpknapp syns (kopSyns ovan). */}
    <div className={`sticky-buy-mobile${kopSyns ? " is-gomd" : ""}`} aria-hidden={!buyable || kopSyns}>
      <div className="sticky-buy-inner">
        <div className="sticky-buy-info">
          {/* En medlem med medlemspris ser rutans belopp, och etiketten
              framför valet i stället för varans namn; alla andra som förut. */}
          <div className="sticky-buy-price">{medlemsVisat ? medlemsVisat.belopp : displayPrice}</div>
          <div className="sticky-buy-name">
            {gangertecken(medlemsVisat
              ? `${medlemsVisat.etikett} · ${variantLabel ? fmtDim(variantLabel) : name}`
              : variantLabel
                ? `${name} · ${fmtDim(variantLabel)}`
                : name)}
          </div>
        </div>
        <button
          className="buy sticky-buy-btn"
          disabled={busy || !productId || !buyable || (needsVariant && !variantId)}
          onClick={onAdd}
          onPointerDown={avsiktAttKopa}
          onTouchStart={avsiktAttKopa}
        >
          {!buyable ? "Slut" : added ? "✓" : busy ? "…" : "Lägg i varukorgen"}
        </button>
      </div>
    </div>
    {/* Bara vid en hel sidladdning, se lib/sidminne.ts. */}
    <script dangerouslySetInnerHTML={{ __html: LANDA_SKRIPT }} />
    </>
  );
}
