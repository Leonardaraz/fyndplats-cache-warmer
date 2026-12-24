// Prov för regel.cjs: node tools/polish-assets/bildfraga/prov.cjs
// Texterna är riktiga svar ur butiken (kallprat-883/gamla-texter.jsonl), kortade.
const assert = require('assert'); const { utanBildfragan } = require('./regel.cjs');
let p = 0; const ok = (n, f) => { try { f(); p++; } catch (e) { console.error('FALL:', n); throw e; } };
const F = (t) => `<p><span style="font-weight: 700">${t}</span></p>`; const B = F('Vad visas på bilderna?');
const FORE = '<p>Svart kassaskåp.</p><h2>Vanliga frågor</h2>' + F('Kan jag skruva fast skåpet?') + '<p>Ja, det har förborrade hål.</p>';
const EFTER = '<h2>Produktsäkerhet</h2><p>Förankra skåpet i vägg eller golv.</p>'; const NY = F('Vad ingår inte?');
const sida = (svar) => FORE + B + `<p>${svar}</p>` + EFTER;
const blir = (svar, nytt) => { const r = utanBildfragan(sida(svar)); assert.equal(r.html, FORE + (nytt ? NY + `<p>${nytt}</p>` : '') + EFTER); return r; };

ok('bara en bildbeskrivning: frågan och svaret försvinner, allt annat är orört', () => {
  const r = blir('Bilderna visar det svarta skåpet stängt framifrån och från sidan samt öppet med de två facken.', null);
  assert.equal(r.vad, 'bort'); assert.equal(r.gammalt, 'Bilderna visar det svarta skåpet stängt framifrån och från sidan samt öppet med de två facken.'); });
ok('det som inte ingår blir ett riktigt svar', () => {
  const r = blir('Bilderna visar fästena och baserna mot vit botten och närbilder på fästena. Träet, duken och uteköket ingår inte.', 'Träet, duken och uteköket på bilderna ingår inte.');
  assert.equal(r.vad, 'ersatt'); });
ok('människor, djur, fordon och platser är ingenting någon tror ingår', () => {
  for (const s of ['Hunden ingår inte i produkten.', 'Djuren ingår inte i leveransen.', 'Kvinnan och rummet ingår inte.', 'Personerna och bilen ingår inte.', 'Fordonet ingår inte.', 'Trädgården, huset och gräsmattan ingår inte.', 'Husvagnen och personerna ingår inte i leveransen.', 'Personerna ingår inte.', 'Trädet och gräsmattan ingår inte.'])
    blir('Bilderna visar varan från flera håll. ' + s, null); });
ok('blandade uppräkningar behåller sakerna', () => {
  blir('Bilderna visar vagnen. Kvinnan och kartongen ingår inte.', 'Kartongen på bilderna ingår inte.');
  blir('Bilderna visar korgen. Kaminen, tegelväggen, växterna och mannen ingår inte.', 'Kaminen och växterna på bilderna ingår inte.');
  blir('Bilderna visar skåpet. Mannen, bokhyllan och garaget ingår inte.', 'Bokhyllan på bilderna ingår inte.');
  blir('Bilderna visar ringen. Personerna och blommorna ingår inte.', 'Blommorna på bilderna ingår inte.');
  blir('Bilderna visar hyllan. Klockan, växten, pennburken, boken, bollarna, leksakerna, garnet och övriga föremål ingår inte.', 'Klockan, växten, pennburken, boken, bollarna, leksakerna, garnet och övriga föremål på bilderna ingår inte.'); });
ok('en enda sak, och saker med en bestämning', () => {
  blir('Bilderna visar vagnen. Plåten på närbilden ingår inte.', 'Plåten på närbilden ingår inte.');
  blir('Bilderna visar lampan. Skrivbordet och föremålen på det ingår inte.', 'Skrivbordet och föremålen på det ingår inte.');
  blir('Bilderna visar locket. Ramen och taket som syns ingår inte.', 'Ramen och taket som syns på bilderna ingår inte.'); });
