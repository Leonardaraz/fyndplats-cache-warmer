// Prov för kallprat.js. Körs med `node tools/seo-negativt/prov-kallprat.js` och slutar med
// felkod 1 om något fallerar. Meningarna är påhittade men har formen av de som stod på
// publicerade sidor, och inga artikelnummer finns med.
const assert = require('node:assert');
const { rensaKallprat } = require('./kallprat.js');

function rensa(p) { return rensaKallprat(p).html; }
const fel = [];
function prov(namn, f) { try { f(); } catch (e) { fel.push(namn + ': ' + e.message.split('\n')[0]); } }

// Regel 1: står olika / skiljer sig åt
prov('står olika bort', () =>
  assert.strictEqual(rensa('<p>Skåpet är vitt. Måtten står olika i texterna. Det har två hyllor.</p>'), '<p>Skåpet är vitt. Det har två hyllor.</p>'));
prov('uppgifterna skiljer sig åt bort', () =>
  assert.strictEqual(rensa('<p>Bordet är i trä. Uppgifterna om vikten skiljer sig åt.</p>'), '<p>Bordet är i trä.</p>'));
prov('fråga och svar bort', () =>
  assert.strictEqual(rensa('<h2>Vanliga frågor</h2><p><span>Hur tungt är det?</span></p><p>Vikten står olika.</p><p><span>Vilken färg?</span></p><p>Svart.</p>'),
    '<h2>Vanliga frågor</h2><p><span>Vilken färg?</span></p><p>Svart.</p>'));
prov('avsnitt med rubrik bort', () =>
  assert.strictEqual(rensa('<p>Ingress.</p><h2>Mått som skiljer sig åt</h2><p>Text.</p><h2>Material</h2><p>Stål.</p>'), '<p>Ingress.</p><h2>Material</h2><p>Stål.</p>'));

// Regel 2: enligt ...
prov('enligt specifikationen sist', () =>
  assert.strictEqual(rensa('<p>Nettovikten är 103 kg enligt specifikationen.</p>'), '<p>Nettovikten är 103 kg.</p>'));
prov('enligt punktlistan med kolon', () =>
  assert.strictEqual(rensa('<p>Mått enligt punktlistan: 102,5 x 51,5 cm.</p>'), '<p>Mått: 102,5 x 51,5 cm.</p>'));
prov('enligt specifikationen och måttbilden', () =>
  assert.strictEqual(rensa('<p>Nettovikten är 0,61 kg (1,34 lbs) enligt specifikationen och måttbilden.</p>'), '<p>Nettovikten är 0,61 kg (1,34 lbs).</p>'));
prov('enligt punkterna och en säljbild', () =>
  assert.strictEqual(rensa('<p>Basen är U-formad enligt punkterna och en säljbild.</p>'), '<p>Basen är U-formad.</p>'));
prov('stumt skal tas bort', () =>
  assert.strictEqual(rensa('<p>Skåpet är vitt.</p><p>Användning enligt källan.</p>'), '<p>Skåpet är vitt.</p>'));
prov('etikettrad enligt källan tas bort', () =>
  assert.strictEqual(rensa('<ul><li><p><span>Användning:</span> enligt källan.</p></li><li><p><span>Färg:</span> svart</p></li></ul>'),
    '<ul><li><p><span>Färg:</span> svart</p></li></ul>'));
prov('etikettrad med värde behåller värdet', () =>
  assert.strictEqual(rensa('<ul><li><p><span>Vikt:</span> 12 kg enligt specifikationen</p></li></ul>'), '<ul><li><p><span>Vikt:</span> 12 kg</p></li></ul>'));
prov('fråga och svar med enligt', () =>
  assert.strictEqual(rensa('<p><span>Vad väger den?</span></p><p>4 kg enligt specifikationen.</p>'), '<p><span>Vad väger den?</span></p><p>4 kg.</p>'));

// Regel 3: anger att
prov('punkterna skriver att', () =>
  assert.strictEqual(rensa('<p>Punkterna skriver att skåpet har en förstärkt bas som ska undvika vinglar.</p>'), '<p>Skåpet har en förstärkt bas som ska undvika vinglar.</p>'));
