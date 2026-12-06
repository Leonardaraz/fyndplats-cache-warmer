#!/usr/bin/env node
// Listar katalogens PNG-original som är helt täckande och skriver listan till
// lib/png-tackande.ts. Produktbildernas laddare (lib/hjalte-loader.ts) hämtar
// bara de bilderna som JPEG.
//
// VARFÖR (mätt 2026-12-06). Wix gör ett PNG-original till FÖRLUSTFRI WebP
// oavsett q_: 438 kB i snitt i telefonens storlek (1084 px, tolv slumpade
// PNG), som mest 992 kB, mot 52 kB för ett JPEG-original. Som JPEG q85 blir
// samma bild 147 kB i snitt, med samma återgivning som resten av katalogen
// (40,4 dB mot 39,6 dB). Det finns ingen parameter som ger förlustbehäftad
// WebP ur en PNG (prövat: lg_0, enc_webp, q_60/q_90 m.fl.).
//
// ☠️ VARFÖR EN LISTA OCH INTE ALLA PNG. Wix gör genomskinliga pixlar SVARTA i
// JPEG, och ingen parameter ändrar det (prövat: bg_ffffff, bgc_, b_, c_ m.fl.
// på fyra genomskinliga PNG). En produktbild med genomskinlig bakgrund hade
// fått svart bakgrund. Därför får bara en PNG som bevisligen är täckande bli
// JPEG: färgtyp 0 (grå) eller 2 (RGB) och ingen tRNS-del före bilddatan. Allt
// annat, och varje PNG som tillkommit efter att listan skrevs, hämtas som
// förut. Listan kan alltså bli gammal men aldrig fel.
//
// Körs: node scripts/png-tackande.mjs [bildsitemap-adress eller fil]
// Standard är butikens bildsitemap, som har varje produkts bilder.

import { readFile, writeFile } from "node:fs/promises";

const KALLA = process.argv[2] || "https://www.fyndplats.se/api/feed/image-sitemap.xml";
const UT = new URL("../lib/png-tackande.ts", import.meta.url);
const SAMTIDIGA = 12;
// Så mycket av filen läses. IHDR, tRNS och första IDAT ligger normalt inom
// några kB; når vi inte IDAT inom gränsen räknas bilden som okänd.
const LASGRANS = 65535;

const xml = /^https?:/.test(KALLA) ? await (await fetch(KALLA)).text() : await readFile(KALLA, "utf8");
const nycklar = [...new Set([...xml.matchAll(/static\.wixstatic\.com\/media\/([0-9a-f]{6}_[0-9a-f]{32}~mv2\.png)/gi)].map((m) => m[1]))];
if (nycklar.length === 0) throw new Error(`inga PNG-nycklar i ${KALLA}`);

/** "tackande", eller skälet till att bilden inte får bli JPEG. */
function bedom(d) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (d.length < 33 || sig.some((b, i) => d[i] !== b)) return "inte png";
  let i = 8;
  let fargtyp = -1;
  while (i + 8 <= d.length) {
    const langd = d.readUInt32BE(i);
    const typ = d.toString("latin1", i + 4, i + 8);
    if (typ === "IHDR") fargtyp = d[i + 8 + 9];
    if (typ === "tRNS") return "tRNS";
    if (typ === "IDAT") return fargtyp === 0 || fargtyp === 2 ? "tackande" : `färgtyp ${fargtyp}`;
    i += 12 + langd;
  }
  return "IDAT utom räckhåll";
}

async function las(nyckel) {
  for (let forsok = 1; forsok <= 3; forsok++) {
    try {
      const svar = await fetch(`https://static.wixstatic.com/media/${nyckel}`, { headers: { Range: `bytes=0-${LASGRANS}` } });
      if (svar.status !== 206 && svar.status !== 200) throw new Error(`HTTP ${svar.status}`);
      return bedom(Buffer.from(await svar.arrayBuffer()));
    } catch (e) {
      if (forsok === 3) return `fel: ${e.message}`;
      await new Promise((r) => setTimeout(r, 500 * forsok));
    }
  }
}

const utfall = new Map();
let nasta = 0;
await Promise.all(Array.from({ length: SAMTIDIGA }, async () => {
  while (nasta < nycklar.length) {
    const nyckel = nycklar[nasta++];
    utfall.set(nyckel, await las(nyckel));
  }
}));

const tackande = [...utfall].filter(([, v]) => v === "tackande").map(([k]) => k.match(/_([0-9a-f]{32})~/i)[1].slice(0, 8).toLowerCase());
const prefix = [...new Set(tackande)].sort();
if (prefix.length !== tackande.length) throw new Error("två täckande PNG delar de åtta första tecknen; förläng prefixet");
const skal = {};
for (const v of utfall.values()) if (v !== "tackande") skal[v] = (skal[v] ?? 0) + 1;
const datum = new Date().toISOString().slice(0, 10);

const rader = prefix.reduce((acc, p, i) => {
  if (i % 12 === 0) acc.push("");
  acc[acc.length - 1] += p;
  return acc;
}, []);
await writeFile(
  UT,
  `// GENERERAD av scripts/png-tackande.mjs ${datum}. Ändra inte för hand: kör skriptet igen.
//
// PNG-original i katalogen som är helt täckande (färgtyp 0 eller 2, ingen
// tRNS). Bara de hämtas som JPEG av lib/hjalte-loader.ts; varför står i
// skriptet. Varje post är de åtta första hextecknen i fil-id:t efter
// kontoprefixet, sorterade. ${prefix.length} av ${nycklar.length} PNG i bildsitemapen.
// Övriga: ${JSON.stringify(skal)}.
export const PNG_TACKANDE_DATUM = "${datum}";
export const PNG_TACKANDE_ANTAL = ${prefix.length};
export const PNG_TACKANDE =
${rader.map((r) => `  "${r}"`).join(" +\n")};
`,
);
console.log(`${prefix.length} täckande av ${nycklar.length} PNG; övriga ${JSON.stringify(skal)} → ${UT.pathname}`);
