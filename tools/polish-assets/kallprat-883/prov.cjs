const { byggOm } = require('./bygg.cjs'); const assert = require('assert');
const F = (t) => '<span style="font-weight: 700">' + t + '</span>';
const H = '<p>Skenan är 450 mm, och specifikationen anger 113,4 kg medan en punkt anger 227 kg.</p><h2>Storlekar</h2><p>Titeln anger storlekar från 16 till 60 tum.</p><h2>Det som syns på bilderna</h2><p>Bilderna visar en skena.</p>'
 + '<h2>Egenskaper</h2><ul><li><p>Ett par skenor</p></li><li><p>Last 113,4 kg enligt sidan, 227 kg enligt en punkt</p></li><li><p>Med lås</p></li><li><p>66 x 66 cm</p></li><li><p>16 skruvar</p></li></ul>'
 + '<h2>Tekniska specifikationer</h2><ul><li><p>' + F('Last enligt specifikationen:') + ' 113,4 kg</p></li><li><p>' + F('Vikt:') + ' 2,4 kg</p></li></ul>'
 + '<h2>Vanliga frågor</h2><p>' + F('Hur mycket tål den?') + '</p><p>Specifikationen anger 113,4 kg.</p><p>' + F('Finns andra längder?') + '</p><p>Titeln anger 16 till 60 tum.</p><p>' + F('Vad syns?') + '</p><p>Ett svar.</p>';
const plan = { 0: 'Skenan är 450 mm och bär 113,4 kg.', 1: null, 2: 'Last: 113,4 kg', 3: '113,4 kg.', 4: null, ny: { 'Vad syns?': 'Vad ingår?', 'Last 113,4 kg enligt sidan, 227 kg enligt en punkt': 'Bär 113,4 kg' }, skotsel: 'Smörj kullagren.' };
let p = 0; const ok = (n, f) => { f(); p++; };
ok('hel sida', () => { const r = byggOm(H, plan); assert.deepEqual(r.fel, []);
  assert.equal(r.html, '<p>Skenan är 450 mm och bär 113,4 kg.</p><h2>Egenskaper</h2><ul><li><p>Ett par skenor</p></li><li><p>Bär 113,4 kg</p></li><li><p>Med lås</p></li><li><p>66 × 66 cm</p></li><li><p>16 skruvar</p></li></ul><h2>Tekniska specifikationer</h2><ul><li><p>' + F('Last:') + ' 113,4 kg</p></li><li><p>' + F('Vikt:') + ' 2,4 kg</p></li></ul><h2>Användning och skötsel</h2><p>Smörj kullagren.</p><h2>Vanliga frågor</h2><p>' + F('Hur mycket tål den?') + '</p><p>113,4 kg.</p><p>' + F('Vad ingår?') + '</p><p>Ett svar.</p>'); });
