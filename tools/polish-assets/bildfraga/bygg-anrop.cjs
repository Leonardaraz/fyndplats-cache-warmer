// Bygger koden som körs mot Wix, med regeln ur regel.cjs inklistrad ordagrant.
//   node bygg-anrop.cjs las <högst rader> [markör]       läser bara: de gamla svaren, packade
//   node bygg-anrop.cjs skriv <högst antal> <sidor> [markör]   skriver plainDescription, 100 produkter per anrop, och läser tillbaka
const fs = require('fs'); const path = require('path');
const regel = fs.readFileSync(path.join(__dirname, 'regel.cjs'), 'utf8').replace(/^\/\/.*\n/gm, '').replace(/\nmodule\.exports[\s\S]*$/, '\n').trim();
const egna = JSON.stringify(require('./egna-svar.cjs'), null, 2);
const [lage, ...a] = process.argv.slice(2); const M = (x) => JSON.stringify(x || null);
const sok = `
  const vanta = (ms) => new Promise((r) => setTimeout(r, ms));
  // Aldrig i synkarnas fönster: Aosom 12-29 var tredje timme, VEVOR 45-57 varje timme (UTC), med marginal.
  const fonster = () => {
    const d = new Date();
    const m = d.getUTCMinutes();
    return (m >= 43 && m <= 57) || (d.getUTCHours() % 3 === 0 && m >= 9 && m <= 29);
  };
  const nastaSida = async () => {
    const search = cursor
      ? { cursorPaging: { limit: 100, cursor } }
      : { filter: { visible: true }, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: { limit: 100 } };
    const svar = await wix.request({ method: 'POST', url: 'https://www.wixapis.com/stores/v3/products/search', body: { search, fields: ['PLAIN_DESCRIPTION'] } });
    const c = svar.data.pagingMetadata && svar.data.pagingMetadata.cursors;
    cursor = (c && c.next) || null;
    sidor++;
    return svar.data.products || [];
  };`;
const las = () => `async function() {
  const FRAGAN = 'Vad visas på bilderna?';
  const RADER = ${Number(a[0]) || 1200};
  let cursor = ${M(a[1])};
  let sidor = 0;
${sok}
  if (fonster()) return 'synkfönster';
  const start = Date.now();
  const rader = [];
  const okanda = [];
  let lasta = 0;
  const M = /<p[^>]*>\\s*<(span|strong|b)\\b[^>]*>\\s*Vad visas på bilderna\\?\\s*<\\/\\1>\\s*<\\/p>\\s*<p[^>]*>((?:(?!<\\/?p\\b)[\\s\\S])*)<\\/p>/;
  const FORM = '<p><span style="font-weight: 700">Vad visas på bilderna?</span></p><p>';
  do {
    for (const p of await nastaSida()) {
      lasta++;
      const h = p.plainDescription || '';
      if (!h.includes(FRAGAN)) continue;
      const m = M.exec(h);
      if (!m) { okanda.push(p.slug); continue; }
      rader.push([p.slug, m.index, m[0].startsWith(FORM) ? m[2] : '!' + m[0]]);
    }
  } while (cursor && rader.length < RADER && Date.now() - start < 100000);
  // Wix verktyg kapar ett svar vid 100 000 tecken. Raderna packas därför med gzip, högst ungefär 1 200 åt gången.
  const strom = new Blob([JSON.stringify(rader)]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(strom).arrayBuffer());
  let b = '';
  for (let i = 0; i < bytes.length; i += 4096) b += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return { lasta, antal: rader.length, okanda, ms: Date.now() - start, cursor, gz: btoa(b) };
}`;
const skriv = () => `async function() {
${regel}
const EGNA = ${egna};
  let cursor = ${M(a[2])};
  let sidor = 0;
${sok}
  if (fonster()) return 'synkfönster';
  const start = Date.now();
  const HOGST = ${Number(a[0])};
  const kor = [];
  const okanda = [];
  let lasta = 0;
  let fore = cursor;
  // Hela sidor i taget: en sida som inte ryms under HOGST tas av nästa anrop.
  do {
    fore = cursor;
    const sida = [];
    for (const p of await nastaSida()) {
      lasta++;
      const u = utanBildfragan(p.plainDescription || '', EGNA[p.slug]);
      if (u.vad === 'okand') okanda.push(p.slug);
      if (u.vad === 'bort' || u.vad === 'ersatt') sida.push({ id: p.id, slug: p.slug, revision: p.revision, ny: u.html, vad: u.vad });
    }
    if (kor.length + sida.length > HOGST) {
      if (!kor.length) kor.push(...sida.slice(0, HOGST));
      cursor = fore;
      break;
    }
    kor.push(...sida);
  } while (cursor && sidor < ${Number(a[1])} && Date.now() - start < 60000);
  const fel = [];
  const skrivna = [];
  for (let i = 0; i < kor.length; i += 100) {
    if (fonster()) { fel.push('synkfönster efter ' + skrivna.length); break; }
    const del = kor.slice(i, i + 100);
    const body = { products: del.map((x) => ({ product: { id: x.id, revision: x.revision, plainDescription: x.ny } })), returnEntity: false };
    try {
      const svar = await wix.request({ method: 'POST', url: 'https://www.wixapis.com/stores/v3/bulk/products/update', body });
      for (const u of svar.data.results || []) {
        const m = u.itemMetadata || {};
        const x = del.find((y) => y.id === m.id) || del[m.originalIndex];
        if (m.success) skrivna.push(x); else fel.push([x && x.slug, m.error && m.error.code]);
      }
    } catch (e) { fel.push(String((e && e.message) || e).slice(0, 200)); break; }
    await vanta(700);
  }
  await vanta(2500);
  const nu = {};
  for (let i = 0; i < skrivna.length; i += 100) {
    const ids = skrivna.slice(i, i + 100).map((x) => x.id);
    const svar = await wix.request({ method: 'POST', url: 'https://www.wixapis.com/stores/v3/products/query', body: { query: { filter: { id: { $in: ids } }, cursorPaging: { limit: 100 } }, fields: ['PLAIN_DESCRIPTION'] } });
    for (const p of svar.data.products || []) nu[p.id] = p;
  }
  const avvikande = skrivna.filter((x) => !nu[x.id] || nu[x.id].plainDescription !== x.ny || nu[x.id].visible !== true).map((x) => x.slug);
  return { lasta, skulleSkrivas: kor.length, bort: kor.filter((x) => x.vad === 'bort').length, ersatt: kor.filter((x) => x.vad === 'ersatt').length, skrivna: skrivna.length, lika: skrivna.length - avvikande.length, avvikande: avvikande.slice(0, 20), fel: fel.slice(0, 20), okanda, ms: Date.now() - start, cursor };
}`;
process.stdout.write(lage === 'las' ? las() : lage === 'skriv' ? skriv() : (() => { throw new Error('las eller skriv'); })());