ok('i leveransen, i produkten och liknande kortas', () => {
  blir('Bilderna visar bordet. Stolarna ingår inte i leveransen.', 'Stolarna på bilderna ingår inte.'); });
ok('tecken som måste kodas i HTML förblir kodade', () => {
  blir('Bilderna visar hyllan. Burkarna med te &amp; kaffe ingår inte.', 'Burkarna med te &amp; kaffe på bilderna ingår inte.'); });
ok('en bildbeskrivning som slutar med vad som inte ingår', () => {
  blir('Bilderna visar ett båtsäte. En bild visar sätet monterat på en pelare på ett båtdäck med en utombordsmotor och vatten bakom, och pelaren ingår inte.', 'Pelaren på bilderna ingår inte.'); });
ok('en fråga som är ensam tar rubriken med sig', () => {
  assert.equal(utanBildfragan('<p>x</p><h2>Vanliga frågor</h2>' + B + '<p>Bilderna visar x.</p>' + EFTER).html, '<p>x</p>' + EFTER);
  assert.equal(utanBildfragan('<p>x</p><h2>Vanliga frågor</h2>' + B + '<p>Bilderna visar x.</p>').html, '<p>x</p>'); });
ok('frågan kan stå först, i mitten eller sist', () => {
  const q2 = F('Hur stor är den?') + '<p>66 x 66 cm.</p>'; const b = B + '<p>Bilderna visar x.</p>';
  assert.equal(utanBildfragan('<h2>Vanliga frågor</h2>' + b + q2 + EFTER).html, '<h2>Vanliga frågor</h2>' + q2 + EFTER);
  assert.equal(utanBildfragan('<h2>Vanliga frågor</h2>' + q2 + b + q2 + EFTER).html, '<h2>Vanliga frågor</h2>' + q2 + q2 + EFTER);
  assert.equal(utanBildfragan('<h2>Vanliga frågor</h2>' + q2 + b).html, '<h2>Vanliga frågor</h2>' + q2); });
ok('riktiga frågor som nämner bilderna rörs inte', () => {
  for (const q of ['Ingår tygkåpan som syns på bilderna?', 'Vilka djur visas på bilderna?', 'Ser färgen ut som på bilderna?', 'Vad ingår enligt innehållsbilden?']) {
    const h = FORE + F(q) + '<p>Ja.</p>' + EFTER; const r = utanBildfragan(h); assert.equal(r.html, h); assert.equal(r.vad, 'orord'); } });
ok('en form som inte känns igen lämnas orörd och sägs till om', () => {
  for (const h of [FORE + B + EFTER, FORE + B + '<ul><li><p>Bild 1</p></li></ul>' + EFTER, FORE + B + '<p>Bilderna visar x.</p><p>Och y.</p>' + EFTER, FORE + B + '<p>Bilderna visar x.</p>' + F('Mer?') + '<p>Ja.</p>' + B + '<p>Bilderna visar x.</p>' + EFTER, '<p>Vad visas på bilderna? Bilderna visar x.</p>']) {
    const r = utanBildfragan(h); assert.equal(r.html, h); assert.equal(r.vad, 'okand', h.slice(0, 200)); } });
ok('har sidan redan frågan om vad som inte ingår lämnas den till en människa', () => {
  const h = FORE + NY + '<p>Hjulen.</p>' + B + '<p>Bilderna visar x. Stolarna ingår inte.</p>' + EFTER; const r = utanBildfragan(h); assert.equal(r.vad, 'okand'); assert.equal(r.html, h);
  const g = FORE + NY + '<p>Hjulen.</p>' + B + '<p>Bilderna visar x.</p>' + EFTER; assert.equal(utanBildfragan(g).html, FORE + NY + '<p>Hjulen.</p>' + EFTER); });
