// Det sökmotorer, AI-tjänster och jämförelsesajter läser: robots, sidkartan, llms.txt,
// flödena och hreflang-kartan. Ren modul.
//
// ☠️ I läget stängd säger inget av det något om butiken. I läget visning syns sidorna,
// men ingenting erbjuds till försäljning: flödena och hreflang väntar tills den öppnar.

import { filmForGoogle, filmrad } from "../feed/google-film.ts";
import { flodesattribut, krockandeGrupper, variantOptioner, variantOptionXml } from "../google-variant-option.ts";
import { bildIStorlek } from "./billede.ts";
import { absolut, bolag, DK } from "./butik.ts";
import { MINST_FOR_GOOGLE, variantPris, visasForGoogle, type Katalog, type Vararad, type Variant } from "./katalog.ts";
import { tillatelser, type Installningar, type Lage } from "./lage.ts";
import { graenser, stiAf } from "./prissider.ts";
import { returOpsummering } from "./retur.ts";
import { tilbud } from "./tilbud.ts";

type Butik = Pick<Katalog, "varor" | "priser" | "kort" | "kategorier" | "avdelningar" | "listor">;

export const INFOSIDER = ["/kundeservice", "/levering", "/returnering", "/reklamation", "/fortryd-aftale", "/om-os", "/handelsbetingelser", "/privatlivspolitik", "/cookies"];
/**
 * Kun det, en robot aldrig behøver. ☠️ Luk aldrig /feed/: så henter Google Shopping ikke
 * varelisten. Og aldrig hele /api/: listerne ligger der. Kurven, kassen, søgningen og de andre
 * sider, der ikke må vises, siger det selv (noindex), og det ser robotten kun, når den må læse siden.
 */
const IKKE_FOR_ROBOTTER = ["/api/konto/", "/api/kasse/"];