const har = (r, s) => assert.ok(r.fel.some((x) => x.includes(s)), s + ' saknas i ' + JSON.stringify(r.fel));
ok('rad saknas', () => { const q = { ...plan }; delete q[3]; har(byggOm(H, q), 'saknar text till #3'); });
ok('rad för mycket', () => har(byggOm(H, { ...plan, 9: 'x' }), 'planen har 6 rader'));
ok('nytt tal', () => har(byggOm(H, { ...plan, 0: 'Skenan bär 999 kg.' }), 'tal som inte stod på sidan: 999'));
ok('godkänt tal', () => assert.deepEqual(byggOm(H, { ...plan, 0: 'Skenan bär 999 kg.', tal: ['999'] }).fel, []));
ok('källprat i ny text', () => har(byggOm(H, { ...plan, 3: 'Enligt måttbilden 113,4 kg.' }), 'källprat kvar'));
ok('okänd uppbyggnad', () => har(byggOm('<table>x</table>' + H, plan), 'okänd uppbyggnad'));
ok('utan skötsel', () => { const q = { ...plan }; delete q.skotsel; har(byggOm(H, q), 'fliken saknas: Användning och skötsel'); });
ok('etikett', () => har(byggOm(H, { ...plan, 2: '113,4 kg' }), 'etiketten saknas'));
ok('etikett utanför specifikationerna får bli ren text', () => { const E = H.replace('<li><p>Med lås</p></li>', '<li><p>' + F('Lägsta värdena i källan:') + ' 113,4 kg</p></li>'); const r = byggOm(E, { 0: plan[0], 1: null, 2: 'Bär 113,4 kg', 3: plan[2], 4: plan[3], 5: null, ny: plan.ny, skotsel: plan.skotsel }); assert.deepEqual(r.fel, []); assert.ok(r.html.includes('<li><p>Bär 113,4 kg</p></li>')); });
ok('ny hittas inte', () => har(byggOm(H, { ...plan, ny: { ...plan.ny, 'Finns inte': 'x' } }), 'hittar inte'));
ok('en punkt kvar', () => { const q = { ...plan, ny: { 'Vad syns?': 'Vad ingår?' } }; har(byggOm(H, q), 'källprat kvar'); });
ok('tusental', () => assert.deepEqual(byggOm(H.replace('16 skruvar', '1 360 skruvar'), { ...plan, 0: 'Skenan bär 1360 kg.' }).fel, []));
const S = '<p>Stolen är 74 cm bred, enligt källans mått.</p><p><strong>Egenskaper</strong></p><p>Tål 120 kg.</p>';
ok('byt några ord', () => { const r = byggOm(S, { byt: [[', enligt källans mått', '']] }); assert.deepEqual(r.fel, []); assert.equal(r.html, S.replace(', enligt källans mått', '')); });
ok('byt: orden finns inte', () => har(byggOm(S, { byt: [['finns inte', 'x']] }), 'står 0 gånger'));
ok('byt: källprat kvar', () => har(byggOm(S, { byt: [['120 kg', '120 kilo']] }), 'källprat kvar'));
ok('byt: nytt tal', () => har(byggOm(S, { byt: [[', enligt källans mått', ' och 62 cm djup']] }), 'tal som inte stod på sidan: 62'));

// Version 2: alla stycken har ett nummer, och städverktyget gör en plan av sig självt.
const { byggOm2 } = require('./bygg2.cjs'); const { stadaPlan } = require('./stada.cjs'); const { kortPlan, lagg, rad } = require('./skriv.cjs');
const H2 = '<p>Det här är ett svart skåp, 66 x 66 cm, och specifikationen anger 113,4 kg.</p><h2>Last</h2><p>Specifikationen anger lasten 113,4 kg. Källan nämner inte antalet hyllor.</p><h2>Det som syns på bilderna</h2><p>Bilderna visar ett skåp.</p>'
 + '<h2>Egenskaper</h2><ul><li><p>Svart skåp</p></li><li><p>Bär 113,4 kg</p></li><li><p>Med lås</p></li><li><p>66 x 66 cm</p></li><li><p>16 skruvar</p></li></ul>'
 + '<h2>Tekniska specifikationer</h2><ul><li><p>' + F('Last enligt specifikationen:') + ' 113,4 kg</p></li><li><p>' + F('Vikt:') + ' 2,4 kg</p></li></ul>'
 + '<h2>Vanliga frågor</h2><p>' + F('Hur mycket tål det?') + '</p><p>Specifikationen anger 113,4 kg.</p><p>' + F('Vad visas på bilderna?') + '</p><p>Bilderna visar ett skåp &amp; en nyckel.</p><p>' + F('Går det att låsa?') + '</p><p>Ja.</p>';
