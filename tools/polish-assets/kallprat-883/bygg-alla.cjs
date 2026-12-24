// Bygger om alla skrivna sidor ur gamla-texter.jsonl och planfilerna: { slug: { html, fel } }. Skriver inget i butiken.
const fs = require('fs'); const path = require('path'); const fil = (f) => path.join(__dirname, f);
const { byggOm } = require('./bygg.cjs'); const { byggOm2 } = require('./bygg2.cjs'); const { stadaPlan } = require('./stada.cjs');
const byggAlla = () => {
  const gammal = Object.fromEntries(fs.readFileSync(fil('gamla-texter.jsonl'), 'utf8').trim().split('\n').map((r) => JSON.parse(r)));
  const tidig = Object.assign({}, require('./omgang01.cjs'), require('./omgang02a.cjs'), require('./omgang02b.cjs'));
  const hand = {}; for (const f of fs.readdirSync(__dirname).filter((x) => /^hand\d+\.cjs$/.test(x))) Object.assign(hand, require(fil(f)));
  const kö = fs.readFileSync(fil('ordning2.txt'), 'utf8').trim().split('\n'); const ut = {};
  for (const [slug, html] of Object.entries(gammal)) {
    const plats = kö.indexOf(slug) + 1;
    ut[slug] = tidig[slug] ? byggOm(html, tidig[slug]) : byggOm2(html, Object.assign(stadaPlan(byggOm2(html, {}).alla, []), hand[plats] || {}));
  }
  return ut;
};
module.exports = { byggAlla };