/** `null`: Wix svarede ikke. Så gælder den åbne: siderne i en lukket butik siger selv noindex. */
export function robotsTxt(lage: Lage | null): string {
  if (lage && !tillatelser(lage).google) return "User-agent: *\nDisallow: /\n";
  return ["User-agent: *", ...IKKE_FOR_ROBOTTER.map((s) => `Disallow: ${s}`), "", `Sitemap: ${absolut("/sitemap.xml")}`, ""].join("\n");
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

interface Side {
  sti: string;
  billede?: string;
  dato?: string;
}
/** Alle sider, søgemaskinerne må finde. Tom, når butikken er stængt. */
export function sider(b: Butik, lage: Lage, guider: { slug: string; dato: string }[] = [], fund = 0): Side[] {
  if (!tillatelser(lage).google) return [];
  return [
    { sti: "/" },
    { sti: "/kategorier" },
    ...[...b.listor].filter(([, l]) => visasForGoogle(l)).map(([id]) => ({ sti: `/kategori/${id}` })),
    ...[...b.listor].flatMap(([id, l]) => { const g = graenser(l).at(-1); return g ? [{ sti: `/kategori/${id}/${stiAf(g)}` }] : []; }),
    ...[...b.kort.values()].map((k) => ({ sti: `/produkt/${k.adress}`, ...(k.bild ? { billede: bildIStorlek(k.bild, 1200) } : {}) })),
    ...(visasForGoogle(tilbud(b.kort.values())) ? [{ sti: "/tilbud" }] : []),
    ...(fund >= MINST_FOR_GOOGLE ? [{ sti: "/dagens-fund" }] : []),
    ...(guider.length ? [{ sti: "/blog" }, ...guider.map((g) => ({ sti: `/blog/${g.slug}`, dato: g.dato }))] : []),
    ...INFOSIDER.map((sti) => ({ sti })),
  ];
}

export function sidkort(...a: Parameters<typeof sider>): string {
  const rader = sider(...a).map(({ sti, billede, dato }) => `<url><loc>${xml(absolut(sti))}</loc>${dato ? `<lastmod>${dato}</lastmod>` : ""}${billede ? `<image:image><image:loc>${xml(billede)}</image:loc></image:image>` : ""}</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${rader.join("\n")}\n</urlset>\n`;
}

export type Flodesnavn = "google" | "pricerunner" | "gowish";
/** Googles navn på valgene. Et andet valg (antal, tykkelse) bliver størrelsen, som i den svenske liste. */
const AXLER: Record<string, string> = { farve: "color", mål: "size", størrelse: "size", længde: "size", materiale: "material", mønster: "pattern" };
/** Google tager film på 6–240 sekunder. 0: længden er ukendt. */
const filmLaengde = (sek: number): boolean => sek === 0 || (sek >= 6 && sek <= 240);

/** Varens film i den største udgave, Google tager. Filmen viser kun én farve, så en vare i flere farver sendes uden. */
function filmTilGoogle(v: Vararad): string {
  if (!v.film || !filmLaengde(v.film.sek) || v.val.some((a) => /farve/i.test(a.namn) && a.varden.length > 1)) return "";
  return filmrad(filmForGoogle([{ video: { files: v.film.filer.map((f) => ({ url: f.url, width: f.b, height: f.h })) } }]));
}

/**
 * Google Shoppings format. PriceRunner och GoWish läser samma, men bara varor i lager.
 * Googles egen kategori (google_product_category) sendes ikke: så vælger Google den selv ud fra
 * navnet, og en grov kategori fra os ville gå forud for det valg.
 */
export function flode(b: Butik, lage: Lage, navn: Flodesnavn): string | null {
  if (lage !== "oppen") return null;
  const poster: string[] = [];
  // Kortene og varernes rækker læses hver for sig, så en vare, der kommer til eller fjernes
  // imens, kan mangle. Et halvt flød sendes aldrig: så hellere en fejl, for Google beholder det forrige.
  const mangler = [...b.kort.keys()].filter((id) => !b.varor.has(id)).length;
  if (mangler > 3 && mangler > b.kort.size * 0.01) throw new Error(`Flødet mangler ${mangler} af ${b.kort.size} varer.`);
  for (const kort of b.kort.values()) {
    const v = b.varor.get(kort.id);
    if (!v) continue;
    const kategori = b.kategorier.get(v.kategori);
    const afdeling = kategori?.avdelning ? b.kategorier.get(kategori.avdelning) : undefined;
    const flereVarianter = v.varianter.length > 1;
    const valg = (x: Variant, navngiv: (s: string) => string) => v.val.map((a, i) => ({ option: navngiv(a.namn), choice: x.val[i] ?? "" })).filter((y) => y.choice);
    const tilGoogle = (namn: string) => AXLER[namn.toLowerCase()] ?? namn;
    const ens = krockandeGrupper(v.varianter.map((x) => ({ grupp: v._id, val: valg(x, tilGoogle) }))).size > 0;
    const film = navn === "google" ? filmTilGoogle(v) : "";
    for (const x of v.varianter) {
      const { pris, lager, foer } = variantPris(b.priser.get(v._id), x.id);
      if (pris === null || (navn !== "google" && lager === 0)) continue;
      const billede = v.bilder[x.bild ?? 0] ?? v.bilder[0];
      const flere = v.bilder.filter((y) => y.id !== billede.id).slice(0, 8);
      const felter: [string, string][] = [
        ["id", x.id],
        ["title", [v.namn, ...x.val].filter(Boolean).join(", ").slice(0, 150)],
        ["description", v.beskrivning],
        ["link", absolut(`/produkt/${v.adress}${flereVarianter ? `?variant=${x.id}` : ""}`)],
        ["image_link", bildIStorlek(billede, 1200)],
        ...flere.map((y): [string, string] => ["additional_image_link", bildIStorlek(y, 1200)]),
        ...(foer && navn === "google"
          ? ([["price", `${foer.toFixed(2)} ${DK.valuta}`], ["sale_price", `${pris.toFixed(2)} ${DK.valuta}`]] as [string, string][])
          : ([["price", `${pris.toFixed(2)} ${DK.valuta}`]] as [string, string][])),
        ["availability", lager > 0 ? "in_stock" : "out_of_stock"],
        ["condition", "new"],
        ["brand", "Fyndplats"],
        ["identifier_exists", "no"],
        ["product_type", [afdeling?.namn, kategori?.namn].filter(Boolean).join(" > ")],
        ...(flereVarianter ? ([["item_group_id", v._id]] as [string, string][]) : []),
        ...Object.entries(flodesattribut(valg(x, tilGoogle), ens)),
        ...(v.paket?.kg ? ([["shipping_weight", `${v.paket.kg} kg`]] as [string, string][]) : []),
      ];
      const egne = navn === "google" ? variantOptionXml(v.namn, variantOptioner(valg(x, (s) => s)), flereVarianter, xml) + film : "";
      poster.push(
        `<item>\n${felter.map(([k, t]) => `  <g:${k}>${xml(t)}</g:${k}>`).join("\n")}${egne}\n  <g:shipping>\n    <g:country>${DK.kod}</g:country>\n    <g:price>0.00 ${DK.valuta}</g:price>\n  </g:shipping>\n</item>`,
      );
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n<channel>\n<title>Fyndplats</title>\n<link>${absolut("/")}</link>\n<description>Fyndplats, varer til hjem og have</description>\n${poster.join("\n")}\n</channel>\n</rss>\n`;
}

export function llmsTxt(b: Butik, inst: Installningar): string {
  if (!tillatelser(inst.lage).google) return "";
  const c = bolag();
  const link = (navn: string, sti: string, mer = "") => `- [${navn}](${absolut(sti)})${mer ? `: ${mer}` : ""}`;
  return [
    "# Fyndplats",
    "",
    "> Dansk webshop med møbler, havemøbler, drivhuse, højbede og udstyr til hjemmet, kæledyr og fritid. Priserne er i danske kroner med moms, og leveringen er gratis.",
    "",
    `- Levering i Danmark: gratis, normalt ${inst.leveranstid}. Ikke til Bornholm, Grønland og Færøerne.`,
    `- Returnering: ${returOpsummering(inst.returdage)} Kunden betaler returfragten.`,
    "- Reklamationsret: 2 år.",
    `- Sælger: ${c.namn}, ${c.registrering}, ${c.moms}. Kontakt: ${c.mejl}.`,
    ...(inst.lage === "visning" ? [`- Butikken åbner ${inst.oppnar}. Man kan ikke købe endnu.`] : []),
    "",
    ...b.avdelningar.flatMap((a) => {
      const kategorier = a.kategorier.filter((k) => (b.listor.get(k._id)?.length ?? 0) > 0);
      return kategorier.length ? [`## ${a.namn}`, "", ...kategorier.map((k) => link(k.namn, `/kategori/${k._id}`, k.beskrivning)), ""] : [];
    }),
    "## Hjælp",
    "",
    link("Kundeservice", "/kundeservice"),
    link("Levering", "/levering"),
    link("Fortrydelse og returnering", "/returnering"),
    link("Handelsbetingelser", "/handelsbetingelser"),
    "",
  ].join("\n");
}