const plan2 = { 0: 'Svart skåp som bär 113,4 kg.', 1: 'Last', 2: '113,4 kg.', 10: 'Last: 113,4 kg', 14: '113,4 kg.', 15: null, 16: null, s: 'Torka av skåpet.' };
ok('v2: hel sida', () => { const r = byggOm2(H2, plan2); assert.deepEqual(r.fel, []); assert.ok(r.html.startsWith('<p>Svart skåp som bär 113,4 kg.</p><h2>Last</h2><p>113,4 kg.</p><h2>Egenskaper</h2>')); assert.ok(r.html.includes('66 × 66 cm')); assert.ok(r.html.includes('<li><p>' + F('Last:') + ' 113,4 kg</p></li>')); assert.ok(r.html.includes('<h2>Användning och skötsel</h2><p>Torka av skåpet.</p><h2>Vanliga frågor</h2>')); assert.ok(!/bilderna/i.test(r.html)); });
ok('v2: källprat utan ny text', () => { const q = { ...plan2 }; delete q[14]; har(byggOm2(H2, q), 'saknar text till 14'); });
ok('v2: nytt tal', () => har(byggOm2(H2, { ...plan2, 2: '999 kg.' }), 'tal som inte stod på sidan: 999'));
ok('v2: byt ord överallt', () => { const r = byggOm2(H2, { ...plan2, r: [['skruvar', 'bultar']] }); assert.deepEqual(r.fel, []); assert.ok(r.html.includes('16 bultar')); har(byggOm2(H2, { ...plan2, r: [['finns inte', 'x']] }), 'hittar inte: finns inte'); });
ok('v2: numret finns inte', () => har(byggOm2(H2, { ...plan2, 99: 'x' }), 'numret finns inte: 99'));
ok('städning: talet om källan försvinner, faktan står kvar', () => { const tappat = []; const q = stadaPlan(byggOm2(H2, {}).alla, tappat); const r = byggOm2(H2, { ...q, s: 'Torka av skåpet.' }); assert.deepEqual(r.fel, []); assert.ok(r.text.includes('113,4 kg')); assert.ok(!/specifikationen|källan|bilderna/i.test(r.text)); });
ok('städning: ingressen börjar med varan', () => { const b = (t) => stadaPlan([{ i: 0, t: 'p', x: t, sek: '' }], [])[0];
  assert.equal(b('Det här är ett svart skåp med lås.'), 'Svart skåp med lås.'); assert.equal(b('Det här är en vinsch.'), 'Vinsch.'); assert.equal(b('Det här är två bordsben i stål.'), 'Två bordsben i stål.');
  assert.equal(b('Det här är ett par pallgafflar.'), 'Ett par pallgafflar.'); assert.equal(b('Det här är ett set med fyra profiler.'), 'Set med fyra profiler.'); assert.equal(b('Den här vinschen har en rem.'), undefined); });
ok('kort plan ger samma sida', () => { const r = byggOm2(H2, plan2); const k = kortPlan(H2, r); assert.equal(lagg(H2, k), r.html); assert.ok(!(4 in k), 'orörda rader ska inte skickas'); });
ok('raden går att läsa tillbaka', () => { const r = byggOm2(H2, plan2); const k = kortPlan(H2, r); const o = eval('({' + rad('en-sida', H2, r) + '})'); assert.deepEqual(o['en-sida'].slice(1), [k]); assert.equal(lagg(H2, o['en-sida'][1]), r.html); });
ok('ordföljden rättas utan att meningen går sönder', () => { const G = '<p>Bädden skruvas ihop, och behövs inga extra verktyg.</p><p>Bordet fälls upp, och krävs inga verktyg.</p><p>Hyllan sticks ihop, och behövs ingen särskild utrustning.</p>';
  const V = '<p>Bädden skruvas ihop, och inga extra verktyg behövs.</p><p>Bordet fälls upp, och inga verktyg krävs.</p><p>Hyllan sticks ihop, och ingen särskild utrustning behövs.</p>'; assert.equal(byggOm2(G, {}).html, V); assert.equal(lagg(G, {}), V); });
ok('trasiga svar fälls', () => { for (const t of ['Nej har maskinen en allt-i-ett-konstruktion.', 'Två batterier på 9 V och innehållslistan.', 'Ja, varje låda har ett lås och fotona.', 'Små burkar får plats och nämner mat.', 'Den bär 5 kg enligt en måttbild.', 'Flöde: 2 GPM (se texten)']) har(byggOm2('<p>' + t + '</p>', { 0: t }), 'trasig mening'); });
ok('underrubriker följer med', () => { const U = H2.replace('<h2>Last</h2>', '<h3>Rullar på fyra hjul</h3><p>Två hjul går att låsa.</p><h2>Last</h2>'); const q = Object.fromEntries(Object.entries(plan2).map(([k, v]) => [/^[1-9]/.test(k) ? +k + 2 : k, v]));
  const r = byggOm2(U, q); assert.deepEqual(r.fel, []); assert.ok(r.html.includes('</p><h3>Rullar på fyra hjul</h3><p>Två hjul går att låsa.</p><h2>Last</h2>')); assert.equal(lagg(U, kortPlan(U, r)), r.html);
  const b = byggOm2(U, { ...q, 1: 'Fyra hjul' }); assert.ok(b.html.includes('<h3>Fyra hjul</h3>')); assert.equal(lagg(U, kortPlan(U, b)), b.html); });