ok('ett svar skrivet för hand går före regeln', () => {
  const r = utanBildfragan(sida('Underlägget och en matta ovanpå. Mattan på bilderna säljs separat.'), 'Mattan på bilderna ingår inte.'); assert.equal(r.vad, 'ersatt'); assert.equal(r.html, FORE + NY + '<p>Mattan på bilderna ingår inte.</p>' + EFTER);
  const n = utanBildfragan(sida('Stället. Plåtformen ingår inte.'), null); assert.equal(n.vad, 'bort'); assert.equal(n.html, FORE + EFTER);
  const egna = require('./egna-svar.cjs'); assert.ok(Object.keys(egna).length > 10); for (const s of Object.values(egna)) assert.ok(s === null || /^[A-ZÅÄÖ].* på bilderna ingår inte\./.test(s), s); });
ok('samma sida en gång till ändras inte', () => {
  for (const s of ['Bilderna visar x.', 'Bilderna visar x. Stolarna ingår inte.']) { const a = utanBildfragan(sida(s)).html; const r = utanBildfragan(a); assert.equal(r.html, a); assert.equal(r.vad, 'orord'); } });
ok('det som sparas räcker för att lägga tillbaka frågan', () => {
  const { laggTillbaka } = require('./aterstall.cjs'); const ensam = '<p>x</p><h2>Vanliga frågor</h2>' + B + '<p>Bilderna visar x &amp; y.</p>' + EFTER;
  for (const h of [sida('Bilderna visar x.'), sida('Bilderna visar x. Stolarna ingår inte.'), ensam, '<h2>Vanliga frågor</h2>' + B + '<p>Bilderna visar x.</p>' + F('Hur stor?') + '<p>66 cm.</p>' + EFTER]) {
    const u = utanBildfragan(h); assert.notEqual(u.html, h); assert.equal(laggTillbaka(u.html, { plats: u.plats, gammaltHtml: u.gammaltHtml, nytt: u.nytt }), h); }
  // En text som ändrats efteråt lämnas, i stället för att frågan hamnar mitt i en mening.
  assert.equal(laggTillbaka('<p>helt ny text</p>', { plats: 9999, gammaltHtml: B + '<p>x</p>', nytt: null }), null); });

