import type { Metadata } from "next";
import { jsonLdString } from "../../../lib/seo";
import { notFound } from "next/navigation";
import { BloggBild } from "../../../components/blogg-bild";
import { BloggInnehall } from "../../../components/blogg-innehall";
import { BloggKort } from "../../../components/blogg-kort";
import { PrefetchLink } from "../../../components/prefetch-link";
import { getPost, getPosts, fmtDate, absolutCover } from "../../../lib/blog";
import { amneFor, bind, lasMinuter, lasVidare, upprepar } from "../../../lib/blogg-amnen";
import { bloggKort } from "../../../lib/blogg-kort";
import { getLocalPosts, rubriker } from "../../../lib/local-blog";
import { getCollections } from "../../../lib/products";
import { huvudkategori } from "../../../lib/seo/blog-link-index";
import { DELIVERY_TIME, FREE_SHIPPING_OVER_KR } from "../../../lib/shipping";
import "../blogg.css";
import { hartHtml, hartMellanslag } from "../../../lib/hart-mellanslag";

// Lokala markdown-inlägg statisk-genereras vid build. Wix-inlägg fallback-renderas
// on-demand (de skapas i Wix-dashboarden, vi kan inte räkna upp dem reliably vid build).
export async function generateStaticParams() {
  const posts = await getLocalPosts();
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPost(slug);
  if (!p) return { title: "Inlägg" };
  return {
    // seo_title (frontmatter) = kort SERP-titel så " | Fyndplats" ryms under
    // ~60 tecken; synliga rubriken (p.title) förblir orörd på sidan.
    // Layoutens titel-mall lägger på " | Fyndplats". Skriver någon suffixet
    // redan i frontmatterns seo_title blir det "… | Fyndplats | Fyndplats"
    // (inträffade för fyndauktionen-inlägget) → strippa ett avslutande suffix
    // här så mallen förblir enda källan.
    title: (p.seoTitle || p.title).replace(/(\s*\|\s*Fyndplats)+\s*$/i, ""),
    description: p.excerpt || p.title,
    alternates: { canonical: `https://www.fyndplats.se/blogg/${p.slug}` },
    openGraph: {
      type: "article",
      locale: "sv_SE",
      siteName: "Fyndplats",
      url: `https://www.fyndplats.se/blogg/${p.slug}`,
      title: p.title,
      description: p.excerpt || p.title,
      images: p.cover ? [absolutCover(p.cover)] : undefined,
    },
  };
}

