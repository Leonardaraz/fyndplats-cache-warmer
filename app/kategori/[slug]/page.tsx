import { Fragment } from "react";
import { kategoriIMening } from "../../../lib/kategori-i-mening";
import Image from "next/image";
import { jsonLdString } from "../../../lib/seo";
import type { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import { getHelaKatalogen, getHelaKategorier, getCollections, getAllCategorySlugs, forListings, dedupeProducts } from "../../../lib/products";
import { kategoriProdukter, listaForSidan, ordnaKategorin, slutsaldaIKategorin, specDefsFor, utanUnderkategori } from "../../../lib/list-pages";
import { currentDayMs } from "../../../lib/sort-products";
import { CategoryDropdown } from "../../../components/categorydropdown";
import { ShopBrowser } from "../../../components/shopbrowser";
import { Sasongsslut } from "../../../components/sasongsslut";
import { ProductIndex } from "../../../components/product-index";
import { pageMeta } from "../../../lib/seo";
import { MOSAIC_DENYLIST, categoryHero, KATEGORI_HERO_PRODUKT } from "../../../lib/category-groups";
import { categoryContent } from "../../../lib/category-content";
import { categorySeo, kategoriBeskrivning } from "../../../lib/category-seo";
import { hartMellanslag } from "../../../lib/hart-mellanslag";
import { getBlurDataURL } from "../../../lib/lqip";
import { categoryProgrammaticLinks, blogLinksForPage } from "../../../lib/seo/programmatic";
import { ProgCrossLinks } from "../../../components/programmatic";
import { PrefetchLink } from "../../../components/prefetch-link";
import { categoryIndexable, seoAntalPerKategori } from "../../../lib/category-threshold";
import { MENY_BILD_VAL } from "../../../lib/meny-bild-val";
import { moderFor, typerUnder } from "../../../lib/typsidor";
import { BILDRAD_PA_PROV, bildradItemList } from "../../../lib/seo/item-list";

// ISR: kategorisidorna förgenereras (generateStaticParams) men regenereras i
// bakgrunden var timme, så nya/ändrade produkter i en kategori syns utan en ny
// deploy. dynamicParams=true: en helt ny kategori (efter senaste deploy)
// renderas on-demand vid första träffen och cachas sen.
export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  const cols = await getCollections();
  return cols.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [cols, products] = await Promise.all([getHelaKategorier(), getHelaKatalogen()]);
  const c = cols.find((x) => x.slug === slug);
  if (!c) return { title: "Kategori" };
  // Sökordsanpassad titel/beskrivning när kategorin har en (lib/category-seo):
  // kategorinamnet är Wix interna hyllskylt ("Friluftsliv & Resa") som ingen
  // googlar, medan titeln ska vara kundens sökord ("Campingutrustning …").
  // Namnet lever kvar oförändrat i meny, brödsmulor och <h1>. Saknas posten
  // faller sidan tillbaka på den gamla mallen → nya kategorier funkar direkt.
  const seo = categorySeo(c.slug);
  const base = pageMeta(
    seo?.title ?? c.name,
    kategoriBeskrivning(c.slug) ??
      `Köp ${c.name} online hos Fyndplats – prisvärda, noga utvalda fynd till smarta priser. Fri frakt över 499 kr & 30 dagars öppet köp.`,
    `/kategori/${c.slug}`
  );
  // Punkt 17: en kategori med 1–4 produkter är för tunn för att stå på egna ben
  // i index — den konkurrerar med produktsidan den nästan är. follow: true, så
  // länkkraften rinner vidare till produkterna. Regeln bor i
  // lib/category-threshold.ts, samma källa som sitemapen läser, och räknar på
  // forListings — alltså exakt de produkter sidan visar, underkategorierna
  // inräknade. Verktyg & Fordon (i dag Verktyg & Maskiner) har inga egna
  // produkter i Wix, bara i sina underkategorier, och hade noindex så länge
  // bara de egna räknades (uppmätt på sajten 2026-10-11). Bil & Garage är
  // byggd på samma sätt. Säsongskategorierna räknar även slutsålda varor, så
  // att de står kvar i index mellan säsongerna (SASONGSKATEGORIER).
  const antal = seoAntalPerKategori(forListings(products), products, cols).get(c.id) || 0;
  const robots = categoryIndexable(antal) ? undefined : { index: false, follow: true };

  // Per-kategori Open Graph-bild: första produktens bild i kategorin. En
  // avdelning utan egna produkter tar första bilden i sina underkategorier.
  const underkategorier = new Set(cols.filter((x) => x.parentId === c.id).map((x) => x.id));
  const firstImg =
    products.find((p) => (p.collectionIds || []).includes(c.id))?.img ||
    products.find((p) => p.img && (p.collectionIds || []).some((id) => underkategorier.has(id)))?.img;
  if (firstImg) {
    return { ...base, ...(robots ? { robots } : {}), openGraph: { ...(base.openGraph as object), images: [firstImg] } };
  }
  return { ...base, ...(robots ? { robots } : {}) };
}

