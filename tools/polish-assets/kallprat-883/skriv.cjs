// Det som skickas till butiken: bara de stycken som ändras, plus en kontrollsumma på hela den nya texten.
// lagg() är samma lilla funktion lokalt och i Wix körmiljö. Stämmer inte summan skrivs sidan inte.
function summa(t) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) {
    const c = t.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
function lagg(html, plan) {
  const FET = /^<span style="font-weight: 700">([\s\S]*?)<\/span>\s*([\s\S]*)$/;
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const fet = (t) => '<span style="font-weight: 700">' + t + '</span>';
  const kryss = (s) => s.replace(/(\d)\s*x\s*(?=\d)/g, '$1 × ').replace(/(?<![\d\/,.])((?:\d+ )?\d+\/\d+|\d(?:[\d,. ×–-]*?\d)?) ?tum \((\d[\d,. ×–-]*?) ?(mm|cm|m)\)/g, '$2 $3 ($1 tum)')
    .replace(/(?<![\d\/,.])(\d+(?:[,.]\d+)?) fot \((?:omräknat )?((?:cirka |ca )?[\d,]+ ?(?:meter|m|cm))\)/g, '$2 ($1 fot)')
    .replace(/, och (behövs|krävs) (ing(?:a|en|et)(?: extra| särskild[at]?| särskilt| speciella?| speciellt| professionella?)? \p{L}+)/gu, ', och $2 $1').replace(/^Ja (ingår|finns|följer) /, 'Ja, det $1 ').replace(/en fritt fallhöjd/g, 'en fri fallhöjd');
  let nr = 0;
  let sek = '';
  let hoppa = false;
  let ut = '';
  const byt = (t, x) => {
    const i = nr++;
    if ((plan.x || []).includes(i)) return null;
    const p = plan[i];
    if (p === undefined) return kryss(x);
    const f = x.match(FET);
    const e = p.match(/^([^:?]{2,70}):\s(.+)$/);
    if (t === 'li' && e && (f || sek === 'Tekniska specifikationer')) return kryss(fet(esc(e[1]) + ':') + ' ' + esc(e[2]));
    if (t === 'p' && f && !f[2]) return kryss(fet(esc(p)));
    return kryss(esc(p));
  };
  const lista = (h) => h.replace(/<table>([\s\S]*?)<\/table>/g, (m, i) => '<ul>' + [...i.matchAll(/<td>(?:<p>)?([\s\S]*?)(?:<\/p>)?<\/td>\s*<td>(?:<p>)?([\s\S]*?)(?:<\/p>)?<\/td>/g)].map((r) => '<li><p><span style="font-weight: 700">' + r[1] + ':</span> ' + r[2] + '</p></li>').join('') + '</ul>');
  for (const m of lista(html).matchAll(/<h2>([\s\S]*?)<\/h2>|<ul>([\s\S]*?)<\/ul>|<(p|h3)>([\s\S]*?)<\/\3>/g)) {
    if (m[1] !== undefined) {
      sek = m[1].replace(/<[^>]+>/g, '').trim();
      hoppa = sek === 'Det som syns på bilderna';
      if (hoppa) continue;
      if (plan.s && sek === 'Vanliga frågor') ut += '<h2>Användning och skötsel</h2><p>' + kryss(esc(plan.s)) + '</p>';
      const x = byt('h2', m[1]);
      if (x !== null) ut += '<h2>' + x + '</h2>';
    } else if (hoppa) continue;
    else if (m[2] !== undefined) {
      const li = [...m[2].matchAll(/<li>(?:<p>)?([\s\S]*?)(?:<\/p>)?<\/li>/g)].map((y) => byt('li', y[1])).filter((y) => y !== null);
      if (li.length) ut += '<ul>' + li.map((y) => '<li><p>' + y + '</p></li>').join('') + '</ul>';
    } else {
      const x = byt(m[3], m[4]);
      if (x !== null) ut += '<' + m[3] + '>' + x + '</' + m[3] + '>';
    }
  }
  return ut;
}
// r = svaret från byggOm2. Ger { nr: 'ny text', x: [borttagna], s: 'skötsel' } med bara det som skiljer sig från den gamla sidan.
function kortPlan(gammal, r) {
  const FET = /^<span style="font-weight: 700">([\s\S]*?)<\/span>\s*([\s\S]*)$/;
  const av = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const orord = {}; const bort = [];
  // Orörda stycken: samma sida byggd utan plan, stycke för stycke.
  for (const b of r.alla) orord[b.i] = b.fore;
  const k = {};
  for (const b of r.alla) {
    const nu = r.slut[b.i];
    if (nu === null) { bort.push(b.i); continue; }
    if (nu === orord[b.i]) continue;
    const f = nu.match(FET);
    k[b.i] = av(f ? (f[1] + (f[2] ? ' ' + f[2] : '')) : nu);
  }
  if (bort.length) k.x = bort;
  if (r.skotsel) k.s = r.skotsel;
  return k;
}
const text = (t) => "'" + t.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
// En rad att klistra in i anropet: 'slug': ['summa', { … }],
function rad(slug, gammal, r) {
  const k = kortPlan(gammal, r);
  return text(slug) + ': [' + text(summa(r.html)) + ', { ' + Object.entries(k).map(([n, v]) => n + ': ' + (Array.isArray(v) ? '[' + v.join(', ') + ']' : text(v))).join(', ') + ' }]';
}
module.exports = { summa, lagg, kortPlan, rad };
