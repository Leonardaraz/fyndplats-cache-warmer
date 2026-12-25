// node spara.cjs <fil med svaret från las> [fler filer] : sparar de gamla svaren i gamla-svar.jsonl och visar vad regeln gör med dem.
// En rad per produkt: [adress, plats i texten, det gamla svaret, det nya svaret eller null]
const fs = require('fs'); const path = require('path'); const { gunzipSync } = require('zlib'); const { utanBildfragan } = require('./regel.cjs'); const EGNA = require('./egna-svar.cjs');
const ut = path.join(__dirname, 'gamla-svar.jsonl'); const finns = new Map(); const nya = {}; const kolla = []; let lasta = 0;
if (fs.existsSync(ut)) for (const l of fs.readFileSync(ut, 'utf8').split('\n')) if (l) finns.set(JSON.parse(l)[0], l);
const B = '<p><span style="font-weight: 700">Vad visas på bilderna?</span></p>'; const fore = finns.size;
for (const f of process.argv.slice(2)) {
  const ra = JSON.parse(fs.readFileSync(f, 'utf8')); const s = ra.result || ra; const rader = JSON.parse(gunzipSync(Buffer.from(s.gz, 'base64')).toString('utf8'));
  if (rader.length !== s.antal) throw new Error('svaret är kapat: ' + f);
  lasta += s.lasta; console.log(path.basename(f), 'lästa', s.lasta, 'med frågan', s.antal, 'okända', s.okanda.length, 'fler sidor:', Boolean(s.cursor));
  for (const [slug, plats, svar] of rader) {
    const u = utanBildfragan('<h2>Vanliga frågor</h2>' + (svar.startsWith('!') ? svar.slice(1) : B + '<p>' + svar + '</p>'), EGNA[slug]);
    if (u.vad === 'okand') throw new Error('regeln känner inte igen ' + slug);
    if (u.nytt) nya[u.nytt] = (nya[u.nytt] || 0) + 1;
    else for (const m of u.gammalt.split(/(?<=[.!?])\s+(?=[A-ZÅÄÖ])/)) if (/ing[åa]r|medf[öo]lj|f[öo]ljer\b|separat|avvik|variera|\bobs\b|observera|skilj|gäller|stämmer|\binte\b|\bköp|beställ|leverer|endast/i.test(m)) kolla.push(slug + ': ' + m);
    finns.set(slug, JSON.stringify([slug, plats, svar, u.nytt]));
  }
}
fs.writeFileSync(ut, [...finns.values()].join('\n') + '\n');
console.log('lästa', lasta, '| sparade', finns.size, 'varav nya', finns.size - fore, '| får ett nytt svar', Object.values(nya).reduce((a, b) => a + b, 0));
for (const [t, n] of Object.entries(nya)) console.log('NYTT', n, t);
console.log('meningar att läsa själv:', kolla.length); for (const k of kolla) console.log(' -', k);
