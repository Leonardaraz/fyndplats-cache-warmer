// Delas ett tal mellan två rader? "5 / 000 kr", "212 / cm", "3– / 6 arbetsdagar".
//
//   npx next build --experimental-build-mode compile && npx next start -p 3988
//   node scripts/delade-tal.cjs /returer /kopvillkor /kategori/soffor-baddsoffor
//
// Varje sida läses i tio bredder, med alla hopfällda delar öppna. Ett tal som står på två
// rader skrivs ut med bredderna det händer i. Rätta det med lib/hart-mellanslag.ts.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- playwright ligger globalt, utanför package.json
const { chromium } = require("playwright");

const BAS = process.env.BAS || "http://localhost:3988";
const BREDDER = (process.env.BREDDER || "360,375,390,412,430,518,820,1024,1366,1920").split(",").map(Number);
const sidor = process.argv.slice(2);

/** Körs i sidan: varje tal, belopp, mått, intervall och telefonnummer som står på mer än en rad. */
function leta() {
  const enhet = "kr|km/h|cm|mm|km|m²|m³|m|kg|g|dl|cl|ml|liter|lux|kWh|Wh|kW|W|V|Ah|A|MHz|Hz|K|Nm|bar|hk|tum|ton|°C|°|%";
  const monster = [
    new RegExp(`\\d+(?:[.,]\\d+)?[ \\u00a0](?:${enhet})(?![\\wåäöÅÄÖ])`, "g"),
    /\d{1,3}(?:[ \u00a0]\d{3})+(?!\d)/g,
    /\d+[–-]\u2060?\d+/g,
    /\+46[\d \u00a0]+\d/g,
    /(?:punkt|kl\.?|Dag|dag|Ø)[ \u00a0]\d+/g,
  ];
  const ut = [];
  const gang = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const omrade = document.createRange();
  for (let nod = gang.nextNode(); nod; nod = gang.nextNode()) {
    const text = nod.nodeValue;
    const el = nod.parentElement;
    if (!/\d/.test(text) || !el || /^(SCRIPT|STYLE|NOSCRIPT|OPTION|TEXTAREA)$/.test(el.tagName)) continue;
    const ruta = el.getBoundingClientRect();
    if (!ruta.width || !ruta.height || getComputedStyle(el).visibility === "hidden") continue;
    for (const m of monster) {
      for (const traff of text.matchAll(m)) {
        omrade.setStart(nod, traff.index);
        omrade.setEnd(nod, traff.index + traff[0].length);
        const rader = [...omrade.getClientRects()].filter((r) => r.width > 0.5).map((r) => r.top);
        if (Math.max(...rader) - Math.min(...rader) > 8) ut.push(text.slice(Math.max(0, traff.index - 20), traff.index + traff[0].length + 10).replace(/\s+/g, " ").trim());
      }
    }
  }
  return ut;
}

(async () => {
  const webb = await chromium.launch({ args: ["--no-proxy-server"] });
  const fynd = new Map();
  let nasta = 0;
  const arbeta = async () => {
    const c = await webb.newContext({ viewport: { width: 390, height: 900 } });
    await c.route("**/*.wixstatic.com/**", (r) => r.abort());
    while (nasta < sidor.length) {
      const sida = sidor[nasta++];
      const p = await c.newPage();
      try {
        await p.goto(BAS + sida, { waitUntil: "domcontentloaded", timeout: 45000 });
        await p.waitForTimeout(700);
        await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
        for (const bredd of BREDDER) {
          await p.setViewportSize({ width: bredd, height: 900 });
          await p.waitForTimeout(60);
          for (const t of await p.evaluate(leta)) fynd.set(`${sida}  ${t}`, [...(fynd.get(`${sida}  ${t}`) || []), bredd]);
        }
      } catch (e) {
        console.log(`${sida}: ${String(e.message).split("\n")[0]}`);
      }
      await p.close();
    }
    await c.close();
  };
  await Promise.all([1, 2, 3, 4].map(arbeta));
  await webb.close();
  for (const [t, bredder] of fynd) console.log(`${t}  [${[...new Set(bredder)].join(", ")}]`);
  console.log(`${sidor.length} sidor, ${fynd.size} delade tal`);
})();