export default async function Post({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getPost(slug);
  if (!p) notFound();

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: p.title,
    description: p.excerpt || p.title,
    // Fallback = riktig 1200×630-foto (samma som OG-standarden) — en logo-SVG
    // uppfyller inte Googles Article-bildkrav (foto, rätt bildförhållanden).
    image: absolutCover(p.cover) || "https://static.wixstatic.com/media/b379ce_0e6a6260c9f243b3afd79cbaf147b67b~mv2.jpg/v1/fill/w_1200,h_630,al_c,q_85/file.jpg",
    author: { "@type": "Organization", name: "Fyndplats" },
    publisher: {
      "@type": "Organization",
      name: "Fyndplats",
      logo: { "@type": "ImageObject", url: "https://www.fyndplats.se/logo.svg" },
    },
    datePublished: p.date || undefined,
    // dateModified rekommenderas av Google; = publiceringsdatum tills inlägget
    // faktiskt uppdateras (ärligt — vi stämplar inte om utan verklig ändring).
    // Ett omskrivet inlägg bär `updated_date` i sin frontmatter.
    dateModified: p.updated || p.date || undefined,
    inLanguage: "sv-SE",
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `https://www.fyndplats.se/blogg/${p.slug}`,
    },
  };

  // FAQPage-schema för inlägg med en "Vanliga frågor"-sektion (lokala markdown-
  // inlägg) → möjliggör FAQ-rich-results i Google.
  const faqJsonLd =
    p.faq && p.faq.length
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: p.faq.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }
      : null;

  // ItemList-schema för inlägg som listar produkter (produkt-embeds) → list/carousel-
  // signal + förstärkta interna länkar. (Pris/betyg kommer från produktsidornas egna
  // Product/Offer-schema, inte härifrån.)
  const itemListJsonLd =
    p.products && p.products.length
      ? {
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListElement: p.products.map((pr, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: pr.name,
            url: pr.url.startsWith("http") ? pr.url : `https://www.fyndplats.se${pr.url}`,
            image: pr.image,
          })),
        }
      : null;

  // Brödsmulor: Hem → Blogg → inlägget. Samma mönster som /butik,
  // /alla-produkter, /blogg, /kategori/[slug] och /produkt/[slug] — inläggen
  // var de enda sidorna kvar utan (audit 2026-09-03). Utan den ritar Google en
  // rå URL i SERP:en i stället för klickbara brödsmulor.
  //
  // Tre nivåer, inte två: sista steget är inlägget självt. Google kräver att
  // varje ListItem pekar på en sida som finns, och att ordningen speglar den
  // faktiska navigationen — /blogg/<slug> nås via /blogg, som nås via /.
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Hem", item: "https://www.fyndplats.se/" },
      { "@type": "ListItem", position: 2, name: "Blogg", item: "https://www.fyndplats.se/blogg" },
      {
        "@type": "ListItem",
        position: 3,
        name: p.title,
        item: `https://www.fyndplats.se/blogg/${p.slug}`,
      },
    ],
  };

  // Fyra inlägg under texten: två ur samma ämne och de två nästa i bloggens
  // ordning. Varför det är en ring står i lib/blogg-amnen.ts (lasVidare).
  const fler = bloggKort(lasVidare(await getPosts(), p.slug));
  const amne = amneFor(p.slug);
  const html = p.contentHtml || "";
  const minuter = lasMinuter(p.contentText);
  // Innehållet visas när texten har minst fyra delar att välja mellan.
  const delar = rubriker(html);
  const harInnehall = delar.length >= 4;
  const ingress = p.excerpt && !upprepar(p.excerpt, html) ? p.excerpt : "";
  // Vägen till varorna: kategorin inlägget länkar mest till, om inlägget inte
  // säger något annat. Går den inte att slå upp leder knappen till butiken.
  const katSlug = p.butikskategori || huvudkategori(html);
  const kategori = katSlug ? (await getCollections().catch(() => [])).find((c) => c.slug === katSlug) : undefined;

  return (
    <div className="blogg2">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(articleJsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdString(faqJsonLd) }}
        />
      )}
      {itemListJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdString(itemListJsonLd) }}
        />
      )}
      <section className={p.cover ? "sidtopp bi-topp" : "sidtopp bi-topp utan-bild"}>
        <div className="container bi-bredd">
          <nav className="crumbs" aria-label="Brödsmulor">
            {/* Vanlig länk: skyddet mot att introt spelas om (INTRO_EN_GANG i
                components/site.tsx) körs bara vid en hel sidladdning. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/">Hem</a> <span>/</span> <PrefetchLink href="/blogg">Blogg</PrefetchLink> <span>/</span> <PrefetchLink href={`/blogg#${amne.id}`}>{amne.namn}</PrefetchLink>
          </nav>
          <h1 className={p.title.length > 56 ? "lang" : undefined}>{bind(p.title)}</h1>
          {ingress && <p className="bi-ingress">{bind(ingress)}</p>}
          <p className="bi-meta">
            {(p.updated || p.date) && (
              <span>{p.updated ? "Uppdaterad " : ""}<time dateTime={(p.updated || p.date).slice(0, 10)}>{fmtDate(p.updated || p.date)}</time></span>
            )}
            {minuter && <span>{minuter} min läsning</span>}
          </p>
        </div>
      </section>
      <div className="container bi-bredd">
        {p.cover && (
          <figure className="bi-omslag">
            <div className="bi-omslag-bild">
              <BloggBild cover={p.cover} alt={p.alt || p.title} prio sizes="(max-width:600px) calc(100vw - 32px), (max-width:1092px) calc(100vw - 52px), 1040px" />
            </div>
            {p.bildvara && <figcaption>På bilden: <a href={p.bildvara.url}>{p.bildvara.namn}</a></figcaption>}
          </figure>
        )}
        <div className={harInnehall ? "bi-yta har-innehall" : "bi-yta"}>
          {harInnehall && <aside className="bi-spalt"><BloggInnehall delar={delar} /></aside>}
          <div>
            {harInnehall && (
              <details className="bi-innehall">
                <summary>
                  Innehåll
                  <span>
                    {delar.length} delar
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                  </span>
                </summary>
                <ol>{delar.map((d) => <li key={d.id}><a href={`#${d.id}`}>{d.text}</a></li>)}</ol>
              </details>
            )}
            {html ? (
              // Lokala markdown-inlägg renderar redan trygg HTML (escaped + whitelistad
              // av vår egen renderer i lib/local-blog.ts). Wix-inlägg går genom paragraf-
              // splitten nedan eftersom Wix bara ger oss platt text.
              <article className="prose bi-text" dangerouslySetInnerHTML={{ __html: hartHtml(html) }} />
            ) : (
              <article className="prose bi-text">
                {(p.contentText || p.excerpt || "").split(/\n{1,}/).map((s) => s.trim()).filter(Boolean).map((para, i) => <p key={i}>{para}</p>)}
              </article>
            )}
            <aside className="bi-butik">
              <div>
                <h2>{kategori ? kategori.name : "Hitta ditt nästa fynd"}</h2>
                <p>{hartMellanslag(`Fri frakt över ${FREE_SHIPPING_OVER_KR} kr, leverans på ${DELIVERY_TIME} och 30 dagars öppet köp.`)}</p>
              </div>
              <PrefetchLink href={kategori ? `/kategori/${kategori.slug}` : "/butik"}>{kategori ? "Se alla varor" : "Till butiken"}</PrefetchLink>
            </aside>
          </div>
        </div>
      </div>
      {fler.length > 0 && (
        <section className="bi-fler">
          <div className="container">
            <div className="bi-fler-topp">
              <h2>Läs vidare</h2>
              <PrefetchLink href="/blogg" className="blogg-tillbaka">Alla inlägg</PrefetchLink>
            </div>
            <div className="bi-fler-rad">
              {fler.map((k) => <BloggKort key={k.slug} kort={k} rubrik="h3" ingress={false} sizes="(max-width:980px) min(78vw, 320px), 266px" />)}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
