import { PrefetchLink } from "./prefetch-link";
import type { ListProduct } from "../lib/products";
import { WishlistHeart } from "./wishlist";
import { CardGallery } from "./card-gallery";
import { KortBildfonster } from "./kort-bildfonster";
import { Stars } from "./stars";
import { reviewCountLabel } from "../lib/rating";
import { formatPrice } from "../lib/price-range";
import { TidigarePris } from "./tidigare-pris";
import { delaNamn, harLangtOrd, radDelar } from "../lib/kort-namn";
import { fraktKort } from "../lib/shipping";

/** Namnets text, där "2-i-1" och "4-pack" står kvar på en rad. */
const Rader = ({ text }: { text: string }) => radDelar(text).map((del, i) => (i % 2 ? <span className="ihop" key={i}>{del}</span> : del));

/** `priority` = kortet ligger sannolikt ovanför vikningen. Sätter eager +
 *  fetchPriority=high + preload på huvudbilden. Listsidorna sätter den på de
 *  fyra första korten (se components/shopbrowser). Utan den var VARENDA
 *  produktbild loading="lazy" — mätt på skarp /alla-produkter 2026-09-04: 53
 *  <img>, 48 lazy, 0 eager, 0 fetchpriority=high. Sidans LCP-bild fick alltså
 *  vänta på att layouten skulle räknas ut innan hämtningen ens började. */
/** `href` ersätter produktlänken, t.ex. med den färg kunden filtrerat på
 *  (?farg=, se components/shopbrowser). */
/** `bildDirekt` = hämta kortets bild utan att vänta på att kortet närmar sig
 *  fönstret (components/card-gallery.tsx, `direkt`). */
/** `bildFonster` = kortet står i en lista som växer ("Visa fler"): bilderna
 *  finns bara medan kortet står nära fönstret (components/kort-bildfonster.tsx).
 *  Värdet är läget innan bevakaren svarat: sant där kunden står, falskt för
 *  kort långt bort när en lång lista ställs tillbaka. Utan den bär kortet
 *  alltid sina bilder, som på startsidan och i raderna på produktsidan. */
