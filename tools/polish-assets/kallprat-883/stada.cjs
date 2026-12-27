// Tar bort talet om källan ur en produkttext och behåller faktan. Ren funktion, samma kod lokalt och i Wix körmiljö.
// alla = byggOm2(html, {}).alla. Ger en plan { nummer: 'ny text' | null } som byggOm2 kan bygga av.
// Principen: en mening som inte går att skriva om säkert tas bort. Talen står kvar i specifikationen.
// tappat (valfri lista) får det som togs bort utan ersättning, så att en människa kan läsa det.
function stadaPlan(alla, tappat) {
  const tapp = (x) => { if (tappat) tappat.push(x); };
  const ren = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
  const stor = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const ETT = '(?:(?:produktens|sidans|källans|rubriken i|den) )?(?:ursprungliga |beskrivande |tekniska |engelska )?(?:specifikation(?:en|stabellen)?|produktspecifikationen|beskrivning(?:en|arna)|produktbeskrivningen|punktlist(?:an|orna)|punkterna|titeln|namnet|produktnamnet|namn|rubriken|texten|texterna|text|källan|källorna|utkastets text|utkastet|(?:en|den|ett|flera|andra|några)?(?: (?:första|andra|tredje|fjärde|femte|sjätte|sista|annan))? ?(?:säljbild(?:en|er|erna)?|måttbild(?:en|er|erna)?|måttritning(?:en|ar|arna)?|produktbild(?:en|er|erna)?|tillbehörsbild(?:en|er|erna)?|monteringsbild(?:en|er|erna)?|packbild(?:en|er|erna)?|bild(?:en|er|erna)?|foto(?:t|n|na)?|punkt(?:en|er)?)|tabellen|tillbehörslistan|innehållslistan|innehållsförteckningen|leveranslistan|packlistan|packningslistan|faktarutan|säljtexten|produkttexten|källtexten|tillverkaren|leverantören|säljaren|sidan)';
  const SRC = '(?:' + ETT + '(?:, ' + ETT + ')*(?: och ' + ETT + ')?(?: (?:i|på) (?:specifikationen|punktlistan|beskrivningen|källan|en säljbild|säljbilden|en av bilderna|bilden|bilderna))?)';
  const VERB = '(?:anger|angav|skriver|nämner|säger|visar|listar|kallar|beskriver|uppger|ritar|markerar|jämför|rekommenderar|lovar|räknar upp|föreslår|återger|uppmanar)';
  const ADV = '(?: också| även| dessutom| bara| däremot| själv| i stället)?';
  const DEL = new RegExp('(^|, och |, medan |, men |; | och | medan |, )(?:(ja|nej), )?(' + SRC + ' )?(' + VERB + ')' + ADV + '( att)? ', 'giu');
  const KALLA = new RegExp('(?<!\\p{L})' + SRC + ' ' + VERB + '(?!\\p{L})', 'iu');
  const ENL = new RegExp(',? (?:enligt|i|på|från) ' + SRC + '(?!\\p{L})(?:, som (?:ritar|anger|visar|skriver|markerar|nämner|sätter)[^.()]*)?', 'giu');
  const MITT = new RegExp('(?:, och|, men|,| och|;) (?:enligt|i|på|från) ' + SRC + ',? (?!och |men |medan |som |samt |till |för |med )\\p{Ll}+ .*$', 'iu');
  const PRAT = /(?<!\p{L})(?:källan|källorna|källans|specifikationen|beskrivningen|beskrivningarna|punkterna|punktlistan|säljbild\p{L}*|måttbilden|produktbilden|produktnamnet|titeln|texterna|utkastets?|ursprungliga namn)(?!\p{L})|(?:första|andra|tredje|fjärde|femte|sjätte|sista|en|en annan) punkten?(?!\p{L})|står olika|nämns inte|anges inte|enligt namnet|bild(?:en|erna) visar|fotona? visar|tillbehörslistan|packbilden|enligt sidan|punkt(?:en|erna)? anger|sidan (?:följer|utgår|gäller|anger|nämner|återger|skriver)|finns ingen uppgift|framgår inte|anges (?:till|som|olika)|uppgift(?:en|erna)|gäller här|ingen siffra|ingen framgångsgrad|ingen pappersvikt|(?:källorna|punkterna) säger|inget värde|utan siffra|inget mått|inga mått|ingen vikt|beskrivande text|specifikationens|enligt en punkt(?!\p{L})|notering om|ej tillämplig|utan att (?:förklara|ange|nämna|säga|skriva)|inte stämmer|stämmer inte överens|går isär|motsäger|(?:lodräta|vågräta|sneda|två|övre|nedre|korta|långa) pil(?:en|arna)|på bilderna|i bild|(?<!\p{L})(?:bild|foto)(?:en|erna|t|na)?(?: \p{L}+){0,5} visar|i stället för \d|\d snöre|på flera sätt/iu;
  const VERBKVAR = /(?<!\p{L})(?:anger|angav|skriver|nämner|uppger|ritar|räknar upp)(?!\p{L})/iu; const MATARE = /display|skärm|mätar|indikator|lampa|skala|visare|märkning|pennan|printer|skrivare/iu;
  const DALIG = (x) => PRAT.test(x) || (VERBKVAR.test(x) && !MATARE.test(x));
  const META = /^(?:Sidan|Måtten står|Måtten skiljer|Uppgifterna|Siffrorna|Källorna|(?:Det|Den|De) (?:lägre|högre) |De (?:två|olika) |Båda (?:uppgifterna|värdena|måtten)|Värdena|Namnen|Här (?:används|gäller)|Skillnaden)/u;
  const forsta = ren((alla[0] || { x: '' }).x); const g = forsta.match(/(?:^Det här är |^Den här |^Det här )(ett set|ett par|en uppsättning|ett paket|en|ett|\p{L}+|\d+)/u);
  const PRON = !g ? 'Den' : /^(?:ett set|ett par|en uppsättning|ett paket)$/.test(g[1]) ? 'De' : g[1] === 'ett' ? 'Det' : g[1] === 'en' ? 'Den' : 'De';
  const utanKalla = (t) => {
    let u = t.replace(new RegExp('(\\d[^.;]*?) enligt ' + SRC + '(?:,? (?:och|men|medan)|,) (?:[^.;()]|\\([^()]*\\))*? enligt ' + SRC, 'giu'), '$1');
    u = u.replace(/\(([^()]*)\)/g, (m, i) => { const r = i.replace(ENL, ''); if (r === i) return m; return /^(?:cirka |ca |omräknat )?[\d,.\s×–-]+ ?(?:lbs|lb|tum|fot|°F|gallon|oz|"|cm|mm|m|kg)/i.test(r) ? '(' + r.trim() + ')' : ''; });
    return u.replace(ENL, '').replace(/\s+([,.])/g, '$1').replace(/\s+/g, ' ').trim();
  };
  // "att den inte behöver X och att den kan Y" → "den behöver inte X och den kan Y"
  const huvudsats = (t) => {
    const flytta = (s) => s.replace(/och inte (lätt |enkelt )?(går|blir|kan|ska|behöver|har|får|lossnar|glider|repar|skadar|rostar|bleknar|tappar)(?!\p{L})/gu, 'och $2 inte $1').replace(/ {2,}/g, ' ').replace(/^((?:\S+ ){1,7}?)(inte|aldrig|alltid|även|också|endast|bara|lätt|enkelt|samtidigt|automatiskt) (kan|ska|bör|får|måste|är|har|går|\p{Ll}{2,}(?:er|ar|år|ör|s))(?=[ .,]|$)/u, (h, f, a, v) => (/(?:^| )(?:där|som|om|när|eftersom|att|innan|tills|är|har|kan|ska|går|får|gör|ger|passar|tål|och) /.test(f) ? h : f + v + ' ' + a));
    return t.split(/(,? och att |, att )/).map((d, i) => (i % 2 ? (d.includes('och') ? ' och ' : ', ') : flytta(d))).join('');
  };
  const VARDE = '(?:\\d|-\\d|−\\d|Ø|±|minus |plus |cirka |ca |upp till |omkring |under |över |minst |högst |max |från |DC |AC |Q\\d|[A-ZÅÄÖ]{2,}|svart|vit|grå|blå|röd|grön|gul|brun|beige|rosa|orange|silver|guld|stål|rostfritt|kolstål|aluminium|plast|trä|polyester|nylon|gummi|glas|mässing|koppar|galvaniserat|legerat|gjutjärn|järn|bomull|PVC|ABS|massivt|MDF|spånskiva|härdat)';
  const AMNE = 'stål|rostfritt|kolstål|aluminium|plast|trä|polyester|nylon|gummi|glas|mässing|koppar|galvaniserat|gjutjärn|järn|bomull|PVC|ABS|PP|PE|HDPE|LLDPE|PU|EVA|TPE|MDF|spånskiva|plywood|konstläder|läder|canvas|oxfordtyg|tyg|glasfiber|silikon|massivt|segjärn|legerat|härdat|zinklegering|bambu|gran|furu|akryl|akacia';
  const DEF = '(?:(?:den|det|de) )?(?:\\p{Ll}+ ){0,2}?\\p{Ll}{2,}(?:en|et|an|na|ln|rn|kn)';
  const NPDEF = new RegExp('^(' + DEF + ') (' + VARDE + '.*)$', 'u');
  const snygga = (x) => x.replace(/,\s*(?=[.,])/g, '').replace(/\.{2,}/g, '.').replace(/ inte (ingår|behövs|krävs|finns|medföljer)(?=[.,]|$)/g, ' $1 inte').replace(/(?:, )?men att (\p{L}+) (\p{L}+) inte/gu, ', men $1 $2 inte').replace(/Inga extra behövs verktyg/g, 'Inga extra verktyg behövs');
  let sek = '';
  const np = (t, svar) => {
    let m = t.match(/^(.*?)(?:,| och) att (.+)$/); if (m) { const a = np(m[1], svar); return [a, stor(huvudsats(m[2]))].filter(Boolean).join('. '); }
    m = t.match(/(\d+) minuters? (?:installation|montering|installationstid|monteringstid)/) || t.match(/(?:installation|montering|installationstid|monteringstid)(?: på)? (\d+) minuter/); if (m) return 'Monteringen tar omkring ' + m[1] + ' minuter';
    m = t.match(/^(?:upp till )?([\d,]+) kg per (hylla|våning|nivå|plan|hyllplan|låda|krok)$/); if (m && !svar) return 'Varje ' + m[2] + ' bär ' + m[1] + ' kg';
    m = t.match(/^(\S+) (?:monteringssteg|installationssteg)(.*)$/); if (m) return 'Monteringen sker i ' + m[1] + ' steg' + m[2];
    if (svar && /^(?:\d|cirka|upp till|minst|högst|från|en |ett |två|tre|fyra|fem|sex|sju|åtta|nio|tio|minus|DC|AC)/i.test(t)) return stor(t);
    m = t.match(/^(.+?(?:en|et|na|an|storlek|mått|vikt|höjd|bredd|längd|diameter|djup)) som ((?:cirka |upp till )?\d.*)$/); if (m) return stor(m[1]) + ' är ' + m[2];
    m = t.match(/^(\p{Ll}+(?:en|et)) (\p{Ll}+(?:erad|rad|ad|isk|blank|matt|laddad|bunden|lös))$/u); if (m) return stor(m[1]) + ' är ' + m[2];
    m = t.match(/^(.*), ([^,]+) och ((?:\d+|en|ett|två|tre|fyra) \p{Ll}{4,}.*)$/u) || (NPDEF.test(t) && t.match(/^()(.+?) och ((?:\d+|en|ett|två|tre|fyra) \p{Ll}{4,}.*)$/u)); if (m && NPDEF.test(m[1] || m[2]) && !/^\d+ (?:meter|liter|grader|gram|minuter|timmar|procent|fot)/.test(m[3])) return [np(m[1] ? m[1] + ' och ' + m[2] : m[2], svar), np(m[3], false)].filter(Boolean).join('. ');
    m = t.match(NPDEF); if (m && !new RegExp('^(?:' + AMNE + '|barn)(?!\\p{L})', 'u').test(m[1]) && !/^(?:vatten|inget|annat|sidan|utan|från|mellan|innan|sedan)/.test(m[1])) return stor(m[1]) + (/(?:arna|erna|orna|måtten)$/.test(m[1]) ? ' är ' : ' är ') + m[2];
    m = t.match(new RegExp('^(.+?)(?:,| och) (' + DEF + ' ' + VARDE + '.*)$', 'u')); if (m && /^(?:en|ett|två|tre|fyra|fem|sex|sju|åtta|nio|tio|\d)/.test(m[1])) { const a = np(m[1], svar); const c = np(m[2], svar); return [a, c].filter(Boolean).join('. ') || null; }
    m = t.match(/^kompatibilitet med (.+)$/); if (m) return PRON + (PRON === 'De' ? ' är kompatibla med ' : PRON === 'Det' ? ' är kompatibelt med ' : ' är kompatibel med ') + m[1];
    m = t.match(/^(?:användning|bruk) för (.+)$/); if (m) return PRON + (PRON === 'De' ? ' är avsedda för ' : PRON === 'Det' ? ' är avsett för ' : ' är avsedd för ') + m[1];
    m = t.match(/^(?:användning|bruk) ((?:i|på|vid|till|både) .+)$/); if (m) return PRON + (PRON === 'De' ? ' är avsedda för användning ' : PRON === 'Det' ? ' är avsett för användning ' : ' är avsedd för användning ') + m[1];
    if (svar) return stor(t);
    if (/material/i.test(sek) && !/ som |\d (?:kg|mm|cm)|:/.test(t) && new RegExp('^(?:\\p{Ll}+t )?(?:' + AMNE + ')', 'u').test(t)) return 'Materialet är ' + t;
    if (/^(?:automatisk|digital|elektrisk|hydraulisk|pneumatisk|inbyggd|integrerad|justerbar|steglös|avtagbar|löstagbar|dubbel|enkel|trådlös|magnetisk|förstärkt|uppladdningsbar|hopfällbar|vridbar|halkfri|vattentät|förbättrad|tydlig|bred|stor|tjock)t? \p{L}{4,}/u.test(t) && !/^\S+ (?:och|eller|med|för|i|på) /.test(t)) return PRON + ' har ' + t;
    if (/^(?:\p{Ll}+(?:a|ande|ende|e) ){1,3}[\p{L}-]{4,}(?:ar|er|or|n|r|hål|hjul|band|fack|lås|stöd|ben|kanter|skenor)(?!\p{L})/u.test(t) && !/^(?:samma|andra|båda|alla|vilka|inga|olika|många) /.test(t)) return PRON + ' har ' + t;
    if (/^(?:en|ett) (?:\p{Ll}+ )?(?:design|utformning|användning|installation|montering|lämplighet|passform|jämförelse|bild|vy|kombination)\b/u.test(t)) return /design|utformning/.test(t) ? PRON + ' har ' + t : null;
    if (/^(?:cirka |upp till )?\d[\d,. ×–-]*(?:till [\d,. ]+)? ?(?:mm|cm|m|kg|g|W|kW|V|l|liter|tum|fot|lbs|A|Hz|rpm|dB|°C|grader|minuter|timmar|%|procent)(?![\p{L}])/u.test(t)) return null;
    if (/^(?:en|ett|två|tre|fyra|fem|sex|sju|åtta|nio|tio|tolv|\d+) /.test(t)) return (/ingår|innehåll|leverans|tillbehör|paket/i.test(sek) ? 'I leveransen ingår ' : PRON + ' har ') + t;
    return null;
  };
  const mening = (m0, svar, efter) => {
    let m = m0.replace(/[.]$/, '').trim(); if (META.test(m)) return null;
    let e = m.match(new RegExp('^Enligt ' + SRC + ',? (.+)$', 'iu'));
    if (e && /^(?:ingår|medföljer|följer) (?!inte|inga)/.test(e[1])) { const sats = 'I leveransen ingår ' + e[1].replace(/^(?:ingår|medföljer|följer) /, '').replace(/ med$/, ''); return DALIG(sats) ? null : sats; }
    if (e) { const r = e[1].match(/^(\p{Ll}+) ((?:paket [A-Z]|(?:den|det|de) \p{L}+[ae] \p{L}+(?:en|et|an|na|n|t)|du|man|den|det|de|inga? \p{L}+|(?:en|ett) \p{L}+|(?:den|det|de) \p{L}+ ?\p{L}*|\p{L}{2,}(?:en|et|n|t|na|a)))(?=[ ,.]|$)(.*)$/u); if (!r) return null; const sats = stor(r[2]) + ' ' + r[1] + r[3]; return DALIG(sats) ? null : sats; }
    e = m.match(new RegExp('^(För|Till|Med) ([^,.]{2,45}?) ' + VERB + ' ' + SRC + ADV + '( att)? (.+)$', 'iu'));
    if (e) { const u = utanKalla(e[4].split(/, (?:och|medan) /)[0]); const q = e[1] + ' ' + e[2] + ' gäller ' + (e[3] ? 'att ' : '') + u; return DALIG(q) || KALLA.test(q) || !u ? null : q; }
    m = m.replace(MITT, '').replace(/,? (?:och|men|så|medan|där|som) (?:också )?sidan (?!av |om |på )\p{L}+ [^.]*$/iu, '').replace(/,? och (?:foto|bild) \d+$/iu, '').replace(/ som (?:den|det|de) (?:märker|anger|beskriver|kallar) som (?=\p{Ll})/gu, ' som är '); if (!m) return null;
    if (!KALLA.test(m)) { const u = utanKalla(m); return !u || DALIG(u) ? null : u; }
    const delar = []; let sista = 0; let forra = null; DEL.lastIndex = 0; let t;
    while ((t = DEL.exec(m))) {
      if (!t[3] && !(forra && /och/.test(t[1]))) continue;
      const fore = m.slice(sista, t.index).trim(); if (forra) forra.text = fore; else if (fore) delar.push({ fri: true, text: fore });
      forra = { bind: t[1], jn: t[2], src: (t[3] || (forra && forra.src) || '').trim(), verb: t[4].toLowerCase(), att: !!t[5], text: '' }; delar.push(forra); sista = DEL.lastIndex;
    }
    if (!forra) return null; forra.text = m.slice(sista).trim();
    const ut = []; let harTal = false; let antal = 0;
    for (const d of delar) {
      const text = utanKalla(d.text.replace(/^,\s*|,$/g, '')); if (!text) continue;
      if (d.fri) { if (DALIG(text) || !/ /.test(text)) { tapp(text); continue; } ut.push(stor(text)); harTal = harTal || /\d/.test(text); antal++; continue; }
      if (/medan|men/.test(d.bind) && antal) { tapp(text); continue; }
      if (/^(?:visar|jämför|ritar|markerar|kallar|lovar|föreslår)$/.test(d.verb) && !d.att) continue;
      if (/^(?:listar|räknar upp)$/.test(d.verb) && !svar && !/ingår|innehåll|leverans|tillbehör|paket/i.test(sek)) continue;
      if (svar && antal && !d.att) { tapp(text); continue; }
      if (antal && /\d/.test(text) && harTal) { tapp(text); continue; }
      if (/(?:titeln|namn)/i.test(d.src) && !/ och |,/.test(d.src) && !d.att && (antal || efter || /\d/.test(text)) && !(svar && !efter && !antal)) continue;
      if (svar && efter && !d.att) continue;
      let s = d.att ? stor(huvudsats(text)) : d.verb === 'rekommenderar' ? null : np(text, svar); if (!s) { tapp(text); continue; } if (d.att && /^(?:uppmanar|rekommenderar)$/.test(d.verb) && /^\p{L}+a (?!är|har|kan|ska)/u.test(text)) s = 'Tänk på att ' + text;
      if (d.jn) s = stor(d.jn) + ', ' + (/^(?:en|ett) /i.test(s) ? PRON.toLowerCase() + ' har ' : '') + (/^[A-ZÅÄÖ]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
      if (DALIG(s)) { tapp(s); continue; } ut.push(s); antal++; harTal = harTal || /\d/.test(text);
    }
    return ut.length ? ut.join('. ') : null;
  };
  const stycke = (t, svar) => { const ut = []; for (const m of t.split(/(?<=[.!?])\s+(?=[A-ZÅÄÖ0-9])/)) { const s = mening(m, svar, ut.length > 0); if (!s) continue; const o = (x) => x.toLowerCase().match(/[\p{L}\d,]{4,}/gu) || []; const har = new Set(ut.flatMap(o)); const w = o(s); if (ut.includes(s) || (w.length > 3 && w.filter((x) => har.has(x)).length / w.length > 0.74)) continue; ut.push(s); if (svar && ut.length >= 3) break; } for (let i = 1; i < ut.length; i++) { const h = PRON + ' har '; if (ut[i].startsWith(h) && ut[i - 1].startsWith(h) && !/ som |:|\. /.test(ut[i - 1] + ut[i]) && (ut[i - 1] + ut[i]).length < 190) { ut[i - 1] += (/ och /.test(ut[i - 1]) ? ', och ' : ' och ') + ut[i].slice(h.length); ut.splice(i--, 1); } }
    return ut.length ? ut.map((s) => s.replace(/[,;]\s*$/, '')).join('. ').replace(/\.\.+/g, '.') + '.' : null; };
  let fraga = ''; let bildfraga = -9; const plan = {}; const rader = {}; const lagst = /last|belast|kapacitet|bär|vikt per|tål/i;
  const tal1 = (s) => { const m = s.replace(/(\d) (?=\d{3})/g, '$1').match(/\d+(?:,\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : null; };
  for (const b of alla) {
    const t = ren(b.x); if (/\?$/.test(t)) fraga = t; if (/\?$/.test(t) && /bild(?:en|erna)|foto/i.test(t)) { plan[b.i] = null; bildfraga = b.i; continue; }
    if (!(PRAT.test(t) || KALLA.test(t))) {
      if (bildfraga === b.i - 1) { plan[b.i] = null; continue; } if (b.t === 'li' && b.sek === 'Tekniska specifikationer') { const k = t.split(':')[0].toLowerCase(); rader[k] = rader[k] || { i: b.i, v: t.slice(k.length + 1).trim(), fast: true }; } continue; }
    if (b.t === 'h2') { const h = utanKalla(t); plan[b.i] = PRAT.test(h) || !h ? 'Användning' : h; continue; }
    if (b.t === 'li') {
      const e = t.match(/^([^:?]{2,90}):\s(.+)$/);
      if (!e) { const u = KALLA.test(t) ? null : utanKalla(t); plan[b.i] = u && !PRAT.test(u) ? stor(u) : null; continue; }
      const et = stor(utanKalla(e[1]).replace(/,.*$/, '')); let v = KALLA.test(e[2]) ? (stycke(e[2], true) || '').replace(/\.$/, '') : utanKalla(e[2]); if (!v || PRAT.test(v) || PRAT.test(et)) { plan[b.i] = null; continue; }
      if (b.sek !== 'Tekniska specifikationer') { plan[b.i] = et + ': ' + v; continue; }
      const k = et.toLowerCase(); let f = rader[k];
      if (!f && /last|belast|bärförmåga|viktkapacitet/i.test(et) && /\d/.test(v)) { const n = Object.keys(rader).find((q) => /last|belast|bärförmåga|viktkapacitet/i.test(q) && /\d/.test(rader[q].v)); if (n) { plan[b.i] = null; continue; } }
      if (f) { const a = tal1(f.v); const c = tal1(v); if (!f.fast && lagst.test(et) && a !== null && c !== null && c < a && c > a / 2) { plan[f.i] = et + ': ' + v; f.v = v; } plan[b.i] = null; continue; }
      rader[k] = { i: b.i, v }; plan[b.i] = et + ': ' + v; continue;
    }
    if (/\?$/.test(t)) { plan[b.i] = PRAT.test(t) ? null : t; continue; }
    if (bildfraga === b.i - 1) { plan[b.i] = null; continue; }
    sek = b.sek; let sv = stycke(t, b.sek === 'Vanliga frågor');
    if (sv && b.sek === 'Vanliga frågor' && /^(?:Går|Är|Har|Kan|Ingår|Följer|Finns|Passar|Tål|Klarar)(?!.* eller )/.test(fraga) && !/^(?:Ja|Nej)/.test(sv) && !/(?<!\p{L})(?:är|har|kan|ska|går|ingår|inte|passar|finns|tål|behövs|krävs|följer|bär|sitter|rymmer|utan|väger|klarar|ger|gör|står|används)(?!\p{L})/u.test(sv.split('. ')[0])) {
      const st = (x) => (x.toLowerCase().match(/\p{L}{4,}/gu) || []).map((w) => w.slice(0, 5)); const fs = new Set(st(fraga));
      if (st(sv.split('. ')[0]).some((w) => fs.has(w))) sv = 'Ja, ' + (/^[A-ZÅÄÖ]{2}|^[A-Z]\d/.test(sv) ? sv : sv.charAt(0).toLowerCase() + sv.slice(1)); else { tapp(fraga + ' ' + sv); sv = null; }
      if (sv && /^Ja, (?:\p{L}+ ?){1,2}\.( De ingår\.)?$/u.test(sv)) sv = 'Ja.';
    }
    if (sv) sv = snygga(sv); plan[b.i] = sv; if (!sv && t) tapp('(tomt ' + b.i + ')');
  }
  // Ingressen börjar med varan: "Det här är ett svart skåp …" blir "Svart skåp …".
  if (alla[0] && plan[0] !== null) {
    const f = plan[0] === undefined ? ren(alla[0].x) : plan[0]; const m = f.match(/^Det här är (?:(?=ett par |två |tre |fyra |fem |sex |sju |åtta |nio |tio |tolv |\d)|(?:en|ett) (?!par ))([\s\S]+)$/u);
    if (m) plan[0] = stor(m[1]);
  }
  return plan;
}
if (typeof module !== 'undefined') module.exports = { stadaPlan };
