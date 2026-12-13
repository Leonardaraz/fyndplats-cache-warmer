// Prov för negativt.js. Körs med `node tools/seo-negativt/prov.js` och slutar med
// felkod 1 om något fallerar. Meningarna är påhittade men har formen av de som
// stod på publicerade sidor, och inga artikelnummer finns med.
//
// Båda hållen provas: formerna ska bort, och en faktaegenskap hos varan ska stå kvar.
const assert = require('node:assert');
const { rensaNegativt } = require('./negativt.js');

function rensa(p) { return rensaNegativt(p).html; }
const fel = [];
function prov(namn, f) { try { f(); } catch (e) { fel.push(namn + ': ' + e.message.split('\n')[0]); } }

// Ska bort
prov('hel mening: ingen uppgift', () =>
  assert.strictEqual(rensa('<p>Bordet är i trä. Det finns ingen uppgift om vikten.</p>'), '<p>Bordet är i trä.</p>'));
prov('bisats kortas', () =>
  assert.strictEqual(rensa('<p>Namnet anger måtten 76 x 170 cm, och det finns ingen uppgift om djupet.</p>'),
    '<p>Namnet anger måtten 76 x 170 cm.</p>'));
prov('källan lovar ingen', () =>
  assert.strictEqual(rensa('<p>Källan anger en lastkapacitet på 127 kg, och sidan lovar ingen last.</p>'),
    '<p>Källan anger en lastkapacitet på 127 kg.</p>'));
prov('källan innehåller inget intyg', () =>
  assert.ok(!/inget intyg/i.test(rensa('<h2>Produktsäkerhet</h2><ul><li><p>Punkterna anger rostfritt stål.</p></li><li><p>Källan innehåller inget intyg om normer.</p></li></ul>'))));
prov('hel produktsäkerhetsrad bort och rubriken kvar', () => {
  const ut = rensa('<h2>Produktsäkerhet</h2><ul><li><p>Punkterna anger rostfritt stål.</p></li><li><p>Sidan bekräftar därför inte någon norm.</p></li></ul>');
  assert.ok(ut.includes('Punkterna anger rostfritt stål.'));
  assert.ok(!/bekräftar/.test(ut));
});
prov('tom rubrik tas bort', () =>
  assert.strictEqual(rensa('<p>Ingress.</p><h2>Produktsäkerhet</h2><ul><li><p>Det finns ingen uppgift om normer.</p></li></ul>'), '<p>Ingress.</p>'));
prov('uppgift saknas', () =>
  assert.ok(!/saknas/.test(rensa('<p>Stolen är svart. Uppgift om sitthöjd saknas.</p>'))));

// Ska stå kvar
for (const text of [
  '<p>Batterier ingår inte.</p>',
  '<p>Ingen montering krävs.</p>',
  '<p>Stolen saknar armstöd.</p>',
  '<p>Uppgifterna skiljer sig åt mellan bilden och specifikationen.</p>',
  '<p>Tillverkaren garanterar fem års täckning.</p>',
  '<p>Det finns ingen motor att ladda och inga pedaler att nå, så farten är barnets egen.</p>',
  '<p>Materialet innehåller inga ftalater.</p>',
  '<p>Paketet innehåller inte batterier.</p>',
  '<p>Ja, högra sidan har inga hyllplan, så långa redskap står upprätt.</p>',
  '<ul><li><p><span style="font-weight: 700">Armstöd:</span> Saknas</p></li></ul>',
]) {
  prov('orörd: ' + text, () => assert.strictEqual(rensa(text), text));
}

prov('uppgifter som skiljer sig åt tas bort tillsammans med luckan', () =>
  assert.strictEqual(rensa('<p>Bordet är i trä. Uppgifterna skiljer sig åt, och det finns ingen uppgift om vilket som gäller.</p>'), '<p>Bordet är i trä.</p>'));
prov('spec-rad med anges inte tas bort', () =>
  assert.ok(!/Snölast/.test(rensa('<ul><li><p><span style="font-weight: 700">Snölast:</span> anges inte</p></li><li><p><span style="font-weight: 700">Material:</span> stål</p></li></ul>'))));
prov('positivt huvud med siffra behålls', () =>
  assert.strictEqual(rensa('<p>Domkraftens lägsta höjd är 225 mm, och källan innehåller ingen uppgift om vilken frigång som krävs.</p>'), '<p>Domkraftens lägsta höjd är 225 mm.</p>'));

// Idempotent: en ren text ändras inte av en andra körning.
prov('idempotent', () => {
  const a = rensa('<p>Bordet är i trä. Det finns ingen uppgift om vikten.</p>');
  assert.strictEqual(rensa(a), a);
});

if (fel.length) { console.log('PROV FALLER:\n  ' + fel.join('\n  ')); process.exit(1); }
console.log('PROV OK: negativt.js tar bort negativa meningar och rör inte faktaegenskaper');
