// Version 2: alla stycken på sidan har ett nummer (h2, p och li i ordning, utan avsnittet "Det som syns på bilderna").
// plan: { 0: 'ny text' | null, 7: '…', s: 'skötsel', t: ['9'], r: [['fel ord', 'rätt ord']] }. Ren funktion: samma kod körs lokalt och i Wix körmiljö.
function byggOm2(gammal, plan) {
  const RE = /(?<!\p{L})(?:källan|källorna|källans|specifikationen|beskrivningen|beskrivningarna|punkterna|punktlistan|säljbild\p{L}*|måttbilden|produktbilden|produktnamnet|titeln|texterna)(?!\p{L})|(?:första|andra|tredje|fjärde|femte|sjätte|sista|en|en annan) punkten?(?!\p{L})|står olika|nämns inte|anges inte|enligt namnet/iu;
  const RE2 = /utkast|bild(?:en|erna) visar|tillbehörslistan|packbilden|enligt sidan|en punkt(?!\p{L})|punkt(?:en|erna)? anger|sidan (?:följer|utgår|gäller|anger|nämner|återger)|finns ingen uppgift|framgår inte/iu;
  // Meningar som städningen kan lämna trasiga, och hänvisningar till en bild eller text som kunden inte ser.
  const RE3 = /^(?:Ja|Nej) (?!tack)\p{Ll}| och (?:innehållslistan|fotona|fotot|bilderna|bilden|texten|nämner|anger|visar)(?!\p{L})|enligt (?:en |ett |den |det |de |samma )?\p{L}*(?:bild(?:en|erna)?|foto(?:t|na)?|text(?:en|erna)?|specifikation(?:en|er|erna)?|etikett(?:en)?|källan?|listan?|punkt(?:en)?|tabell(?:en)?)(?!\p{L})|\(se (?:text|bild|foto)/u;
  const FET = /^<span style="font-weight: 700">([\s\S]*?)<\/span>\s*([\s\S]*)$/;
  const fel = []; const varna = [];
  const ren = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const fet = (t) => '<span style="font-weight: 700">' + t + '</span>';
  const tal = (s) => (s.replace(/(\d)[\s\u00a0](?=\d{3}(?!\d))/g, '$1').match(/\d+(?:[.,]\d+)?/g) || []).map((x) => x.replace('.', ','));
  const kryss = (s) => s.replace(/(\d)\s*x\s*(?=\d)/g, '$1 × ').replace(/(?<![\d\/,.])((?:\d+ )?\d+\/\d+|\d(?:[\d,. ×–-]*?\d)?) ?tum \((\d[\d,. ×–-]*?) ?(mm|cm|m)\)/g, '$2 $3 ($1 tum)')
    .replace(/(?<![\d\/,.])(\d+(?:[,.]\d+)?) fot \((?:omräknat )?((?:cirka |ca )?[\d,]+ ?(?:meter|m|cm))\)/g, '$2 ($1 fot)')
    .replace(/, och (behövs|krävs) (ing(?:a|en|et)(?: extra| särskild[at]?| särskilt| speciella?| speciellt| professionella?)? \p{L}+)/gu, ', och $2 $1').replace(/^Ja (ingår|finns|följer) /, 'Ja, det $1 ').replace(/en fritt fallhöjd/g, 'en fri fallhöjd');
  const kanda = new Set([...tal(ren(gammal.replace(/<\/(p|li|h2)>/g, ' '))), ...(plan.t || []), '1', '2']);
  // En tabell med två spalter blir en vanlig lista: "Vikt" + "2,4 kg" blir "Vikt: 2,4 kg".
  const lista = (h) => h.replace(/<table>([\s\S]*?)<\/table>/g, (m, i) => '<ul>' + [...i.matchAll(/<td>(?:<p>)?([\s\S]*?)(?:<\/p>)?<\/td>\s*<td>(?:<p>)?([\s\S]*?)(?:<\/p>)?<\/td>/g)].map((r) => '<li><p><span style="font-weight: 700">' + r[1] + ':</span> ' + r[2] + '</p></li>').join('') + '</ul>');
  gammal = lista(gammal);
  let kvar = gammal; const nod = []; let sek = ''; let hoppa = false; let nr = 0;
  const ny = (t, x) => ({ t, x, fore: kryss(x), sek, i: nr++ });
  for (const m of gammal.matchAll(/<h2>([\s\S]*?)<\/h2>|<ul>([\s\S]*?)<\/ul>|<(p|h3)>([\s\S]*?)<\/\3>/g)) {
    kvar = kvar.replace(m[0], '');
    if (m[1] !== undefined) { sek = ren(m[1]); hoppa = sek === 'Det som syns på bilderna'; if (!hoppa) nod.push(ny('h2', m[1])); continue; }
    if (hoppa) continue;
    if (m[2] === undefined) { nod.push(ny(m[3], m[4])); continue; }
    if (ren(m[2].replace(/<li>[\s\S]*?<\/li>/g, ''))) fel.push('okänd lista');
    nod.push({ t: 'ul', li: [...m[2].matchAll(/<li>(?:<p>)?([\s\S]*?)(?:<\/p>)?<\/li>/g)].map((y) => ny('li', y[1])) });
  }
  if (ren(kvar)) fel.push('okänd uppbyggnad: ' + ren(kvar).slice(0, 40));
  const alla = nod.flatMap((x) => (x.t === 'ul' ? x.li : [x])); const flagg = [];
  for (const b of alla) {
    const t = ren(b.x); const p = plan[b.i]; const f = b.x.match(FET);
    if (RE.test(t) || RE2.test(t)) { flagg.push(b.i); if (p === undefined) { fel.push('saknar text till ' + b.i + ': ' + t.slice(0, 50)); continue; } }
    if (p === undefined) continue;
    if (p === null) { b.bort = true; continue; }
    const e = p.match(/^([^:?]{2,70}):\s(.+)$/);
    if (b.t === 'li' && b.sek === 'Tekniska specifikationer') { if (!e) fel.push('etiketten saknas: ' + p.slice(0, 40)); else b.x = fet(esc(e[1]) + ':') + ' ' + esc(e[2]); }
    else if (b.t === 'li' && f && e) b.x = fet(esc(e[1]) + ':') + ' ' + esc(e[2]);
    else if (b.t === 'p' && f && !f[2]) b.x = fet(esc(p));
    else b.x = esc(p);
  }
  for (const k of Object.keys(plan)) if (/^\d+$/.test(k) && +k >= nr) fel.push('numret finns inte: ' + k);
  for (const [fran, till] of plan.r || []) { let n = 0; for (const b of alla) if (!b.bort && b.x.includes(fran)) { b.x = b.x.split(fran).join(till); n++; } if (!n) fel.push('hittar inte: ' + fran); }
  let ut = nod.map((x) => (x.t === 'ul' ? { ...x, li: x.li.filter((y) => !y.bort) } : x)).filter((x) => !x.bort && !(x.t === 'ul' && !x.li.length));
  const h = (x, r) => x && x.t === 'h2' && r.test(ren(x.x)); const VF = /^Vanliga frågor$/;
  const fraga = (x) => x && x.t === 'p' && /\?$/.test(ren(x.x)) && FET.test(x.x);
  const f0 = ut.findIndex((x) => h(x, VF));
  ut = ut.filter((x, i) => !(i > f0 && f0 >= 0 && fraga(x) && (!ut[i + 1] || ut[i + 1].t === 'h2' || fraga(ut[i + 1]))));
  if (plan.s) {
    if (ut.some((x) => h(x, /^Användning och skötsel$/))) fel.push('skötsel finns redan');
    const v = ut.findIndex((x) => h(x, VF)); if (v < 0) fel.push('Vanliga frågor saknas'); else ut.splice(v, 0, { t: 'h2', x: 'Användning och skötsel' }, { t: 'p', x: esc(plan.s) });
  }
  ut = ut.filter((x, i) => !(x.t === 'h2' && (!ut[i + 1] || ut[i + 1].t === 'h2')));
  ut.forEach((x) => { if (x.t === 'ul') x.li.forEach((y) => { y.x = kryss(y.x); }); else x.x = kryss(x.x); });
  const html = ut.map((x) => (x.t === 'ul' ? '<ul>' + x.li.map((y) => '<li><p>' + y.x + '</p></li>').join('') + '</ul>' : '<' + x.t + '>' + x.x + '</' + x.t + '>')).join('');
  const block = ut.flatMap((x) => (x.t === 'ul' ? x.li : [x])).map((x) => ren(x.x));
  for (const t of block) { if (RE.test(t) || RE2.test(t)) fel.push('källprat kvar: ' + t.slice(0, 70)); if (RE3.test(t)) fel.push('trasig mening: ' + t.slice(0, 70)); if (/\s[,.](?!\d)|\.\.|\bnull\b|undefined/.test(t)) fel.push('skrivfel: ' + t.slice(0, 60)); }
  const nya = [...new Set(tal(block.join(' ')))].filter((x) => !kanda.has(x)); if (nya.length) fel.push('tal som inte stod på sidan: ' + nya.join(' '));
  const rub = ut.filter((x) => x.t === 'h2').map((x) => ren(x.x)); const ord = ['Egenskaper', 'Tekniska specifikationer', 'Användning och skötsel', 'Vanliga frågor']; const plats = ord.map((r) => rub.indexOf(r));
  const fanns = (r) => new RegExp('<h2>\\s*' + r + '\\s*</h2>').test(gammal); const egna = fanns('Egenskaper'); // äldre sidor saknar ibland en flik eller listan: bara det som fanns krävs
  ord.forEach((r, i) => { if (plats[i] < 0 && !fanns(r)) return; if (plats[i] < 0) fel.push('fliken saknas: ' + r); else if (i && plats[i] < plats[i - 1]) fel.push('fel ordning: ' + r); });
  if (ut[0]?.t !== 'p') fel.push('ingressen saknas'); else if (block[0].length > 400) varna.push('ingress ' + block[0].length + ' tecken');
  const eg = ut[ut.findIndex((x) => h(x, /^Egenskaper$/)) + 1]; if (!egna) ; else if (eg?.t !== 'ul' || eg.li.length < 4) fel.push('färre än fyra egenskaper');
  else eg.li.slice(0, 4).forEach((y) => { if (ren(y.x).length > 60) varna.push('lång punkt ' + ren(y.x).length + ': ' + ren(y.x).slice(0, 40)); });
  const fr = ut.findIndex((x) => h(x, VF)); let fragor = 0; for (let i = fr + 1; fr >= 0 && i < ut.length && ut[i].t !== 'h2'; i++) if (fraga(ut[i])) fragor++; if (fragor < 4) varna.push(fragor + ' frågor');
  const kvarnr = new Set(ut.flatMap((x) => (x.t === 'ul' ? x.li : [x])).map((x) => x.i)); const slut = Object.fromEntries(alla.map((b) => [b.i, kvarnr.has(b.i) ? b.x : null]));
  return { html, fel, varna, flagg, alla, slut, skotsel: plan.s, text: block.join('\n') };
}
if (typeof module !== 'undefined') module.exports = { byggOm2 };