ok('en tabell blir en lista', () => { const T = H2.replace('<ul><li><p>' + F('Last enligt specifikationen:') + ' 113,4 kg</p></li><li><p>' + F('Vikt:') + ' 2,4 kg</p></li></ul>', '<table><tr><td><p>Egenskap</p></td><td><p>Uppgift</p></td></tr><tr><td><p>Vikt</p></td><td><p>2,4 kg</p></td></tr></table>'); assert.notEqual(T, H2);
  const r = byggOm2(T, { ...plan2, 10: null }); assert.deepEqual(r.fel, []); assert.ok(r.html.includes('<h2>Tekniska specifikationer</h2><ul><li><p>' + F('Vikt:') + ' 2,4 kg</p></li></ul>')); assert.ok(!/table|<t[dr]/.test(r.html)); assert.equal(lagg(T, kortPlan(T, r)), r.html); });
ok('en sida som aldrig haft Egenskaper behöver ingen sådan lista', () => { const G = H2.replace(/<h2>Egenskaper<\/h2><ul>[\s\S]*?<\/ul>/, ''); assert.notEqual(G, H2); const q = { 0: plan2[0], 1: 'Last', 2: '113,4 kg.', 4: 'Last: 113,4 kg', 8: '113,4 kg.', 9: null, 10: null, s: 'Torka av skåpet.' };
  assert.deepEqual(byggOm2(G, q).fel, []); har(byggOm2(H2, { ...plan2, 3: null, 4: null, 5: null, 6: null, 7: null, 8: null }), 'fliken saknas: Egenskaper'); });
ok('en flik som sidan aldrig haft krävs inte, men en som fanns får inte försvinna', () => { const G = H2.replace(/<h2>Tekniska specifikationer<\/h2><ul>[\s\S]*?<\/ul>/, ''); assert.notEqual(G, H2);
  const q = { 0: plan2[0], 1: 'Last', 2: '113,4 kg.', 11: '113,4 kg.', 12: null, 13: null }; assert.deepEqual(byggOm2(G, q).fel, []);
  har(byggOm2(H2, { ...plan2, 10: null, 11: null }), 'fliken saknas: Tekniska specifikationer'); });
ok('bråk och decimaler hålls ihop när metriskt ställs först', () => { const G = '<p>Anslutningen är 1/2 tum (12,7 mm) och kedjan 3/8 tum (9,5 mm).</p><p>Röret är 1 1/2 tum (38 mm).</p><p>Repet är 196,85 fot (60 m).</p><p>Skivan är 10 tum (254 mm), hålet 12,5 × 8 tum (31,8 × 20,3 cm) och slangen 32 fot (9,8 meter).</p>';
  const V = '<p>Anslutningen är 12,7 mm (1/2 tum) och kedjan 9,5 mm (3/8 tum).</p><p>Röret är 38 mm (1 1/2 tum).</p><p>Repet är 60 m (196,85 fot).</p><p>Skivan är 254 mm (10 tum), hålet 31,8 × 20,3 cm (12,5 × 8 tum) och slangen 9,8 meter (32 fot).</p>'; assert.equal(byggOm2(G, {}).html, V); assert.equal(lagg(G, {}), V); });
// Googles korta beskrivningar: en per skriven adress, 50 till 160 tecken, utan källprat och aldrig samma två gånger.
const meta = require('./meta.cjs'); const las = (f) => require('fs').readFileSync(require('path').join(__dirname, f), 'utf8').split('\n').map((x) => x.trim().split(/\s+/)[0]).filter(Boolean);
const metafel = (m, kanda) => { const ut = []; const sedda = new Set();
  for (const [slug, d] of Object.entries(m)) { const nyckel = d.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    if (!kanda.has(slug)) ut.push(slug + ': okänd adress');
    if (d.length < 50 || d.length > 160) ut.push(slug + ': ' + d.length + ' tecken');
    if (!/[.!?]$/.test(d) || / {2}|\d x \d|±/.test(d) || d !== d.trim()) ut.push(slug + ': form');
    if (/(?<!\p{L})(?:anger|anges|uppges|uppgifter\p{L}*|beskrivningen|punktlistan|punkterna|specifikation\p{L}*|enligt|källan|måttbild\p{L}*|skiljer sig|se texten)(?!\p{L})/iu.test(d)) ut.push(slug + ': källprat');
    if (sedda.has(nyckel)) ut.push(slug + ': samma som en annan'); sedda.add(nyckel); }
  return ut; };