export function ProductCard({ p, priority = false, href, tvaKolumner = false, bildDirekt = false, bildFonster }: { p: ListProduct; priority?: boolean; href?: string; tvaKolumner?: boolean; bildDirekt?: boolean; bildFonster?: boolean }) {
  // Hover-alt-image. Listsidorna skickar den förberäknad (altImg) — att skicka
  // hela gallery[] för 787 produkter kostade 364 kB i klient-payloaden. Övriga
  // ytor skickar fortfarande hela Product, och då plockas den ut här som förut.
  const altImg = p.altImg ?? p.gallery?.find((g) => g !== p.img);
  // Vad varan är, och detaljerna i grått under (lib/kort-namn.ts).
  const namn = delaNamn(p.name);
  // Kortets lägsta pris avgör, så "Fri frakt" stämmer för varje val på sidan.
  const frakt = fraktKort(p.hasRange ? p.priceFromNum : p.priceNum);
  const lowStock = p.inStock && typeof p.stockQuantity === "number" && p.stockQuantity > 0 && p.stockQuantity <= 5;
  return (
    // next/link, inte <a>: ett vanligt <a> gör en FULL sidladdning — hela appen
    // startas om, all JS parsas och hydreras på nytt. Mätt 2026-08-27 på ett
    // klick i bläddringsraden: navigationstyp "navigate", 1 407 ms till load och
    // 32 förfrågningar utfärdade igen. Med Link byter routern bara ut det
    // segment som ändrats.
    //
    // Ingen förhämtning i vyn — en kategorisida renderar 40+ kort och Links
    // förval hade hämtat RSC-nyttolasten för varenda ett så fort det syns.
    // Men prefetch={false} ensamt gav ingen förhämtning ALLS, inte heller vid
    // hover: varje klick började från noll. PrefetchLink hämtar i stället vid
    // avsikt (pointerenter/touchstart), vilket ger klientruttningen OCH en
    // rutt som redan är på väg när fingret släpper. Se components/prefetch-link.
    <PrefetchLink className="prod" href={href ?? `/produkt/${p.slug}`} medlemspris={p.id} hjaltebild={p.img || undefined}>
      <div className="pimg">
        {/* Slutsåld-badge: OOS-produkter göms inte från listningarna (default) utan
            visas med badge + dämpad bild så kunden ser dem och kan bevaka. */}
        {!p.inStock && <span className="oos-badge">Slutsåld</span>}
        {p.onSale && p.inStock && <span className="sale-badge">Rea</span>}
        {lowStock && <span className="low-stock-badge"><span className="kvar-endast">Endast </span>{p.stockQuantity} kvar</span>}
        <WishlistHeart slug={p.slug} />
        {/* Bilderna serveras via den globala loadern (lib/image-loader.ts) direkt
            från Wix CDN med responsiv srcset — ingen /_next/image-optimerare. */}
        {/* Fotorutan väntar. Listsidorna skickar bilderna bara för de produkter
            som kan stå i vyn direkt (lib/list-payload.ts) — resten hämtas som
            en karta när de närmar sig. Kortet är komplett under tiden: namn,
            pris, betyg, lagerstatus och länken ligger i listan; bara fotot
            fylls i. Svepet är samma funktion som blur-placeholdern <Image>
            redan visar medan en bild laddas ner. */}
        {!p.img && <span className="pimg-vantar" aria-hidden="true" />}
        {/* Bilderna: svep på pekskärm, hover-växling på dator. Se
            components/card-gallery.tsx. */}
        {p.img && (bildFonster === undefined
          ? <CardGallery slug={p.slug} img={p.img} altImg={altImg} name={p.name} priority={priority} createdAt={p.createdAt} tvaKolumner={tvaKolumner} direkt={bildDirekt} />
          : <KortBildfonster naraForst={bildFonster} slug={p.slug} img={p.img} altImg={altImg} name={p.name} priority={priority} createdAt={p.createdAt} tvaKolumner={tvaKolumner} direkt={bildDirekt} />)}
      </div>
      <div className="pbody">
        {/* ☠️ .pname ska läsas som varans namn, tecken för tecken: hjärtat
            hämtar namnet härifrån (components/wishlist.tsx) och länkens text är
            det Google läser. Därför ligger skiljetecknet kvar, dolt för ögat. */}
        <div className="pname">
          <span className={harLangtOrd(namn.rubrik) ? "pname-rubrik avstava" : "pname-rubrik"}><Rader text={namn.rubrik} /></span>
          {namn.detalj && (
            <>
              <span className="sr-only">{namn.skilje}</span>
              <span className="pname-detalj"><Rader text={namn.detalj} /></span>
            </>
          )}
        </div>
        {/* Betyget sitter mellan namn och pris: kunden ser vad andra tyckt i
            samma ögonkast som priset, i stället för först efter ett klick in på
            produktsidan.

            Raden renderas BARA när det finns ett betyg. Tidigare renderades den
            alltid, tom, med reserverad höjd — för att priset och knappen annars
            hamnade på olika höjd i grannkorten. Skälet var riktigt men priset
            var ett synligt hål mitt i kortet på ungefär varannan produkt, för
            runt hälften av katalogen saknar omdömen.

            Nu sköts linjeringen i stället av .prow{margin-top:auto} i ett
            flex-kort (se globals.css): priset sitter i kortets botten
            oavsett vad som finns ovanför. Det linjerar BÄTTRE än reserverad
            höjd gjorde — även när produktnamnen är olika långa — och utan
            tomrum. */}
        {p.rating ? (
          // role="img" + aria-label gör raden till EN uppläsning. Utan den läste
          // skärmläsaren "4,5 av 5 stjärnor · 4,5 · (2)" — värdet två gånger och
          // antalet som ett naket "(2)" utan sammanhang. Barnen döljs därför för
          // hjälpmedel; de är rent visuella.
          <div
            className="prating"
            role="img"
            aria-label={`Betyg ${p.rating.value} av 5, ${reviewCountLabel(p.rating.count)}`}
          >
            <Stars rating={p.rating.exact} className="prating-stars" aria-hidden />
            <span className="prating-val" aria-hidden="true">{p.rating.value}</span>
            <span className="prating-count" aria-hidden="true">({p.rating.count})</span>
          </div>
        ) : null}
        <div className="prow">
          <span className="pprice">
            {/* pprice-now håller "Från X" / priset ihop på en rad (nowrap) så det
                aldrig bryts mitt itu; ett ev. överstruket gammalt pris radbryter
                i stället under. */}
            {/* Priset skrivs från talet, inte från Wix färdiga sträng: "1 369 kr"
                i stället för "1369,00kr". Öret är brus när ingen produkt har
                något, och samma formatPrice() driver prisreglagets etiketter —
                så filtret och kortet aldrig kan säga samma pris på två sätt.
                Faller tillbaka på Wix-strängen om talet mot förmodan saknas. */}
            <span className="pprice-now">
              {p.hasRange
                ? `Från ${p.priceFromNum ? formatPrice(p.priceFromNum) : p.priceFrom}`
                : p.priceNum
                  ? formatPrice(p.priceNum)
                  : p.price}
            </span>
            {p.onSale && (p.originalPriceNum || p.originalPrice) && (
              <TidigarePris
                kort
                belopp={p.originalPriceNum ? formatPrice(p.originalPriceNum) : p.originalPrice || ""}
                className="pprice-old"
              />
            )}
          </span>
          {/* En slutsåld vara går inte att köpa: där säger raden inget. */}
          {p.inStock && <span className={frakt.fri ? "pfrakt fri" : "pfrakt"}>{frakt.text}</span>}
          {/* Ingen knapp. Hela kortet är länken till produktsidan (se
              <PrefetchLink className="prod"> ovan), och "Visa produkt →" sa
              samma sak en gång till på varje kort, på en egen rad. Med
              hovrande pekare tonar en pil in i fotots hörn (.pimg::after i
              globals.css). Slutsålda varor bär märket "Slutsåld" på fotot. */}
        </div>
      </div>
    </PrefetchLink>
  );
}
