// components/programmatic.tsx
// Delade presentations-komponenter för det programmatiska SEO-ramverket
// (Pattern 1–3). All data kommer färdig-löst från lib/seo/programmatic.ts —
// dessa komponenter renderar bara. Återanvänder globala klasser (.container,
// .sec, .eyebrow, .crumbs, .faq, .prodgrid) + .prog-*-klasser i globals.css.
import { Fragment } from "react";
import Image from "next/image";
// Priset skrivs från talet, inte Wix färdiga sträng: "1 319 kr" i stället för
// "1 319,00kr". Samma formatPrice() som produktkort och PDP använder — de
// programmatiska sidorna var sista ytan kvar med det gamla formatet.
import { formatPrice } from "../lib/price-range";
import { jsonLdString } from "../lib/seo";
import type { ResolvedProduct, CrossLink } from "../lib/seo/programmatic";
import { svepRad } from "../lib/seo/grannlankar";
import { kategoriSlug } from "../lib/kategori-slug";
import { KategoriBild } from "./kategori-bild";
import { SHIMMER_BLUR } from "../lib/lqip";
import { NamnText } from "./namn-text";
import { hartNod } from "../lib/hart-nod";

export function ProgSchemas({ schemas }: { schemas: object[] }) {
  return (
    <>
      {schemas.map((s, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(s) }} />
      ))}
    </>
  );
}

export function ProgHero({
  eyebrow,
  crumbs,
  h1,
  intro,
}: {
  eyebrow: string;
  crumbs: { href?: string; label: string }[];
  h1: string;
  /** Brödtext under rubriken. Utelämnas där texten står under produkterna (price-tier-page.tsx). */
  intro?: string[];
}) {
  return hartNod(
    <section className="kat-hero prog-hero">
      <div className="container">
        <nav className="crumbs" aria-label="Brödsmulor">
          {/* Platt, som på kategorisidan. Varje led låg i en egen span, och avdelarens
              regel (.crumbs span) gav dem egen luft: "Hem /   Möbler /". */}
          {crumbs.map((c, i) => (
            <Fragment key={i}>
              {c.href ? <a href={c.href}>{c.label}</a> : <em>{c.label}</em>}
              {i < crumbs.length - 1 && <span>/</span>}
            </Fragment>
          ))}
        </nav>
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="prog-h1">{h1}</h1>
        {intro && intro.length > 0 && (
          <div className="prog-intro">
            {intro.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

const ROLE_CLASS: Record<string, string> = {
  "Budget-val": "prog-badge-budget",
  "Mest för pengarna": "prog-badge-value",
  "Premium-val": "prog-badge-premium",
  "Bra köp": "prog-badge-good",
};

export function ComparisonTable({ products, label }: { products: ResolvedProduct[]; label: string }) {
  return (
    <div className="prog-table-wrap">
      <table className="prog-table">
        <caption className="prog-table-caption">Jämförelse: {label}</caption>
        <thead>
          <tr>
            <th scope="col">Produkt</th>
            <th scope="col">Omdöme</th>
            <th scope="col">Pris</th>
            <th scope="col"></th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.slug}>
              <th scope="row" className="prog-td-name">
                <a href={`/produkt/${p.slug}`}>
                  {p.img && (
                    <span className="prog-td-thumb">
                      <Image src={p.img} alt={p.name} fill sizes="56px" placeholder="blur" blurDataURL={SHIMMER_BLUR} style={{ objectFit: "cover" }} />
                    </span>
                  )}
                  <span><NamnText text={p.name} /></span>
                </a>
              </th>
              <td>
                <span className={`prog-badge ${ROLE_CLASS[p.role] || "prog-badge-good"}`}>{p.role}</span>
              </td>
              <td className="prog-td-price">{p.hasRange ? `Från ${p.priceFromNum ? formatPrice(p.priceFromNum) : p.priceFrom}` : p.priceNum ? formatPrice(p.priceNum) : p.price}</td>
              <td className="prog-td-cta">
                <a className="btn btn-primary prog-buy" href={`/produkt/${p.slug}`}>Köp</a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ProductSection({ p }: { p: ResolvedProduct }) {
  return hartNod(
    <article className="prog-prodsec">
      <a className="prog-prodsec-img" href={`/produkt/${p.slug}`} aria-label={p.name}>
        {p.img && (
          <Image src={p.img} alt={p.name} fill sizes="(max-width:760px) 100vw, 280px" placeholder="blur" blurDataURL={SHIMMER_BLUR} />
        )}
        <span className={`prog-badge ${ROLE_CLASS[p.role] || "prog-badge-good"}`}>{p.role}</span>
      </a>
      <div className="prog-prodsec-body">
        <h3>
          <a href={`/produkt/${p.slug}`}><NamnText text={p.name} /></a>
        </h3>
        <p>{p.paragraph}</p>
        <div className="prog-prodsec-foot">
          <span className="pprice-now">{p.hasRange ? `Från ${p.priceFromNum ? formatPrice(p.priceFromNum) : p.priceFrom}` : p.priceNum ? formatPrice(p.priceNum) : p.price}</span>
          <a className="btn btn-primary prog-buy" href={`/produkt/${p.slug}`}>Köp nu</a>
        </div>
      </div>
    </article>
  );
}

export function ProgFaq({ faqs }: { faqs: { q: string; a: string }[] }) {
  return hartNod(
    <section className="sec prog-faq-sec">
      <div className="container container-narrow">
        <h2 className="prog-h2">Vanliga frågor</h2>
        <div className="faq">
          {faqs.map((f, i) => (
            <details key={i} {...(i === 0 ? { open: true } : {})}>
              <summary>{f.q}</summary>
              <div className="ans">{f.a}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ProgCrossLinks({
  title,
  links,
  blogLinks,
  svepbar,
}: {
  title: string;
  links: CrossLink[];
  blogLinks?: CrossLink[];
  /** Många länkar ritas som en rad i sidled på mobilen (lib/seo/grannlankar.ts). */
  svepbar?: boolean;
}) {
  if (links.length === 0 && (!blogLinks || blogLinks.length === 0)) return null;
  // Bild på alla knappar eller ingen: se lib/kategori-slug.ts.
  const bilder = links.every((l) => kategoriSlug(l.href));
  return hartNod(
    <section className="sec prog-links-sec">
      <div className="container">
        <h2 className="prog-h2">{title}</h2>
        <div className={svepbar && svepRad(links.length) ? "prog-links prog-links-svep" : "prog-links"}>
          {links.map((l, i) => (
            <a key={`l${i}`} className={bilder ? "prog-link-chip prog-link-bild" : "prog-link-chip"} href={l.href}>
              {bilder && <KategoriBild slug={kategoriSlug(l.href)!} klass="chip-bild" />}
              {l.label}
            </a>
          ))}
        </div>
        {blogLinks && blogLinks.length > 0 && (
          <div className="prog-bloglinks">
            <span className="prog-bloglinks-label">Läs mer på bloggen:</span>
            {blogLinks.map((l, i) => (
              <a key={`b${i}`} href={l.href}>
                {l.label}
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
