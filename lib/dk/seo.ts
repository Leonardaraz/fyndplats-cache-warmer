// Metadata och strukturerad data för den danska butiken. Ren modul.

import type { Metadata } from "next";
import { bildIStorlek } from "./billede.ts";
import { absolut, bolag, DK } from "./butik.ts";
import type { Indlaeg } from "./blog.ts";
import { variantPris, type Bild, type Prisrad, type Vararad } from "./katalog.ts";
import { sprak } from "./hreflang-karta.ts";
import { tillatelser, type Lage } from "./lage.ts";

type Schema = Record<string, unknown>;
type Robots = Exclude<Metadata["robots"], string | null | undefined>;

/** `vis` är falskt för en sida som inte ska in i Google även när butiken är öppen. */
export function robots(lage: Lage, vis = true): Robots {
  if (!tillatelser(lage).google) return { index: false, follow: false };
  return vis ? { index: true, follow: true, "max-image-preview": "large" } : { index: false, follow: true };
}

export function sideMeta(s: { sti: string; titel: string; beskrivelse: string; lage: Lage; vis?: boolean; bild?: Bild; helTitel?: boolean; /** Samma sida i den svenska butiken. */ svensk?: string }): Metadata {
  return {
    title: s.helTitel ? { absolute: s.titel } : s.titel,
    description: s.beskrivelse,
    alternates: { canonical: absolut(s.sti), ...(s.lage === "oppen" && s.svensk ? { languages: sprak(s.svensk, s.sti) } : {}) },
    robots: robots(s.lage, s.vis ?? true),
    openGraph: {
      type: "website",
      locale: "da_DK",
      siteName: "Fyndplats",
      url: absolut(s.sti),
      title: s.titel,
      description: s.beskrivelse,
      images: [s.bild ? { url: bildIStorlek(s.bild, 1200), alt: s.titel } : { url: absolut("/dk/deling.png"), width: 1200, height: 630, alt: "Fyndplats" }],
    },
  };
}

export function broedkrummer(led: { navn: string; sti?: string }[]): Schema {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ navn: "Forside", sti: "/" }, ...led].map((l, i) => ({ "@type": "ListItem", position: i + 1, name: l.navn, ...(l.sti ? { item: absolut(l.sti) } : {}) })),
  };
}

export function artikelSchema(p: Indlaeg): Schema {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: p.overskrift,
    description: p.beskrivelse,
    image: p.billede ? bildIStorlek(p.billede, 1200) : absolut("/dk/deling.png"),
    author: { "@type": "Organization", name: "Fyndplats" },
    publisher: { "@type": "Organization", name: "Fyndplats", logo: { "@type": "ImageObject", url: absolut("/logo.svg") } },
    datePublished: p.dato,
    inLanguage: "da-DK",
    mainEntityOfPage: absolut(`/blog/${p.slug}`),
  };
}

export function sporgsmaalSchema(fragor: [string, string][]): Schema {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: fragor.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
}

function tilbud(pris: number, lager: number, url: string, returdage: number): Schema {
  return {
    "@type": "Offer",
    url,
    price: pris.toFixed(2),
    priceCurrency: DK.valuta,
    availability: `https://schema.org/${lager > 0 ? "InStock" : "OutOfStock"}`,
    itemCondition: "https://schema.org/NewCondition",
    seller: { "@id": absolut("/#organization") },
    shippingDetails: {
      "@type": "OfferShippingDetails",
      shippingRate: { "@type": "MonetaryAmount", value: "0", currency: DK.valuta },
      shippingDestination: { "@type": "DefinedRegion", addressCountry: DK.kod },
    },
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: DK.kod,
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: returdage,
      returnMethod: "https://schema.org/ReturnByMail",
      returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
    },
  };
}

/** Varan för Google. Erbjudandet finns bara när butiken säljer på riktigt. */
export function vareSchema(v: Vararad, p: Prisrad | undefined, s: { lage: Lage; returdage: number }): Schema {
  const url = absolut(`/produkt/${v.adress}`);
  const bas = {
    "@context": "https://schema.org",
    name: v.namn,
    description: v.beskrivning,
    url,
    brand: { "@type": "Brand", name: "Fyndplats" },
  };
  const billeder = v.bilder.slice(0, 6).map((b) => bildIStorlek(b, 1200));
  const erbjudande = (id: string) => {
    if (s.lage !== "oppen") return {};
    const { pris, lager } = variantPris(p, id);
    return pris === null ? {} : { offers: tilbud(pris, lager, url, s.returdage) };
  };
  if (v.val.length === 0) return { ...bas, "@type": "Product", sku: v.varianter[0].id, image: billeder, ...erbjudande(v.varianter[0].id) };
  return {
    ...bas,
    "@type": "ProductGroup",
    productGroupID: v._id,
    image: billeder,
    variesBy: v.val.map((x) => x.namn),
    hasVariant: v.varianter.map((x) => ({
      "@type": "Product",
      sku: x.id,
      name: `${v.namn}, ${x.val.join(", ")}`,
      image: bildIStorlek(v.bilder[x.bild ?? 0] ?? v.bilder[0], 1200),
      ...erbjudande(x.id),
    })),
  };
}

export function virksomhed(): Schema[] {
  const b = bolag();
  return [
    {
      "@context": "https://schema.org",
      "@type": ["Organization", "OnlineStore"],
      "@id": absolut("/#organization"),
      name: "Fyndplats",
      legalName: b.namn,
      url: absolut("/"),
      logo: absolut("/logo.svg"),
      email: b.mejl,
      telephone: b.telefon.replace(/ /g, ""),
      vatID: b.momsnrILandet ?? b.momsnr,
      ...(b.adress
        ? { address: { "@type": "PostalAddress", streetAddress: b.adress.gata, postalCode: b.adress.postnr, addressLocality: b.adress.ort, addressCountry: b.adress.landkod } }
        : {}),
      areaServed: { "@type": "Country", name: "Danmark" },
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": absolut("/#website"),
      url: absolut("/"),
      name: "Fyndplats",
      inLanguage: DK.locale,
      publisher: { "@id": absolut("/#organization") },
    },
  ];
}
