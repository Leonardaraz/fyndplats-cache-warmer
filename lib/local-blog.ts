import { promises as fs } from "fs";
import path from "path";

export type LocalPost = {
  title: string;
  /** Kort SERP-titel (≤ ~48 tecken så " | Fyndplats"-suffixet ryms under 60).
      Synliga rubriken (title) förblir orörd — bara <title>-taggen använder denna. */
  seoTitle?: string;
  slug: string;
  excerpt: string;
  date: string;             // ISO datum (YYYY-MM-DD eller full ISO)
  /** Dagen texten senast skrevs om (frontmatter `updated_date`). Sätts bara
      när innehållet faktiskt ändrats: sidan visar då "Uppdaterad …", och
      dateModified och sitemapens lastmod följer med. */
  updated?: string;
  cover: string;            // tom om bild saknas
  alt: string;
  /** Varan på omslagets foto, när den säljs i butiken: "På bilden: …" under bilden. */
  bildvara?: { url: string; namn: string };
  /** Kategorin rutan sist i inlägget leder till, när den inte ska räknas ut ur
      länkarna (huvudkategori i lib/seo/blog-link-index.ts). "alla" = butiken. */
  butikskategori?: string;
  contentHtml: string;      // renderad markdown → HTML
  contentText: string;      // platt fallback för sökindex etc.
  primaryKeyword?: string;
  category?: string;
  faq?: { q: string; a: string }[];   // utvunna ur "## Vanliga frågor" → FAQPage-schema
  products?: { name: string; image: string; url: string }[];   // produkt-embeds → ItemList-schema
};

const CONTENT_DIR = path.join(process.cwd(), "content", "blog");

// Enkel YAML-frontmatter-parser. Vi behöver bara stödja det format våra inlägg
// faktiskt använder (key: value, key: "value", och listor under en key).
// Att dra in js-yaml för 100 rader markdown är overkill.
function parseFrontmatter(raw: string): { data: Record<string, unknown>; body: string } {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) return { data: {}, body: raw };
  const [, fm, body] = m;
  const data: Record<string, unknown> = {};
  let currentListKey: string | null = null;
  let currentList: string[] = [];
  for (const line of fm.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const listItem = line.match(/^\s+-\s+(.*)$/);
    if (listItem && currentListKey) {
      currentList.push(stripQuotes(listItem[1].trim()));
      continue;
    }
    if (currentListKey) {
      data[currentListKey] = currentList;
      currentListKey = null;
      currentList = [];
    }
    const kv = line.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
    if (!kv) continue;
    const [, key, valRaw] = kv;
    if (valRaw === "") {
      currentListKey = key;
      currentList = [];
      continue;
    }
    data[key] = stripQuotes(valRaw.trim());
  }
  if (currentListKey) data[currentListKey] = currentList;
  return { data, body };
}

function stripQuotes(s: string): string {
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

// Minimal markdown → HTML. Stödjer: H2/H3, blockquotes, ul/ol, paragrafer,
// **bold**, *italic*, [text](url), --- som separator, enkla tabeller och
// produktbilder (en ensam, eller flera på rad utan tomrad emellan → ett
// rutnät). Vi droppar H1 eftersom sidan redan ritar titeln.
//
// Rubrikerna får ankare, så att innehållsförteckningen (rubriker nedan) kan
// länka dit. Frågorna under "## Vanliga frågor" blir hopfällda (<details>):
// texten finns kvar i sidan, vilket Google kräver för FAQPage.
function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Det som hör ihop bryts inte: "20–32 cm" delades på tre rader i en smal
// tabell på telefonen, och ett tankstreck kunde börja en rad (2026-12-26).
const ENHET = "(?:kvm|m²|m³|mm|cm|km|m|kg|g|kWh|kW|W|V|Ah|liter|l|kr|kronor|år|dagar|minuter|timmar|januari|februari|mars|april|maj|juni|juli|augusti|september|oktober|november|december)(?![\\p{L}\\p{N}])";
const TAL = "\\d+(?:[ \u00a0]\\d{3})*(?:,\\d+)?";
const SPANN = new RegExp(`${TAL}–${TAL}(?:[ \u00a0]${ENHET})?`, "gu");
const TAL_ENHET = new RegExp(`(\\d) (?=${ENHET})`, "gu");
function halliHop(s: string): string {
  return s
    .replace(/ – /g, "\u00a0– ")
    .replace(/(\d) × (?=\d)/g, "$1\u00a0×\u00a0")
    .replace(TAL_ENHET, "$1\u00a0")
    .replace(SPANN, (m) => `<span class="nb">${m}</span>`);
}

function renderInline(s: string): string {
  let out = halliHop(escapeHtml(s));
  // Länkar — gör först så att bold/italic inte korrumperar markdown-syntaxen.
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text: string, href: string) => {
    const safeHref = href.replace(/"/g, "&quot;");
    return `<a href="${safeHref}">${text}</a>`;
  });
  // Bold före italic (annars äter italic-regeln upp **).
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  return out;
}

