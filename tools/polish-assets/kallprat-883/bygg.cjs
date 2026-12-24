// Byter styckena som pratar om källan mot färdig text. Ren funktion: samma kod körs lokalt i provet och i Wix körmiljö.
// plan: { 0: 'text' | null, 1: …, ny: { 'gammal text': 'ny' | null }, skotsel: '…', tal: ['9'] }
// eller { byt: [['gammal delsträng', 'ny'], …] } för en sida där bara några ord är fel: resten av sidan rörs inte.
function byggOm(gammal, plan) {
  const RE = /(?<!\p{L})(?:källan|källorna|källans|specifikationen|beskrivningen|beskrivningarna|punkterna|punktlistan|säljbild\p{L}*|måttbilden|produktbilden|produktnamnet|titeln|texterna)(?!\p{L})|(?:första|andra|tredje|fjärde|femte|sjätte|sista|en|en annan) punkten?(?!\p{L})|står olika|nämns inte|anges inte|enligt namnet/iu;
  const RE2 = /utkast|(?<!\p{L})foto(?:n|na|t)?(?!\p{L})|bild(?:en|erna) visar|tillbehörslistan|packbilden|enligt sidan|en punkt(?!\p{L})|punkt(?:en|erna)? anger|sidan (?:följer|utgår|gäller|anger|nämner|återger)|finns ingen uppgift|framgår inte/iu;
  const FET = /^<span style="font-weight: 700">([\s\S]*?)<\/span>\s*([\s\S]*)$/;
  const fel = []; const varna = [];
  const ren = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const tal = (s) => (s.replace(/(\d)[\s\u00a0](?=\d{3}(?!\d))/g, '$1').match(/\d+(?:[.,]\d+)?/g) || []).map((x) => x.replace('.', ','));
  const kanda = new Set([...tal(ren(gammal.replace(/<\/(p|li|h2)>/g, ' '))), ...(plan.tal || [])]);
  if (plan.byt) {
    let html = gammal;
    for (const [fran, till] of plan.byt) { const n = html.split(fran).length - 1; if (n !== 1) fel.push('står ' + n + ' gånger: ' + fran.slice(0, 50)); else html = html.replace(fran, () => till); }
    const rader = html.replace(/<\/(p|li|h2|h3)>/g, '\n').split('\n').map(ren).filter(Boolean);
    for (const t of rader) if (RE.test(t) || RE2.test(t)) fel.push('källprat kvar: ' + t.slice(0, 70));
    const nya = [...new Set(tal(rader.join(' ')))].filter((x) => !kanda.has(x)); if (nya.length) fel.push('tal som inte stod på sidan: ' + nya.join(' '));
    return { html, fel, varna, text: rader.join('\n'), bort: gammal.length - html.length };
  }
  // 1. Läs in. Allt måste kännas igen, annars rörs sidan inte.
  let kvar = gammal; const nod = [];
  for (const m of gammal.matchAll(/<h2>([\s\S]*?)<\/h2>|<ul>([\s\S]*?)<\/ul>|<p>([\s\S]*?)<\/p>/g)) {
    kvar = kvar.replace(m[0], '');
    if (m[1] !== undefined) nod.push({ t: 'h2', x: m[1] });
    else if (m[2] !== undefined) {
      const li = [...m[2].matchAll(/<li>(?:<p>)?([\s\S]*?)(?:<\/p>)?<\/li>/g)].map((y) => ({ t: 'li', x: y[1] }));
      if (ren(m[2].replace(/<li>[\s\S]*?<\/li>/g, ''))) fel.push('okänd lista');
      nod.push({ t: 'ul', li });
    } else nod.push({ t: 'p', x: m[3] });
  }
  if (ren(kvar)) fel.push('okänd uppbyggnad: ' + ren(kvar).slice(0, 40));
  // 2. Byt.
  const satt = (b, ny) => {
    const f = b.x.match(FET); const e = ny.match(/^([^:?]{2,70}):\s(.+)$/);
    if (b.t === 'li' && f && e) b.x = '<span style="font-weight: 700">' + esc(e[1]) + ':</span> ' + esc(e[2]);
    else if (b.t === 'li' && f && b.sek === 'Tekniska specifikationer') fel.push('etiketten saknas: ' + ny.slice(0, 40));
    else if (b.t === 'p' && f && !f[2]) b.x = '<span style="font-weight: 700">' + esc(ny) + '</span>';
    else b.x = esc(ny);
  };
  let sek = ''; for (const x of nod) { if (x.t === 'h2') sek = ren(x.x); else if (x.t === 'ul') for (const y of x.li) y.sek = sek; }
  let n = 0; const anvand = new Set();
  const alla = nod.flatMap((x) => (x.t === 'ul' ? x.li : [x]));
  for (const b of alla) {
    const t = ren(b.x);
    if (RE.test(t)) {
      const ny = plan[n];
      if (ny === undefined) fel.push('saknar text till #' + n + ': ' + t.slice(0, 50)); else if (ny === null) b.bort = true; else satt(b, ny);
      n++;
    } else if (plan.ny && Object.hasOwn(plan.ny, t)) {
      anvand.add(t); if (plan.ny[t] === null) b.bort = true; else satt(b, plan.ny[t]);
    }
  }
  const ant = Object.keys(plan).filter((k) => /^\d+$/.test(k)).length;
  if (ant !== n) fel.push('planen har ' + ant + ' rader, sidan ' + n);
  for (const k of Object.keys(plan.ny || {})) if (!anvand.has(k)) fel.push('hittar inte: ' + k.slice(0, 50));
  let ut = nod.map((x) => (x.t === 'ul' ? { ...x, li: x.li.filter((y) => !y.bort) } : x)).filter((x) => !x.bort && !(x.t === 'ul' && !x.li.length));
  // 3. Avsnittet som beskriver bilderna går bort: kunden ser dem.
  const h = (x, r) => x.t === 'h2' && r.test(ren(x.x));
  const b0 = ut.findIndex((x) => h(x, /^Det som syns på bilderna$/)); if (b0 >= 0) { let e = b0 + 1; while (e < ut.length && ut[e].t !== 'h2') e++; ut.splice(b0, e - b0); }
  // 4. Fråga utan svar och rubrik utan text går bort.
  const fraga = (x) => x && x.t === 'p' && /\?$/.test(ren(x.x)) && FET.test(x.x);
  const f0 = ut.findIndex((x) => h(x, /^Vanliga frågor$/));
  ut = ut.filter((x, i) => !(i > f0 && f0 >= 0 && fraga(x) && (!ut[i + 1] || ut[i + 1].t === 'h2' || fraga(ut[i + 1]))));
  if (plan.skotsel) {
    if (ut.some((x) => h(x, /^Användning och skötsel$/))) fel.push('skötsel finns redan');
    const v = ut.findIndex((x) => h(x, /^Vanliga frågor$/)); if (v < 0) fel.push('Vanliga frågor saknas');
    else ut.splice(v, 0, { t: 'h2', x: 'Användning och skötsel' }, { t: 'p', x: esc(plan.skotsel) });
  }
  ut = ut.filter((x, i) => !(x.t === 'h2' && (!ut[i + 1] || ut[i + 1].t === 'h2')));
  const kryss = (s) => s.replace(/(\d)\s*x\s*(?=\d)/g, '$1 × '); ut.forEach((x) => { if (x.t === 'ul') x.li.forEach((y) => { y.x = kryss(y.x); }); else x.x = kryss(x.x); });
  const html = ut.map((x) => (x.t === 'ul' ? '<ul>' + x.li.map((y) => '<li><p>' + y.x + '</p></li>').join('') + '</ul>' : '<' + x.t + '>' + x.x + '</' + x.t + '>')).join('');
  // 5. Pröva.
  const block = ut.flatMap((x) => (x.t === 'ul' ? x.li : [x])).map((x) => ren(x.x));
  for (const t of block) { if (RE.test(t) || RE2.test(t)) fel.push('källprat kvar: ' + t.slice(0, 70)); if (/\s[,.]|\.\.|\bnull\b|undefined/.test(t)) fel.push('skrivfel: ' + t.slice(0, 60)); }
  const nya = [...new Set(tal(block.join(' ')))].filter((x) => !kanda.has(x)); if (nya.length) fel.push('tal som inte stod på sidan: ' + nya.join(' '));
  const rub = ut.filter((x) => x.t === 'h2').map((x) => ren(x.x)); const ord = ['Egenskaper', 'Tekniska specifikationer', 'Användning och skötsel', 'Vanliga frågor']; const plats = ord.map((r) => rub.indexOf(r));
  ord.forEach((r, i) => { if (plats[i] < 0) fel.push('fliken saknas: ' + r); else if (i && plats[i] < plats[i - 1]) fel.push('fel ordning: ' + r); });
  if (ut[0]?.t !== 'p') fel.push('ingressen saknas'); else if (block[0].length > 400) varna.push('ingress ' + block[0].length + ' tecken');
  const eg = ut[ut.findIndex((x) => h(x, /^Egenskaper$/)) + 1]; if (eg?.t !== 'ul' || eg.li.length < 4) fel.push('färre än fyra egenskaper');
  else eg.li.slice(0, 4).forEach((y) => { if (ren(y.x).length > 60) varna.push('lång punkt ' + ren(y.x).length + ': ' + ren(y.x).slice(0, 40)); });
  const fr = ut.findIndex((x) => h(x, /^Vanliga frågor$/)); let fragor = 0; for (let i = fr + 1; fr >= 0 && i < ut.length && ut[i].t !== 'h2'; i++) if (fraga(ut[i])) fragor++; if (fragor < 4) varna.push(fragor + ' frågor');
  return { html, fel, varna, text: block.join('\n'), bort: gammal.length - html.length };
}
if (typeof module !== 'undefined') module.exports = { byggOm };