prov('beskrivningen och punktlistan anger att', () =>
  assert.strictEqual(rensa('<p>Beskrivningen och punktlistan anger att varje enhet levereras med ett kalibreringscertifikat.</p>'),
    '<p>Varje enhet levereras med ett kalibreringscertifikat.</p>'));

// Regel 4: anger måttet
prov('specifikationen anger nettovikten', () =>
  assert.strictEqual(rensa('<p>Specifikationen anger nettovikten 12 kg.</p>'), '<p>Nettovikten är 12 kg.</p>'));
prov('specifikationen anger produktmåtten', () =>
  assert.strictEqual(rensa('<p>Specifikationen anger produktmåtten 1262 x 617 x 1585 mm.</p>'), '<p>Produktmåtten är 1262 x 617 x 1585 mm.</p>'));

prov('anger en produktvikt på', () =>
  assert.strictEqual(rensa('<p>Specifikationen anger en produktvikt på 12 kg.</p>'), '<p>Produktvikten är 12 kg.</p>'));
prov('anger ett djup på', () =>
  assert.strictEqual(rensa('<p>Specifikationen anger ett djup på 30 cm.</p>'), '<p>Djupet är 30 cm.</p>'));
prov('anger att med nästlad att-sats lämnas', () => {
  const t = '<p>Beskrivningen anger att tunneln är avsedd för höns och att den skyddar växterna.</p>';
  assert.strictEqual(rensa(t), t);
});
prov('funktionsord blir kvar utan hänvisning', () =>
  assert.strictEqual(rensa('<ul><li><p>Dubbelkolvspump enligt specifikationen</p></li></ul>'), '<ul><li><p>Dubbelkolvspump</p></li></ul>'));
prov('korta egenskaper behålls', () =>
  assert.strictEqual(rensa('<p>Korsformad bas enligt källan</p>'), '<p>Korsformad bas</p>'));

prov('två enligt i samma mening lämnas', () => {
  const t = '<p>600 × 300 mm enligt specifikationen och 63 × 28 cm enligt punkterna.</p>';
  assert.strictEqual(rensa(t), t);
});
prov('två enligt i en etikettrad lämnas', () => {
  const t = '<ul><li><p><span>Last:</span> 152 kg enligt specifikationen (145 kg enligt punkterna)</p></li></ul>';
  assert.strictEqual(rensa(t), t);
});

prov('kvarvarande enligt lämnas', () => {
  const t = '<ul><li><p><span>Last:</span> 5 kg enligt specifikationen (5,5 kg enligt den första punkten)</p></li></ul>';
  assert.strictEqual(rensa(t), t);
});

prov('enligt följt av och lämnas', () => {
  const t = '<p>Dragkraften är 2267 kg (5000 lbs) enligt specifikationen och etiketten.</p>';
  assert.strictEqual(rensa(t), t);
});

// Ska stå kvar
for (const text of [
  '<p>Namnet anger 76 x 170 cm, och specifikationen anger 80 x 170 cm.</p>',
  '<p>Beskrivningen och punktlistan anger att gaffeln inte är lämplig för grävning.</p>',
  '<p>Enligt specifikationen är vikten 12 kg.</p>',
  '<p>Specifikationen anger en produktvikt på 12 kg och måtten 30 x 40 cm.</p>',
  '<p>Källan anger arbetstemperatur från −40 till +80 °C.</p>',
  '<p>Nettovikten är 12 kg.</p>',
  '<p>Tillverkaren anger att stolen tål 120 kg.</p>',
]) {
  prov('kvar: ' + text.slice(0, 40), () => assert.strictEqual(rensa(text), text));
}

// Räknas som lämnad
prov('lämnade räknas', () =>
  assert.strictEqual(rensaKallprat('<p>Källan anger arbetstemperatur från −40 till +80 °C.</p>').lamnade.length, 1));

if (fel.length) { console.error(fel.join('\n')); process.exit(1); }
console.log('prov ok');