/**
 * Kategorins bästa produktbild: den valda produkten i KATEGORI_HERO_PRODUKT,
 * annars menyns granskade bild (lib/meny-bild-val.ts), annars den högst
 * poängsatta bilden som inte är bortvald. Används för heron
 * och för underkategoriernas chips.
 */
function produktBild(slug: string, lista: { slug: string; img: string; imageScore: number }[]): string {
  const vald = KATEGORI_HERO_PRODUKT[slug] ?? MENY_BILD_VAL[slug];
  return (
    (vald ? lista.find((p) => p.slug === vald && p.img)?.img : "") ||
    [...lista]
      .filter((p) => p.img && !MOSAIC_DENYLIST.has(p.slug))
      .sort((a, b) => b.imageScore - a.imageScore)[0]?.img ||
    lista.find((p) => p.img)?.img ||
    ""
  );
}

export default async function Kategori({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [allProducts, collections] = await Promise.all([getHelaKatalogen(), getHelaKategorier()]);
  const products = forListings(allProducts); // dölj ev. slutsålda från listan (opt-in)
  const active = collections.find((c) => c.slug === slug);
  // KÄND men just nu tom kategori (t.ex. tömd efter Kina-utfasningen) →
  // redirect till /butik (307, temporärt — SELF-REVIVE: får kategorin ≥1 synlig
  // produkt finns den i getCollections igen → sidan renderar normalt, utan
  // manuell åtgärd). OKÄND/skräp-slug → riktig 404: tidigare kunde
  // /kategori/<vadsomhelst> aldrig 404:a → oändligt "giltigt" URL-utrymme som
  // Google återcrawlar för evigt. Fail-open: kan fulla kategorilistan inte
  // hämtas (null) antar vi "känd" — hellre redirect än felaktig 404.
  if (!active) {
    const known = await getAllCategorySlugs();
    if (known && !known.has(slug)) notFound();
    redirect("/butik");
  }
  // Urvalet (huvudkategori = med underkategorier; Populära och REA fylls från
  // produktflaggor) bor i lib/list-pages, så /api/lista räknar fram samma lista.
  const catList = kategoriProdukter(active, collections, products);
  // dedupeProducts: defensivt skydd så två kort aldrig visar samma produkt/bild
  // bredvid varandra (Leonards "samma bild två gånger i rad" i Mobiltillbehör).
  //
  // ORDNINGEN ÄR "REKOMMENDERAT", RÄKNAD HÄR MED SAMMA DAG SOM WEBBLÄSAREN FÅR.
  // Förr gick listan ut i katalogordning med de tre bästa bilderna först, och
  // ShopBrowser sorterade om den vid laddning: uppmätt 2026-09-27 stod 0 av 24
  // kort kvar på /kategori/husdjur och 2 av 24 på möbler och fåtöljer. Rutnätet
  // blinkade om och sökmotorerna läste andra produkter än kunden såg. Se
  // lib/list-pages.ts.
  const dagMs = currentDayMs();
  const list = await ordnaKategorin(dedupeProducts(catList), active.slug, dagMs);
  // A–Ö-listan längst ner. Avdelningarna listar bara varorna som saknar
  // underkategori; resten står på sin underkategoris sida (lib/slutsalda-lankar.ts).
  const alfabetet = utanUnderkategori(list, active, collections, products, allProducts);
  const allaSlutsalda = slutsaldaIKategorin(active, collections, allProducts);
  const slutsalda = utanUnderkategori(allaSlutsalda, active, collections, products, allProducts);
  // Brödsmulan: avdelningen, samlingen (lib/typsidor.ts) och sidan själv.
  // Samlingen står alltid med här, för en typsida hör alltid till sin samling.
  // På varans egen sida visas den bara när varan också ligger där.
  const parent = active.parentId ? collections.find((c) => c.id === active.parentId) : undefined;
  const moder = moderFor(active, collections);
  const stig = [parent, moder, active].filter((c) => c !== undefined);
  // Programmatiska SEO-länkar för kategorin (pris-tiers + bäst-i-test) — bara
  // giltiga sidor, så aldrig en länk till 404.
  const progLinks = await categoryProgrammaticLinks(active.slug);
  // Blogg-länkar för kategorin (länkflöde pengasidor → blogg, saknades helt).
  // Ömsesidiga först: en guide som länkar hit ("Mer till vagnen hittar du inom
  // Friluftsliv & Resa") visas på kategorisidan även när kategorinamnet saknas
  // i guidens rubrik. Kategorinamn + förälder är kvar som påfyllning.
  // Äkta-träff-filtrerat: tom lista → inget blogg-block renderas.
  const blogLinks = await blogLinksForPage(`/kategori/${active.slug}`, [
    active.name,
    ...(parent ? [parent.name] : []),
  ]);
  // Korskategori-upptäckt: länka till övriga huvudavdelningar (exkl. den aktuella
  // avdelningen). Bara giltiga /kategori/{slug}-sidor från getCollections → aldrig
  // 404. Ger en guidad väg vidare mellan avdelningar (höjer upptäckt + AOV).
  // Underkategorier till den kategori sidan visar → chips i filterpanelen.
  // Antalet räknas ur samma produktlista sidan renderar, så siffran är ett
  // löfte som håller vid klicket.
  // En samling visar sina typer (Skrivbord → Hörnskrivbord och Höj- & sänkbara).
  // På avdelningen kommer typerna efter samlingarna, som är de knappar som syns
  // före "Visa alla".
  const barn = active.parentId ? typerUnder(active, collections) : collections.filter((c) => c.parentId === active.id);
  const subs = [...barn]
    .sort((a, b) =>
      Number(moderFor(a, collections) !== undefined) - Number(moderFor(b, collections) !== undefined) || a.index - b.index)
    .map((c) => ({
      name: c.name,
      slug: c.slug,
      count: products.filter((p) => (p.collectionIds || []).includes(c.id)).length,
      // En produkt ur underkategorin som liten rund bild i chipet, som IKEA
      // och Chilli gör på mobil (jämförelsen 2026-10-01). Ingen av de stora
      // butikerna har en stor bild överst i kategorin på telefonen; bilderna
      // sitter i underkategorierna i stället. Produktbild, inte Unsplash-
      // fotot: i 32 px syns en soffa, inte ett vardagsrum.
      bild: produktBild(c.slug, kategoriProdukter(c, collections, products)),
    }))
    .filter((sub) => sub.count > 0);

  const currentMainId = active.parentId ?? active.id;
  const deptLinks = collections
    // REA har en egen accent-länk i toppmenyn → exkludera ur strippen (undvik dubbel-
    // exponering). Populära behålls (rik bästsäljar-sida).
    .filter((c) => c.parentId === null && c.id !== currentMainId && c.slug !== "rea")
    .sort((a, b) => a.index - b.index)
    .map((c) => ({ href: `/kategori/${c.slug}`, label: c.name }));

  // Redaktionellt innehåll (intro + FAQ) för kategorier som har curated innehåll
  // i lib/category-content. KARTAN är gaten — tidigare krävdes dessutom att det
  // var en huvudkategori (parentId === null), vilket lämnade de 27 under-
  // kategorierna helt utan brödtext (0 ord → såg för Google ut som varianter av
  // /alla-produkter). REA/Populära och okända slugs saknas i kartan → inget block.
  const editorial = categoryContent(active.slug);

  // Hero-bild: curated Unsplash-lifestyle per huvudkategori (categoryHero), annars
  // den högst bild-poängsatta non-denylisted produktbilden i kategorin.
  const curatedHero = categoryHero(active.name);
  const heroImg = curatedHero || produktBild(active.slug, catList.length > 0 ? catList : allaSlutsalda);
  // Föll vi tillbaka på en produktbild (subkategori)? Då renderas heron i en
  // 4:3-ram med object-fit:cover (is-product) så den kvadratiska produktbilden
  // centreras balanserat — varken inzoomad eller hopkrympt med bakgrund runtom.
  // Curated Unsplash-heron (huvudkategori) behåller sin breda cover-ram.
  const heroIsProduct = !curatedHero && !!heroImg;
  const heroBlur = heroImg ? await getBlurDataURL(heroImg) : "";

  const crumbItems = [
    { "@type": "ListItem", position: 1, name: "Hem", item: "https://www.fyndplats.se/" },
    { "@type": "ListItem", position: 2, name: "Butik", item: "https://www.fyndplats.se/butik" },
    ...stig.map((c, i) => ({ "@type": "ListItem", position: i + 3, name: c.name, item: `https://www.fyndplats.se/kategori/${c.slug}` })),
  ];
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbItems,
  };
  // Tjugo kategorisidor provar Googles bildrad: samma lista, men varje rad är en
  // vara med bild och pris (lib/seo/item-list.ts). Då står listan för sig, som i
  // Googles exempel, och CollectionPage nedan bär ingen andra lista.
  const bildradLd = BILDRAD_PA_PROV.has(active.slug)
    ? bildradItemList("https://www.fyndplats.se", active.name, `https://www.fyndplats.se/kategori/${active.slug}`, list)
    : null;
  // CollectionPage + ItemList för kategorin (samma mönster som /butik och
  // /alla-produkter) så Google förstår sidan som en produktlistning, inte bara
  // en brödsmulekedja. ItemList:en kapas till 50 för att hålla payloaden rimlig.
  const collectionPageLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: active.name,
    url: `https://www.fyndplats.se/kategori/${active.slug}`,
    description: `Handla ${kategoriIMening(active.name)} hos Fyndplats – noga utvalda fynd till smarta priser.`,
    isPartOf: { "@type": "WebSite", name: "Fyndplats", url: "https://www.fyndplats.se/" },
    numberOfItems: list.length,
    ...(bildradLd ? {} : { mainEntity: {
      "@type": "ItemList",
      // numberOfItems måste matcha antalet faktiskt uppräknade itemListElement
      // (vi kapar till 50), annars är ItemList:en internt inkonsistent och Google
      // kan ignorera den. CollectionPage-nivåns numberOfItems ovan = hela katalogen.
      numberOfItems: Math.min(list.length, 50),
      itemListElement: list.slice(0, 50).map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `https://www.fyndplats.se/produkt/${p.slug}`,
        name: p.name,
      })),
    } }),
  };
  // FAQPage-JSON-LD när huvudkategorin har en FAQ (samma mönster som blogginläggen).
  // Frågorna/svaren renderas synligt nedan → uppfyller Googles krav på att FAQ-
  // markup speglar synligt sidinnehåll.
  const faqLd = editorial?.faq?.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: editorial.faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      }
    : null;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(collectionPageLd) }} />
      {bildradLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(bildradLd) }} />}
      {faqLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(faqLd) }} />}

      <section className="kat-hero">
        <div className="container">
          <nav className="crumbs" aria-label="Brödsmulor">
            {/* Vanlig länk: skyddet mot att introt spelas om (INTRO_EN_GANG i
                components/site.tsx) körs bara vid en hel sidladdning. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/">Hem</a> <span>/</span> <PrefetchLink href="/butik">Butik</PrefetchLink> <span>/</span>
            {stig.slice(0, -1).map((c) => (
              <Fragment key={c.id}><PrefetchLink href={`/kategori/${c.slug}`}>{c.name}</PrefetchLink> <span>/</span> </Fragment>
            ))}
            <em>{active.name}</em>
          </nav>
          <div className="kat-hero-grid">
            <div className="kat-hero-text">
              <h1>{active.name}</h1>
              {/* Ingressen är kategorins egen beskrivning (lib/category-seo.ts,
                  skriven per sida), inte en mall med namnet utbytt. Antalet står
                  redan ovanför rutnätet och följer filtren; här blev det dubbelt.
                  Mallraden sist är bara för en kategori som är nyare än filen. */}
              <p>
                {active.slug === "rea"
                  ? "Fynd till nedsatt pris just nu."
                  : active.slug === "populara"
                    ? "Våra mest populära fynd just nu."
                    : hartMellanslag(
                        kategoriBeskrivning(active.slug) || `Noga utvalda fynd inom ${kategoriIMening(active.name)}.`,
                      )}
              </p>
            </div>
            {heroImg && (
              <div className={`kat-hero-img${heroIsProduct ? " is-product" : ""}`}>
                <Image
                  src={heroImg}
                  alt={active.name}
                  fill
                  // `priority` utfasad i Next 16 → `preload`; kategorihjälten är
                  // sidans LCP-element. fetchPriority sätts separat (next/image
                  // härleder den inte ur preload).
                  preload
                  fetchPriority="high"
                  placeholder="blur"
                  blurDataURL={heroBlur}
                  // Bilden är dold på mobil (produkterna ska synas direkt). 1px
                  // gör att telefonen hämtar den minsta varianten i stället för
                  // en helbreddsbild ingen ser.
                  sizes="(max-width:760px) 1px, (max-width:999px) 360px, 210px"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="sec kat-lista">
        <div className="container">
          <CategoryDropdown products={products} collections={collections} activeSlug={active.slug} activeCount={list.length} />

          {/* ShopBrowser ger sortering (Rekommenderat/pris/namn), prisfilter,
              lager-/rea-toggles, paginering och delbart filter-tillstånd i URL:en
              — samma verktyg som /alla-produkter. (Audit 2026-06-02 #7) */}
          {/* Sidan bär de första korten och en sammanfattning för filtren;
              resten hämtar ShopBrowser från /api/lista (lib/list-pages.ts). */}
          {list.length === 0 ? (
            <Sasongsslut namn={active.name} products={allaSlutsalda} />
          ) : (
            <ShopBrowser {...listaForSidan(list, `kategori/${active.slug}`, specDefsFor(active, collections))} dayMs={dagMs} subs={subs} />
          )}

          {/* Crawlbart A–Ö-index för kategorin: gridden visar 24 (perf-gräns) och
              på statiskt renderade kategorisidor saknas "Visa fler"-knappen helt
              i server-HTML (Suspense-fallback) → utan denna lista fick svans-
              produkterna inga kategori-ankarlänkar alls. En avdelning listar
              bara det som ingen underkategori listar. */}
          <ProductIndex
            products={alfabetet}
            title={`${alfabetet.length === list.length ? "Alla" : "Fler varor"} inom ${kategoriIMening(active.name)} A–Ö`}
          />
          {/* Slutsålda produkter döljs i rutnätet men lever kvar som sidor med
              bevakning. Utan den här listan länkade ingen sida till dem
              (slutsaldaIKategorin i lib/list-pages.ts). */}
          <ProductIndex products={slutsalda} title="Slut i lager just nu" />
        </div>
      </section>

      {/* Redaktionellt block (intro + FAQ) under produktnätet — ger huvudkategori-
          sidorna riktig brödtext + long-tail-SEO. Renderas bara för huvudkategorier
          med curated innehåll (lib/category-content); subkategorier/REA/Populära får
          inget. FAQ:n speglas i FAQPage-JSON-LD ovan. */}
      {editorial && (
        <section className="sec kat-editorial">
          <div className="container">
            <div className="kat-intro">
              <h2>Om {kategoriIMening(active.name)}</h2>
              {editorial.intro.map((para, i) => (
                <p key={i}>{hartMellanslag(para)}</p>
              ))}
            </div>
            {editorial.faq.length > 0 && (
              <div className="kat-faq">
                <h2>Vanliga frågor om {kategoriIMening(active.name)}</h2>
                <dl>
                  {editorial.faq.map((f, i) => (
                    <div className="kat-faq-item" key={i}>
                      <dt>{hartMellanslag(f.q)}</dt>
                      <dd>{hartMellanslag(f.a)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </section>
      )}

      {progLinks.length > 0 && (
        <ProgCrossLinks title={`Fler sätt att handla ${kategoriIMening(active.name)}`} links={progLinks} blogLinks={blogLinks} />
      )}

      {/* Blogglänkarna satt bara i blocket ovan, och det ritas bara när
          kategorin har prissidor eller köpguidesidor. Bäddfåtöljer har inga,
          så guiden som länkar hit syntes aldrig här (2026-10-14). Utan
          prissidor följer de med det här blocket i stället, som på
          produktsidan. */}
      {deptLinks.length > 0 && (
        <ProgCrossLinks
          title="Utforska fler avdelningar"
          links={deptLinks}
          blogLinks={progLinks.length > 0 ? undefined : blogLinks}
        />
      )}
    </>
  );
}