// Block-level produktbild: standalone-rad med
//   [![alt](image-url)](product-url "valfri caption")
// renderas som <figure> med länkad <img> + valfri caption. Används av blogg-
// inläggen för att länka in produktbilder från Wix CDN.
//
// En rå Wix-adress är originalet, ofta flera tusen punkter brett. Den hämtas i
// kvadrat (rutans form) i två bredder, och webbläsaren väljer efter rutan: en
// ensam bild är 440 px på datorn, en i rad 232 px (app/blogg/blogg.css). Förut
// fick alla 640 px, för mycket i raderna och för lite ensam på en skarp skärm.
// Skärpningen (usm) är Wix egen, som i lib/wix-crop.ts. Andra adresser och
// redan transformerade (/v1/) lämnas som de är.
const RUTOR = [480, 960];
function bildkalla(url: string, iRad: boolean): string {
  if (!/^https?:\/\/static\.wixstatic\.com\/media\//.test(url) || url.includes("/v1/")) return `src="${escapeHtml(url)}"`;
  const i = (w: number) => `${escapeHtml(url.replace(/\/+$/, ""))}/v1/fill/w_${w},h_${w},al_c,q_75,usm_0.66_1.00_0.01/img.webp`;
  const sizes = iRad ? "(max-width:600px) 46vw, 232px" : "(max-width:600px) calc(100vw - 32px), 440px";
  return `src="${i(RUTOR[1])}" srcset="${RUTOR.map((w) => `${i(w)} ${w}w`).join(", ")}" sizes="${sizes}"`;
}

const PRODUKTBILD = /^\[!\[([^\]]*)\]\(([^)]+)\)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/;

function renderProductImage(line: string, iRad: boolean): string {
  const [, alt, src, href, caption] = line.match(PRODUKTBILD)!;
  const safeHref = escapeHtml(href);
  const cap = caption ? `<figcaption><a href="${safeHref}">${halliHop(escapeHtml(caption)).replace(/<[^>]+>/g, "").replace(/ →$/, "\u00a0→")}</a></figcaption>` : "";
  return `<figure class="blog-product-img"><a href="${safeHref}"><img ${bildkalla(src, iRad)} alt="${escapeHtml(alt)}" loading="lazy" decoding="async" /></a>${cap}</figure>`;
}

