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
console.log(p + ' av 17 prov ok');
