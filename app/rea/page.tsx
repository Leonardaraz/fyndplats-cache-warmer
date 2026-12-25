import type { Metadata } from "next";
import { getHelaKatalogen, forListings } from "../../lib/products";
import { listaForSidan, ordnaLista } from "../../lib/list-pages";
import { currentDayMs } from "../../lib/sort-products";
import { jsonLdString, pageMeta } from "../../lib/seo";
import { ShopBrowser } from "../../components/shopbrowser";
import { ListaAntalText } from "../../components/lista-antal";
import { ProductIndex } from "../../components/product-index";
import { iRean, reanLede, reaPagar, rejaltForst } from "../../lib/mellandagsrea";
import { aktivtTema, TEMA_PROV } from "../../lib/sasongstema";
import { ReaSkylt, ReaSno } from "../../components/rea-skylt";
import { REA_TITLE, REA_H1, REA_INTRO, REA_META_DESC, reaLede, saleProducts } from "../../lib/rea";

// ISR 1 h — samma takt som /alla-produkter, /kategori och sitemapen. Rean byts
// inte oftare än katalogen i övrigt, och sidan får inte vara dynamisk: den
// skulle då förlora CDN-cachen precis som ?kategori= en gång gjorde på
// /alla-produkter (se noten där).
export const revalidate = 3600;

// Antalet måste hämtas för att avgöra robots-taggen, därför async metadata.
// Samma mönster som /blogg: en tom sida ska inte be Google indexera sig.
export async function generateMetadata(): Promise<Metadata> {
  const rea = saleProducts(forListings(await getHelaKatalogen()));
  const meta = pageMeta(REA_TITLE, REA_META_DESC, "/rea", "rea-2026");
  if (rea.length === 0) meta.robots = { index: false, follow: true };
  return meta;
}

/** Om mellandagsrean gäller vid renderingen (lib/mellandagsrea.ts). */
const reaNu = (antal: number) => reaPagar(aktivtTema(Date.now()), antal, TEMA_PROV);

export default async function Rea() {
  const all = forListings(await getHelaKatalogen());
  const rea = saleProducts(all);

  // Ordnad med samma dag som webbläsaren får — se ordnaLista i lib/list-pages.
  const dagMs = currentDayMs();
  const antalRea = iRean(rea).length;
  const rean = reaNu(antalRea);
  const ordnad = await ordnaLista(rea, dagMs);
  // Sidans egna kort står kvar i webbläsaren (components/shopbrowser.tsx), så ordningen räcker här.
  const list = rean ? rejaltForst(ordnad) : ordnad;

  const pageUrl = "https://www.fyndplats.se/rea";
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Hem", item: "https://www.fyndplats.se/" },
      { "@type": "ListItem", position: 2, name: "Butik", item: "https://www.fyndplats.se/butik" },
      { "@type": "ListItem", position: 3, name: "Rea", item: pageUrl },
    ],
  };
  const collectionPageLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: REA_H1,
    url: pageUrl,
    description: REA_META_DESC,
    isPartOf: { "@type": "WebSite", name: "Fyndplats", url: "https://www.fyndplats.se/" },
    numberOfItems: list.length,
  };

  return (
    <div className={rean ? "har-rea" : undefined}>
    <div className="alla-prod">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(collectionPageLd) }} />

      <section className="butik-hero alla-prod-hero">
        {rean && <ReaSno />}
        <div className="container">
          {rean && <ReaSkylt />}
          <nav className="butik-crumbs" aria-label="Brödsmulor">
            <a href="/">Hem</a>
            <span aria-hidden="true">/</span>
            <a href="/butik">Butik</a>
            <span aria-hidden="true">/</span>
            <em>Rea</em>
          </nav>
          <div className="butik-hero-inner">
            <span className="butik-hero-eyebrow">Nedsatta priser</span>
            <h1 className="butik-hero-title">{REA_H1}</h1>
            <p className="butik-hero-lede">
              {rean ? reanLede(antalRea, list.length) : reaLede(list.length)}
              {list.length > 0 && (
                <span className="butik-hero-meta"><span><ListaAntalText antal={list.length} /></span><span>Fri frakt över 499 kr</span><span>30 dagars öppet köp</span></span>
              )}
            </p>
          </div>
        </div>
      </section>

      <section className="alla-prod-body">
        <div className="container">
          {list.length > 0 ? (
            <>
              {/* De första korten och en sammanfattning för filtren; resten
                  hämtar ShopBrowser från /api/lista (lib/list-pages.ts). */}
              <ShopBrowser {...listaForSidan(list, "rea")} dayMs={dagMs} />

              {/* Rutnätet visar 24 åt gången bakom en JS-knapp, och att Google
                  FAKTISKT når reavarorna är hela poängen med sidan. Listan är
                  kort (39 varor 2026-09-27), så den får stå kvar även om varje
                  reavara också har sin länk i sin kategoris A–Ö. */}
              <ProductIndex products={list} title="Alla reavaror A–Ö" />
            </>
          ) : (
            <div className="prog-intro">
              <p>
                Just nu har vi inga nedsatta varor. Kika in igen om några dagar — eller
                bläddra i <a href="/alla-produkter">hela sortimentet</a> under tiden.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Unik brödtext — sidan är permanent medan innehållet roterar, och utan
          egen text är den bara ett filtrerat rutnät i Googles ögon. Den stod
          förut ovanför produkterna och tog en hel mobilskärm innan första
          kortet (Leonard 2026-10-07). Nu under rutnätet, i samma block som
          kategorisidornas "Om …"-text. Google läser den lika väl där. */}
      {list.length > 0 && (
        <section className="sec kat-editorial">
          <div className="container">
            <div className="kat-intro">
              <h2>Om rean</h2>
              {REA_INTRO.map((stycke) => (
                <p key={stycke.slice(0, 24)}>{stycke}</p>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
    </div>
  );
}