// Själva anropet, kört mot en låtsasbutik med riktiga gamla texter.
const { execFileSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const kod = (...a) => eval('(' + execFileSync(process.execPath, [path.join(__dirname, 'bygg-anrop.cjs'), ...a.map(String)], { encoding: 'utf8' }) + ')');
const texter = fs.readFileSync(path.join(__dirname, '..', 'kallprat-883', 'gamla-texter.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const butik = (krangel = {}) => { const varor = texter.map(([slug, h], i) => ({ id: 'id-' + i, slug, revision: '1', visible: true, plainDescription: h, namn: 'orörd' })); const anrop = [];
  const per = new Map(varor.map((v) => [v.id, v]));
  return { varor, anrop, wix: { request: async ({ url, body }) => { anrop.push(url.split('/').slice(-2).join('/'));
    if (url.endsWith('products/search')) { const s = body.search; assert.ok(!(s.cursorPaging.cursor && (s.filter || s.sort)), 'markören bär redan frågan'); const fran = s.cursorPaging.cursor ? Number(s.cursorPaging.cursor) : 0; const till = fran + 100;
      return { data: { products: varor.slice(fran, till).map((v) => ({ ...v })), pagingMetadata: { cursors: { next: till < varor.length ? String(till) : null } } } }; }
    if (url.endsWith('products/query')) return { data: { products: body.query.filter.id.$in.map((id) => ({ ...per.get(id) })) } };
    assert.ok(url.endsWith('bulk/products/update')); assert.ok(body.products.length <= 100);
    return { data: { results: body.products.map(({ product }, i) => { assert.deepEqual(Object.keys(product).sort(), ['id', 'plainDescription', 'revision']); const v = per.get(product.id);
      if (krangel[v.slug] || product.revision !== v.revision) return { itemMetadata: { id: v.id, originalIndex: i, success: false, error: { code: 'INVALID_REVISION' } } };
      v.plainDescription = product.plainDescription; v.revision = String(Number(v.revision) + 1); return { itemMetadata: { id: v.id, originalIndex: i, success: true } }; }) } }; } } }; };
const klocka = (hh, mm, f) => { const D = Date; const nu = D.UTC(2026, 11, 24, hh, mm); const t0 = D.now(); global.Date = class extends D { constructor(...a) { super(...(a.length ? a : [nu + D.now() - t0])); } static now() { return nu + D.now() - t0; } }; const T = global.setTimeout; global.setTimeout = (g) => T(g, 0); return f().finally(() => { global.Date = D; global.setTimeout = T; }); };
const kor = (b, hh, mm, ...a) => { global.wix = b.wix; return klocka(hh, mm, () => kod(...a)()); };
(async () => {
  const fraga = (v) => v.plainDescription.includes('Vad visas på bilderna?'); const start = butik().varor.filter(fraga).length; assert.equal(start, 673);
  { const b = butik(); const r = await kor(b, 10, 5, 'las', 2000); assert.equal(r.lasta, 1760); assert.equal(r.antal, 673); assert.deepEqual(r.okanda, []);
    const rader = JSON.parse(require('zlib').gunzipSync(Buffer.from(r.gz, 'base64')).toString('utf8')); assert.equal(rader.length, 673); console.log('packat svar:', r.gz.length, 'tecken för', JSON.stringify(rader).length); assert.equal(b.anrop.filter((x) => x.includes('update')).length, 0); assert.equal(b.varor.filter(fraga).length, 673); p++; }
  { const b = butik(); const r = await kor(b, 10, 5, 'skriv', 2, 1); assert.equal(r.skrivna, 2); assert.equal(r.lika, 2); assert.equal(b.varor.filter(fraga).length, 671); p++; }
  { const b = butik(); let c = null; let n = 0; let varv = 0; do { const r = await kor(b, 10, 5, 'skriv', 250, 50, ...(c ? [c] : [])); assert.deepEqual(r.fel, []); assert.deepEqual(r.avvikande, []); assert.ok(r.skrivna <= 250); n += r.skrivna; c = r.cursor; varv++; } while (c && varv < 50);
    assert.equal(n, 673); assert.equal(b.varor.filter(fraga).length, 0); assert.ok(varv > 2);
    const fore = butik().varor; b.varor.forEach((v, i) => { const u = utanBildfragan(fore[i].plainDescription); assert.equal(v.plainDescription, u.html); assert.equal(v.namn, 'orörd'); assert.equal(v.revision, u.vad === 'orord' ? '1' : '2'); }); p++; }
  { // Ett svar för hand ska nå rätt produkt i själva skrivningen.
    const egna = require('./egna-svar.cjs'); const [slug, svar] = Object.entries(egna).find(([, s]) => s); const b = butik(); const v = b.varor.find(fraga); v.slug = slug; const r = await kor(b, 10, 5, 'skriv', 100, 5); assert.deepEqual(r.fel, []);
    assert.ok(v.plainDescription.includes('Vad ingår inte?')); assert.ok(v.plainDescription.includes('<p>' + svar + '</p>')); p++; }
  { const forsta = butik().varor.find(fraga).slug; const b = butik({ [forsta]: true }); const r = await kor(b, 10, 5, 'skriv', 100, 50); assert.deepEqual(r.fel, [[forsta, 'INVALID_REVISION']]); assert.equal(r.skrivna, r.skulleSkrivas - 1); assert.equal(r.lika, r.skrivna); p++; }
  for (const [hh, mm] of [[9, 12], [9, 28], [12, 9], [10, 45], [10, 57], [11, 43]]) { const b = butik(); assert.equal(await kor(b, hh, mm, 'skriv', 100, 5), 'synkfönster'); assert.deepEqual(b.anrop, []); } p++;
  console.log(p + ' prov, inga fel');
})().catch((e) => { console.error(e); process.exit(1); });
