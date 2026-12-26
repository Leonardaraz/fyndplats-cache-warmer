import type { Metadata } from "next";
import { getPosts, absolutCover } from "../../lib/blog";
import { amnenMedAntal } from "../../lib/blogg-amnen";
import { bloggKort } from "../../lib/blogg-kort";
import { BloggLista } from "../../components/blogg-lista";
import { pageMeta, jsonLdString } from "../../lib/seo";
import "./blogg.css";

export async function generateMetadata(): Promise<Metadata> {
  const meta = pageMeta(
    "Blogg",
    "Tips, guider och nyheter från Fyndplats – inspiration för dina nästa fynd.",
    "/blogg",
    "bde2fbb141b9fd62"
  );
  // Undvik thin-content-flaggning: noindex så länge inga inlägg finns.
  // Auto-läker — sidan indexeras igen så snart första inlägget publiceras.
  const posts = await getPosts();
  if (posts.length === 0) meta.robots = { index: false, follow: true };
  return meta;
}

export default async function Blogg() {
  const posts = await getPosts();

  // JSON-LD för blogg-index. Två block:
  //   1. BreadcrumbList — samma mönster som /butik, /alla-produkter, /kategori/[slug].
  //      Innan denna commit var /blogg enda top-level-navnoden UTAN breadcrumb, vilket
  //      hindrade Google från att rita rich-result-brödsmulor i SERP:en (audit 2026-08-21).
  //   2. Blog + blogPost[] — schema.org/Blog signalerar att sidan ÄR en blogg (inte bara
  //      en produktkategori som råkar länka till artiklar). Ger möjlighet till rich results
  //      för publiceringsdatum, författare, och kan trigga Discover-ytor i mobilsök.
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Hem", item: "https://www.fyndplats.se/" },
      { "@type": "ListItem", position: 2, name: "Blogg", item: "https://www.fyndplats.se/blogg" },
    ],
  };
  const blogLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": "https://www.fyndplats.se/blogg#blog",
    name: "Fyndplats Blogg",
    url: "https://www.fyndplats.se/blogg",
    description: "Tips, guider och nyheter från Fyndplats.",
    publisher: { "@id": "https://www.fyndplats.se/#organization" },
    inLanguage: "sv-SE",
    blogPost: posts.slice(0, 20).map((p) => ({
      "@type": "BlogPosting",
      headline: p.title,
      url: `https://www.fyndplats.se/blogg/${p.slug}`,
      ...(p.date && { datePublished: p.date }),
      ...(p.excerpt && { description: p.excerpt.slice(0, 200) }),
      ...(p.cover && { image: absolutCover(p.cover) }),
    })),
  };

  return (
    <div className="blogg2">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbLd) }} />
      {posts.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(blogLd) }} />
      )}
      {/* Rubriken står i studiobandet (.sidtopp i globals.css), som på de andra listsidorna. */}
      <section className="sidtopp">
        <div className="container">
          <div className="sechead">
            <div className="eyebrow">Blogg</div>
            <h1>Tips, guider &amp; nyheter</h1>
            <p>Köpguider, idéer och svar på det kunderna frågar oss om.</p>
          </div>
        </div>
      </section>
      <section className="bl-sec">
        <div className="container">
          {posts.length === 0 ? (
            <p className="empty" style={{ textAlign: "center", color: "var(--soft)" }}>
              Inga blogginlägg publicerade än – håll utkik, vi fyller på snart!
            </p>
          ) : (
            <BloggLista kort={bloggKort(posts)} amnen={amnenMedAntal(posts)} />
          )}
        </div>
      </section>
    </div>
  );
}