ok('metabeskrivningarna', () => assert.deepEqual(metafel(meta, new Set([...las('ordning.txt'), ...las('ordning2.txt')])), []));
ok('metaprovet fäller', () => { const bra = 'Svart skåp i stål med lås, 66 × 66 cm, som bär 113,4 kg.'; const k = new Set(['a', 'b']); assert.deepEqual(metafel({ a: bra }, k), []);
  for (const [m, ord] of [[{ c: bra }, 'okänd'], [{ a: 'Kort.' }, 'tecken'], [{ a: bra.slice(0, -1) }, 'form'], [{ a: bra.replace('×', 'x') }, 'form'], [{ a: bra.replace('som bär', 'enligt källan') }, 'källprat'], [{ a: bra.replace('113,4 kg', '±3 %') }, 'form'], [{ a: bra, b: bra.toUpperCase().replace('.', '!') + '.' }, 'samma']]) assert.ok(metafel(m, k).some((x) => x.includes(ord)), ord); });
// Förslagen för sidorna från plats 282 (`meta2.cjs`, inte skrivna i butiken): nyckeln är platsen i ordning2.txt.
const platser = las('ordning2.txt'); const meta2 = Object.fromEntries(Object.entries(require('./meta2.cjs')).map(([plats, d]) => [platser[plats - 1] || 'plats ' + plats, d]));
ok('förslagen: samma regler, och ingen är lik en av de 111', () => assert.deepEqual(metafel({ ...meta, ...meta2 }, new Set([...las('ordning.txt'), ...platser])), []));
ok('förslagen rör ingen av de 111', () => assert.deepEqual(Object.keys(meta2).filter((x) => meta[x]), []));
const RAKNEORD = { en: 1, ett: 1, två: 2, tre: 3, fyra: 4, fem: 5, sex: 6, sju: 7, åtta: 8, nio: 9, tio: 10, elva: 11, tolv: 12 };
const talen = (t) => { const x = t.replace(/<[^>]+>/g, ' ').toLowerCase().replace(/(\d)[ \u00a0](?=\d{3}(?!\d))/g, '$1'); return new Set([...(x.match(/\d+(?:[.,]\d+)?/g) || []).map((y) => y.replace('.', ',')), ...(x.match(/\p{L}+/gu) || []).filter((y) => RAKNEORD[y]).map((y) => String(RAKNEORD[y]))]); };
const talfel = (d, html) => { const har = talen(html); return [...talen(d)].filter((x) => x !== '1' && !har.has(x)); };
ok('talprovet fäller', () => { const H3 = '<p>Hyllan har fem plan, är 142 × 51 cm och bär 1 360 kg.</p>'; assert.deepEqual(talfel('Hylla med 5 plan, 142 × 51 cm, bär 1360 kg.', H3), []); assert.deepEqual(talfel('Hylla med sex plan, bär 13,6 kg.', H3), ['13,6', '6']); });
// Hela högen: varje skriven sida går att bygga om ur sin gamla text och sin plan, utan ett enda fel.
const { byggAlla } = require('./bygg-alla.cjs');
ok('alla skrivna sidor byggs om utan fel', () => { const u = byggAlla(); const S = Object.keys(u); const skrivna = las('ordning2.txt').length + 39;
  assert.equal(S.length, skrivna); assert.deepEqual(S.filter((x) => u[x].fel.length), []);
  assert.deepEqual(S.filter((x) => /specifikationen anger|punktlistan|enligt (?:källan|specifikationen|punkterna)|namnet anger|uppgifterna skiljer/i.test(u[x].html)), []);
  assert.deepEqual(Object.keys({ ...meta, ...meta2 }).filter((x) => !u[x]), [], 'en beskrivning för en sida som inte är skriven');
  assert.deepEqual(Object.entries(meta2).filter(([x, d]) => talfel(d, u[x].html).length).map(([x, d]) => x + ': ' + talfel(d, u[x].html)), []); });
console.log(p + ' prov ok');