// Tabell: rader som börjar med "|", andra raden är avgränsaren (|---|---|).
// Första raden blir rubrik. Cellerna renderas inline (länkar, fetstil).
function tabellCeller(rad: string): string[] {
  return rad.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

function renderTabell(rader: string[]): string {
  const [huvud, , ...kropp] = rader;
  const th = tabellCeller(huvud).map((c) => `<th scope="col">${renderInline(c)}</th>`).join("");
  const tr = kropp.map((r) => `<tr>${tabellCeller(r).map((c) => `<td>${renderInline(c)}</td>`).join("")}</tr>`).join("");
  return `<div class="blog-tabell"><table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}

/** Rubrikens ankare: bara a–z, siffror och bindestreck ("Så väljer du" → "sa-valjer-du"). */
function ankare(rubrik: string): string {
  return rubrik
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .toLowerCase()
    .replace(/[åä]/g, "a")
    .replace(/ö/g, "o")
    .normalize("NFD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "del";
}

/** Mellanrubrikerna i en renderad text, i ordning: innehållsförteckningen. */
export function rubriker(html: string): { id: string; text: string }[] {
  return [...html.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)].map((m) => ({
    id: m[1],
    text: m[2].replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"),
  }));
}

export function renderMarkdown(md: string): string {
  const lines = md.split(/\r?\n/);
  const out: string[] = [];
  const tagna = new Map<string, number>();
  const eget = (rubrik: string) => {
    const bas = ankare(rubrik);
    const n = (tagna.get(bas) || 0) + 1;
    tagna.set(bas, n);
    return n === 1 ? bas : `${bas}-${n}`;
  };
  // Frågedelen: "nej" utanför den, "dags" efter dess rubrik, "oppen" när en
  // fråga står öppen och ska stängas före nästa fråga, rubrik eller slutet.
  let fragor: "nej" | "dags" | "oppen" = "nej";
  const stangFragor = () => {
    if (fragor === "oppen") out.push("</div></details>", "</div>");
    fragor = "nej";
  };
  let i = 0;
  let paraBuf: string[] = [];
  let bqBuf: string[] = [];
  let ulBuf: string[] = [];
  let olBuf: string[] = [];

  const flushPara = () => {
    if (paraBuf.length) {
      out.push(`<p>${renderInline(paraBuf.join(" "))}</p>`);
      paraBuf = [];
    }
  };
  const flushBq = () => {
    if (bqBuf.length) {
      // En rubrikrad i en citatruta ("> ### Vårt löfte") blir fet text. Förr
      // skrevs den ut med tecknen kvar: "### Vårt EU-löfte" stod så i
      // tullinlägget från 30 juni till 10 november 2026.
      const rad = (l: string) => {
        const rubrik = l.match(/^#{1,6}\s+(.*)$/);
        return rubrik ? `<p><strong>${renderInline(rubrik[1])}</strong></p>` : `<p>${renderInline(l)}</p>`;
      };
      out.push(`<blockquote>${bqBuf.map(rad).join("")}</blockquote>`);
      bqBuf = [];
    }
  };
  const flushUl = () => {
    if (ulBuf.length) {
      out.push(`<ul>${ulBuf.map((l) => `<li>${renderInline(l)}</li>`).join("")}</ul>`);
      ulBuf = [];
    }
  };
  const flushOl = () => {
    if (olBuf.length) {
      out.push(`<ol>${olBuf.map((l) => `<li>${renderInline(l)}</li>`).join("")}</ol>`);
      olBuf = [];
    }
  };
  const flushAll = () => {
    flushPara();
    flushBq();
    flushUl();
    flushOl();
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      flushAll();
      i++;
      continue;
    }

    // Hoppa över trailing "JSON-LD" sektion + dess kodblock — vi genererar schema
    // ur frontmatter istället. Allt från en horizontal rule och ner ignoreras
    // eftersom det bara är trailing meta i våra utkast.
    if (/^---\s*$/.test(trimmed)) {
      flushAll();
      break;
    }

    // Produktbild på egen rad: [![alt](img)](href "caption"). Flera direkt
    // efter varandra (utan tomrad) blir en rad med kort, så en jämförelse av
    // tre modeller inte blir tre helsidesbilder i följd.
    if (PRODUKTBILD.test(trimmed)) {
      flushAll();
      const rad = [trimmed];
      while (i + 1 < lines.length && PRODUKTBILD.test(lines[i + 1].trim())) rad.push(lines[++i].trim());
      const bilder = rad.map((r) => renderProductImage(r, rad.length > 1)).join("");
      out.push(rad.length > 1 ? `<div class="blog-produktrad">${bilder}</div>` : bilder);
      i++;
      continue;
    }

    // Tabell: minst rubrikrad + avgränsare.
    if (trimmed.startsWith("|") && i + 1 < lines.length && /^\|?\s*:?-{3,}/.test(lines[i + 1].trim())) {
      flushAll();
      const rader: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rader.push(lines[i]);
        i++;
      }
      out.push(renderTabell(rader));
      continue;
    }

    // H1 droppas — sidan ritar titeln.
    if (/^#\s+/.test(trimmed)) {
      flushAll();
      i++;
      continue;
    }

    const h2 = trimmed.match(/^##\s+(.*)$/);
    if (h2) {
      flushAll();
      stangFragor();
      out.push(`<h2 id="${eget(h2[1])}">${renderInline(h2[1])}</h2>`);
      if (/vanliga frågor/i.test(h2[1])) fragor = "dags";
      i++;
      continue;
    }

    const h3 = trimmed.match(/^###\s+(.*)$/);
    if (h3) {
      flushAll();
      if (fragor === "nej") {
        out.push(`<h3 id="${eget(h3[1])}">${renderInline(h3[1])}</h3>`);
      } else {
        out.push(fragor === "oppen" ? "</div></details>" : '<div class="faq">');
        out.push(`<details id="${eget(h3[1])}"><summary>${renderInline(h3[1])}</summary><div class="ans">`);
        fragor = "oppen";
      }
      i++;
      continue;
    }

    const bq = trimmed.match(/^>\s*(.*)$/);
    if (bq) {
      flushPara();
      flushUl();
      flushOl();
      bqBuf.push(bq[1]);
      i++;
      continue;
    } else {
      flushBq();
    }

    const ul = trimmed.match(/^[-*]\s+(.*)$/);
    if (ul) {
      flushPara();
      flushOl();
      ulBuf.push(ul[1]);
      i++;
      continue;
    } else {
      flushUl();
    }

    const ol = trimmed.match(/^\d+\.\s+(.*)$/);
    if (ol) {
      flushPara();
      flushUl();
      olBuf.push(ol[1]);
      i++;
      continue;
    } else {
      flushOl();
    }

    paraBuf.push(trimmed);
    i++;
  }
  flushAll();
  stangFragor();
  return out.join("\n");
}

// Strippar HTML-taggar för enkel platt text (sökindex etc.).
function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

// Härled excerpt från första riktiga paragrafen om ingen finns i frontmatter.
function deriveExcerpt(md: string): string {
  for (const line of md.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    if (/^#/.test(t)) continue;
    if (/^[-*>]/.test(t)) continue;
    return t.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").slice(0, 240);
  }
  return "";
}

// Plocka FAQ-par ur en "## Vanliga frågor"-sektion (### Fråga → följande stycke)
// för FAQPage-schema. Markdown-länkar/betoning strippas till ren text.
function faqPlain(s: string): string {
  return s
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1$2")
    .trim();
}
function extractFaq(md: string): { q: string; a: string }[] {
  const faq: { q: string; a: string }[] = [];
  let inFaq = false;
  let q: string | null = null;
  let aLines: string[] = [];
  const flush = () => {
    if (q && aLines.length) faq.push({ q: faqPlain(q), a: faqPlain(aLines.join(" ")) });
    q = null;
    aLines = [];
  };
  for (const raw of md.split(/\r?\n/)) {
    const t = raw.trim();
    // Stanna vid horizontal rule — precis som renderMarkdown. Allt efter "---"
    // renderas ALDRIG synligt, så utan detta stopp läckte dold text in i
    // FAQPage-markupen (bryter Googles paritetskrav synligt ↔ schema).
    if (/^---\s*$/.test(t)) break;
    const h2 = t.match(/^##\s+(.*)$/);
    if (h2) {
      flush();
      inFaq = /vanliga frågor/i.test(h2[1]);
      continue;
    }
    if (!inFaq) continue;
    const h3 = t.match(/^###\s+(.*)$/);
    if (h3) {
      flush();
      q = h3[1];
      continue;
    }
    if (q && t) aLines.push(t);
  }
  flush();
  return faq;
}

// Plocka produkt-embeds (alt=namn, bild, href) → ItemList-schema. Samma rad-mönster
// som renderProductImage. Dedupar på url.
//
// Bara länkar till /produkt/ räknas. Samma radform bär även bilder som inte är
// produkter, till exempel köpguidens måttbild som länkar till kategorin
// (2026-10-14), och de hör inte hemma i en lista över produkter.
//
// En produkt kan förekomma flera gånger: i ett produktkort, vars alt är
// produktens namn, och i miljöbilder, vars alt beskriver vad bilden visar
// ("Samma bäddfåtölj utfälld till säng, med en kvinna som sover …"). Listan
// ska bära produktens namn och bild, så förekomsten med kortast alt-text
// vinner, och listan följer de förekomsternas ordning. Ett inlägg där varje
// produkt förekommer en gång får samma lista som förut.
export function extractProducts(md: string): { name: string; image: string; url: string }[] {
  const basta = new Map<string, { name: string; image: string; url: string; plats: number }>();
  let plats = 0;
  for (const raw of md.split(/\r?\n/)) {
    const m = raw.trim().match(/^\[!\[([^\]]*)\]\(([^)]+)\)\]\(([^\s)]+)(?:\s+"[^"]*")?\)$/);
    if (!m) continue;
    const [, alt, image, url] = m;
    if (!url.startsWith("/produkt/")) continue;
    const name = alt.trim();
    const tidigare = basta.get(url);
    if (!tidigare || name.length < tidigare.name.length) {
      basta.set(url, { name, image: image.trim(), url, plats });
    }
    plats++;
  }
  return [...basta.values()]
    .sort((a, b) => a.plats - b.plats)
    .map(({ name, image, url }) => ({ name, image, url }));
}

let cache: Promise<LocalPost[]> | null = null;

export function getLocalPosts(): Promise<LocalPost[]> {
  // I dev (NODE_ENV !== "production") läser vi alltid om — annars håller
  // modul-cachen kvar gamla .md-innehåll genom Fast Refresh och vi ser inte
  // ändringar i innehåll/frontmatter förrän servern startas om manuellt.
  if (process.env.NODE_ENV !== "production") return readAllPosts();
  if (!cache) cache = readAllPosts();
  return cache;
}

async function readAllPosts(): Promise<LocalPost[]> {
  let files: string[] = [];
  try {
    files = await fs.readdir(CONTENT_DIR);
  } catch {
    return [];
  }
  const posts: LocalPost[] = [];
  for (const f of files) {
    if (!f.endsWith(".md")) continue;
    const full = path.join(CONTENT_DIR, f);
    let raw: string;
    try {
      raw = await fs.readFile(full, "utf8");
    } catch {
      continue;
    }
    const { data, body } = parseFrontmatter(raw);
    const slug = String(data.slug || f.replace(/\.md$/, ""));
    const title = String(data.title || slug);
    const contentHtml = renderMarkdown(body);
    const contentText = stripHtml(contentHtml);
    const excerpt = String(data.meta_description || deriveExcerpt(body));
    const date = String(data.publish_date || data.publish_date_suggestion || "");
    posts.push({
      title,
      seoTitle: data.seo_title ? String(data.seo_title) : undefined,
      slug,
      excerpt,
      date,
      updated: data.updated_date ? String(data.updated_date) : undefined,
      cover: String(data.cover || ""),
      // `cover_alt` accepteras jämsides med `alt`: tio inlägg skrevs med det
      // namnet, och eftersom parsern bara läste `alt` föll deras omsorgsfullt
      // skrivna alt-texter bort utan att något syntes. Fallbacken till titeln
      // dolde felet — hjältebilden fick hela rubriken uppläst i stället för en
      // beskrivning av vad som faktiskt syns. (Hittat 2026-08-23.)
      alt: String(data.alt || data.cover_alt || title),
      butikskategori: data.butikskategori ? String(data.butikskategori) : undefined,
      bildvara: data.cover_vara && data.cover_varunamn ? { url: String(data.cover_vara), namn: String(data.cover_varunamn) } : undefined,
      contentHtml,
      contentText,
      primaryKeyword: data.primary_keyword ? String(data.primary_keyword) : undefined,
      category: data.category ? String(data.category) : undefined,
      faq: extractFaq(body),
      products: extractProducts(body),
    });
  }
  posts.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return posts;
}

export async function getLocalPost(slug: string): Promise<LocalPost | null> {
  const all = await getLocalPosts();
  return all.find((p) => p.slug === slug) || null;
}
