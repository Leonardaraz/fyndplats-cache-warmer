// hamta-live-pw.js <slug> <utfil>: hämtar en produktsida i butiken med Chromium (Playwright) och sparar sidans HTML.
//
// Används när `hamta-live.sh` (curl) stannar på 403: Vercels edge svarar då med en webbläsarkontroll
// (`x-vercel-mitigated: challenge`, kroppen är cirka 25 kB och har titeln *Vercel Security Checkpoint*), och backoffen i
// `hamta-live.sh` hjälper inte när spärren ligger kvar i många minuter (runda vevor-562, 2026-12-01 09:01–09:05: två av tre
// sidor, efter en omstart av arbetsprocessen). Chromium klarar kontrollen, väntar ut den och sparar den riktiga sidan.
//
// ANVÄNDNING (från rundkatalogen, en sida i taget):
//   NODE_PATH=$(npm root -g) node ../../polish-gates/hamta-live-pw.js <slug> live/<id8>.html
// och sedan som vanligt `python3 ../../polish-gates/livegrind.py`, `livekoll.py` och `rec_live.py`. Skriptet skriver HTTP-kod,
// titel, antal byte och `age` (sidans ålder i ISR-cachen): kontrollera att titeln är sidans egen och inte kontrollsidans, och att
// `age` är yngre än skrivningen innan du litar på grinden. Sidan sparas som DOM efter inläsning (`page.content()`), vilket
// `livegrind.py` och `livekoll.py` läser lika bra som den råa HTML:en (mätt 2026-12-01: ord och diff 0 på tre sidor).
const { chromium } = require('playwright');
(async () => {
  const slug = process.argv[2], ut = process.argv[3];
  if (!slug || !ut) { console.error('användning: hamta-live-pw.js <slug> <utfil>'); process.exit(2); }
  const b = await chromium.launch();
  const ctx = await b.newContext({ locale: 'sv-SE' });
  const p = await ctx.newPage();
  let svar = null;
  p.on('response', r => { if (r.url().includes('/produkt/' + slug) && r.request().resourceType() === 'document') svar = r; });
  await p.goto('https://www.fyndplats.se/produkt/' + slug, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 30; i++) {
    const t = await p.title();
    if (!/Security Checkpoint/i.test(t)) break;
    await p.waitForTimeout(1000);
  }
  await p.waitForTimeout(1500);
  const html = await p.content();
  require('fs').writeFileSync(ut, html);
  console.log(slug, 'status', svar ? svar.status() : '?', 'titel', JSON.stringify((await p.title()).slice(0, 60)), 'bytes', html.length, 'age', svar ? svar.headers()['age'] : '?');
  await b.close();
})().catch(e => { console.error('FEL', e.message); process.exit(1); });
