// node spara.cjs <fil med svaret från las> [fler filer] : sparar de gamla svaren i gamla-svar.jsonl och skriver vad regeln skulle göra.
// En rad per produkt: [adress, plats i texten, det gamla svaret, det nya svaret eller null]
const fs = require('fs'); const path = require('path'); const { utanBildfragan, SJALVKLART } = require('./regel.cjs');
const ut = path.join(__dirname, 'gamla-svar.jsonl'); const finns = new Map();
if (fs.existsSync(ut)) for (const l of fs.readFileSync(ut, 'utf8').split('\n')) if (l) finns.set(JSON.parse(l)[0], l);
const r = { lasta: 0, bort: 0, ersatt: 0, okand: 0 }; const nya = {}; const andra = {}; const okanda = []; let fler = 0;
for (const f of process.argv.slice(2)) { const s = JSON.parse(fs.readFileSync(f, 'utf8')); for (const k of Object.keys(r)) r[k] += s.r[k]; okanda.push(...s.okanda); for (const [q, n] of Object.entries(s.andra || {})) andra[q] = (andra[q] || 0) + n;
  for (const [, slug, plats, svar, nytt] of s.rader) { if (nytt) nya[nytt] = (nya[nytt] || 0) + 1; if (!finns.has(slug)) { finns.set(slug, JSON.stringify([slug, plats, svar, nytt])); fler++; } }
  console.log(path.basename(f), s.r, 'markör kvar:', Boolean(s.cursor), s.ms + ' ms'); }
fs.writeFileSync(ut, [...finns.values()].join('\n') + '\n');
console.log('sparade', finns.size, 'varav nya', fler, '| okända former', okanda.length, r); fs.writeFileSync(path.join(process.env.UT || '/tmp', 'okanda.json'), JSON.stringify(okanda, null, 1));
fs.writeFileSync(path.join(process.env.UT || '/tmp', 'nya-svar.txt'), Object.entries(nya).sort((a, b) => b[1] - a[1]).map(([t, n]) => n + ' ' + t).join('\n'));
console.log('andra frågor om bilder:'); for (const [q, n] of Object.entries(andra).sort((a, b) => b[1] - a[1]).slice(0, 60)) console.log(n, q);
