// Tar bort källprat ur en produkttext (Wix plainDescription, HTML).
//
// Leonard 2026-12-13 ("ja gör det"): sidorna ska inte prata om att uppgifter "står olika",
// "skiljer sig åt" eller om vilken källa en uppgift kommer från ("enligt specifikationen",
// "enligt punkterna", "källan anger att …"). Faktan står kvar, hänvisningen går.
//
// Ren funktion utan beroenden, i vanlig JavaScript så att samma fil går att köra både i Node
// (prov-kallprat.js) och inuti ExecuteWixAPI-anropet som städar butiken.
//
//   rensaKallprat(html) -> { html, bort: string[], kortade: string[], omskrivna: string[],
//                            lamnade: string[], tom: boolean }
//
// Fem regler, i den här ordningen, en mening i taget:
//   1. En mening som säger att uppgifter "står olika" eller "skiljer sig åt" tas bort helt, och
//      likaså ett vanliga-frågor-par vars svar gör det, och ett avsnitt vars rubrik gör det.
//   2. "enligt specifikationen/punkterna/punktlistan/beskrivningen/namnet/källan (och en
//      säljbild)" klipps bort ur meningen. Blir det ett stumt skal kvar ("Användning.") tas
//      meningen bort.
//   3. "Källan/Specifikationen/… anger att X." blir "X." med stor bokstav.
//   4. "Specifikationen anger nettovikten 12 kg." blir "Nettovikten är 12 kg."
//   5. Allt annat med en källhänvisning lämnas orört och räknas i `lamnade`.
//
// Rör INTE: meningar med två källhänvisningar ("Namnet anger X, och punktlistan anger Y"),
// "att"-satser med inte/aldrig/också/bara (de har bisatsordföljd och blir fel som huvudsats),
// och "Enligt …" först i meningen.

function ord(m) { return '(?<!\\p{L})(?:' + m + ')(?!\\p{L})'; }

var KALLA = '(?:källan|källorna|specifikationen|beskrivningen|beskrivningarna|punkterna|punktlistan|namnet|titeln|måttbilden|säljbilden|säljbilderna|säljbild)';
var RE_KALLA = new RegExp(ord(KALLA), 'iu');
var RE_OLIKA = new RegExp('står olika|' + ord('uppgifterna(?: om [^.,:;]{1,60})? skiljer sig åt'), 'iu');
var RE_RUBRIK_OLIKA = /skiljer sig åt|står olika/iu;

var ENLIGT = ',?\\s*(?<!\\p{L})enligt (?:källan|specifikationen|beskrivningen|punkterna|punktlistan|namnet|titeln)' +
  '(?: och (?:den |en )?(?:säljbilden|säljbild|måttbilden|specifikationen|beskrivningen|punkterna|punktlistan|namnet))*(?!\\p{L})';
var RE_ENLIGT = new RegExp('\\s*' + ENLIGT, 'giu');
var RE_ENLIGT_OCH = new RegExp(ENLIGT + '\\s+(?:och|samt|eller)\\s+(?!(?:den |en )?(?:säljbilden|säljbild|måttbilden|specifikationen|beskrivningen|punkterna|punktlistan|namnet|källan|titeln))', 'iu');

var RE_ATT = new RegExp('^(?:källan|specifikationen|beskrivningen|namnet|punkterna|punktlistan|titeln)' +
  '(?: och (?:beskrivningen|specifikationen|punkterna|punktlistan|namnet))* (?:anger|skriver|nämner|säger|beskriver) att (.{12,})$', 'iu');
var RE_BISATS = new RegExp(ord('inte|ej|aldrig|alltid|också|även|bara|ofta|redan|endast|heller|gärna|sällan|inga|ingen|inget|just|ju|nog'), 'iu');

var RE_MATT = new RegExp('^(?:källan|specifikationen|beskrivningen|namnet)(?: och (?:beskrivningen|punktlistan|punkterna|specifikationen|namnet))* anger ' +
  '(\\p{L}*(?:vikten|kapaciteten|storleken|måtten|höjden|bredden|längden|djupet|diametern|tjockleken|volymen)) ' +
  '(\\d[\\d\\s.,×x–-]*\\s?(?:kg|g|cm|mm|m|l|liter|W|V|mAh|tum|st|N|kN|ton|Nm|bar|psi)(?: \\([^)]*\\))?)\\.?$', 'iu');

// "Specifikationen anger en produktvikt på 12 kg." -> "Produktvikten är 12 kg." (en-ord med en, ett-ordet djup med ett)
var RE_MATT2 = new RegExp('^(?:källan|specifikationen|beskrivningen|namnet)(?: och (?:beskrivningen|punktlistan|punkterna|specifikationen|namnet))* anger (en|ett) ' +
  '(\\p{L}*(?:vikt|kapacitet|höjd|bredd|längd|diameter|tjocklek|volym|storlek|djup)) på ' +
  '(\\d[\\d\\s.,×x–-]*\\s?(?:kg|g|cm|mm|m|l|liter|W|V|mAh|tum|st|N|kN|ton|Nm|bar|psi)(?: \\([^)]*\\))?)\\.?$', 'iu');
// Ensamma etikettord som blir ett stumt skal när hänvisningen klipps bort ("Användning enligt källan.")
var RE_ETIKETT = /^(?:användning|mått|vikt|material|färg|storlek|kapacitet|ingår|effekt|spänning|höjd|bredd|längd|djup|last|lastkapacitet|nettovikt|produktvikt|produktmått)\.?$/iu;

var FORKORTNINGAR = ['t.ex.', 'bl.a.', 'm.m.', 'm.fl.', 'dvs.', 'osv.', 'inkl.', 'ev.', 'ung.', 'resp.', 'tel.', 'sid.', 'jfr.'];
var PUNKT = '\u0001';
function skydda(s) {
  var ut = s;
  FORKORTNINGAR.forEach(function (f) {
    var re = new RegExp('(^|[\\s(>])' + f.replace(/\./g, '\\.'), 'gi');
    ut = ut.replace(re, function (m, pre) { return pre + f.replace(/\./g, PUNKT); });
  });
  return ut;
}
function delaMeningar(inre) {
  return skydda(inre).split(/(?<=[.!?])\s+(?=[A-ZÅÄÖ<])/).map(function (x) { return x.split(PUNKT).join('.'); });
}
function textAv(html) { return html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); }
function stor(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function antalOrd(s) { return s.split(/\s+/).filter(function (x) { return /\p{L}|\d/u.test(x); }).length; }
function laga(s) { return s.replace(/\s+([.,;:!?])/g, '$1').replace(/\s{2,}/g, ' ').replace(/^[\s,;:]+/, '').trim(); }

// Ger { sats, aktion: 'kvar' | 'bort' | 'kortad' | 'omskriven' | 'lamnad' }
function rensaSats(sats) {
  var ren = textAv(sats);
  if (RE_OLIKA.test(ren)) return { sats: '', aktion: 'bort' };
  if (!RE_KALLA.test(ren)) return { sats: sats, aktion: 'kvar' };
  var utanTagg = !/<[^>]+>/.test(sats);
  // 4. "Specifikationen anger nettovikten 12 kg."
  var mm = RE_MATT.exec(ren);
  if (mm && utanTagg) return { sats: stor(mm[1]) + ' är ' + mm[2].replace(/\s+/g, ' ') + '.', aktion: 'omskriven' };
  var m2 = RE_MATT2.exec(ren);
  if (m2 && utanTagg) {
    var en = m2[1].toLowerCase(), nn = m2[2];
    var ettOrd = /djup$/i.test(nn);
    if ((ettOrd && en === 'ett') || (!ettOrd && en === 'en')) return { sats: stor(nn) + (ettOrd ? 'et' : 'en') + ' är ' + m2[3].replace(/\s+/g, ' ') + '.', aktion: 'omskriven' };
    return { sats: sats, aktion: 'lamnad' };
  }
  // 3. "Källan anger att X."
  var ma = RE_ATT.exec(ren);
  if (ma && utanTagg) {
    var x = ma[1].replace(/\.$/, '');
    if (RE_KALLA.test(x) || RE_BISATS.test(x) || /(?<!\p{L})att(?!\p{L})/iu.test(x) || x.length < 12) return { sats: sats, aktion: 'lamnad' };
    return { sats: stor(x) + '.', aktion: 'omskriven' };
  }
  // 2. "enligt specifikationen"
  if (/^enligt /i.test(ren)) return { sats: sats, aktion: 'lamnad' };
  // Två hänvisningar i samma mening ("152 kg enligt specifikationen (145 kg enligt punkterna)") är två
  // olika uppgifter: tas hänvisningarna bort står värdena kvar utan förklaring. Lämnas orörda.
  if ((sats.match(RE_ENLIGT) || []).length >= 2) return { sats: sats, aktion: 'lamnad' };
  if (RE_ENLIGT_OCH.test(sats)) return { sats: sats, aktion: 'lamnad' };
  var s2 = sats.replace(RE_ENLIGT, '');
  if (s2 !== sats) {
    s2 = laga(s2);
    var r2 = textAv(s2);
    if (RE_KALLA.test(r2) || /(?<!\p{L})enligt(?!\p{L})/iu.test(r2)) return { sats: sats, aktion: 'lamnad' };
    if (RE_ETIKETT.test(r2)) return { sats: '', aktion: 'bort' };
    return { sats: s2, aktion: 'kortad' };
  }
  return { sats: sats, aktion: 'lamnad' };
}

function rensaInre(inre, bort, kortade, omskrivna, lamnade) {
  var kvar = [];
  delaMeningar(inre).forEach(function (d) {
    var r = rensaSats(d);
    if (r.aktion === 'bort') { bort.push(textAv(d)); return; }
    if (r.aktion === 'kortad') { kortade.push(textAv(d) + '  =>  ' + textAv(r.sats)); kvar.push(r.sats); return; }
    if (r.aktion === 'omskriven') { omskrivna.push(textAv(d) + '  =>  ' + textAv(r.sats)); kvar.push(r.sats); return; }
    if (r.aktion === 'lamnad') lamnade.push(textAv(d).slice(0, 160));
    kvar.push(d);
  });
  return kvar.join(' ').trim();
}

function arFraga(inre) { return /^<span[^>]*>[\s\S]*<\/span>$/.test(inre) && !/<\/span>[\s\S]*<span/.test(inre); }

function rensaKallprat(html) {
  var bort = [], kortade = [], omskrivna = [], lamnade = [];
  var original = html;
  // 0. Avsnitt vars rubrik säger att uppgifter står olika / skiljer sig åt tas bort helt.
  var avsnitt = html.split(/(?=<h2>)/).filter(function (d) {
    var m = d.match(/^<h2>([^<]*)<\/h2>/);
    if (m && RE_RUBRIK_OLIKA.test(m[1])) { bort.push('[avsnitt] ' + textAv(d).slice(0, 200)); return false; }
    return true;
  });
  var rest = avsnitt.join('');
  var block = rest.split(/(<h2>[\s\S]*?<\/h2>|<ul>[\s\S]*?<\/ul>|<p>[\s\S]*?<\/p>)/).filter(function (x) { return x !== ''; });
  var ut = [];
  for (var i = 0; i < block.length; i++) {
    var b = block[i];
    if (/^<h2>/.test(b)) { ut.push({ typ: 'h2', html: b }); continue; }
    if (/^<p>/.test(b)) {
      var inre = b.slice(3, -4);
      if (arFraga(inre)) {
        // Fråga: tas bort tillsammans med svaret om svaret säger att uppgifterna står olika.
        var nasta = block[i + 1] || '';
        if (/^<p>/.test(nasta) && RE_OLIKA.test(textAv(nasta))) {
          bort.push('[fråga] ' + textAv(b) + ' => ' + textAv(nasta).slice(0, 200));
          i++;
          continue;
        }
        ut.push({ typ: 'fraga', html: b });
        continue;
      }
      var ny = rensaInre(inre, bort, kortade, omskrivna, lamnade);
      ut.push({ typ: 'p', html: ny ? '<p>' + ny + '</p>' : '', tom: !ny });
      continue;
    }
    if (/^<ul>/.test(b)) {
      var lis = b.match(/<li>[\s\S]*?<\/li>/g) || [];
      var nya = [];
      lis.forEach(function (li) {
        var m = li.match(/^<li>\s*<p>([\s\S]*?)<\/p>\s*<\/li>$/);
        if (!m) { nya.push(li); return; }
        var lab = m[1].match(/^(<span[^>]*>[^<]*<\/span>)\s*([\s\S]*)$/);
        if (lab) {
          // Etikett: värdet rensas för sig. Är det en "står olika"-rad, eller tomt efter rensningen, går hela raden.
          var varde = lab[2];
          if (RE_OLIKA.test(textAv(varde))) { bort.push(textAv(m[1])); return; }
          if (!RE_KALLA.test(textAv(varde))) { nya.push(li); return; }
          if (RE_ENLIGT_OCH.test(varde)) { lamnade.push(textAv(m[1]).slice(0, 160)); nya.push(li); return; }
          if ((varde.match(RE_ENLIGT) || []).length >= 2) { lamnade.push(textAv(m[1]).slice(0, 160)); nya.push(li); return; }
          var v2 = laga(varde.replace(RE_ENLIGT, ''));
          if (v2 !== laga(varde)) {
            if (RE_KALLA.test(textAv(v2)) || /(?<!\p{L})enligt(?!\p{L})/iu.test(textAv(v2))) { lamnade.push(textAv(m[1]).slice(0, 160)); nya.push(li); return; }
            if (!/[\p{L}\d]/u.test(textAv(v2))) { bort.push(textAv(m[1])); return; }
            kortade.push(textAv(m[1]) + '  =>  ' + textAv(lab[1] + ' ' + v2));
            nya.push('<li><p>' + lab[1] + ' ' + v2 + '</p></li>');
            return;
          }
          lamnade.push(textAv(m[1]).slice(0, 160));
          nya.push(li);
          return;
        }
        var nyInre = rensaInre(m[1], bort, kortade, omskrivna, lamnade);
        if (nyInre) nya.push('<li><p>' + nyInre + '</p></li>');
      });
      ut.push({ typ: 'ul', html: nya.length ? '<ul>' + nya.join('') + '</ul>' : '', tom: nya.length === 0 });
      continue;
    }
    ut.push({ typ: 'annat', html: b });
  }
  // Fråga utan svar tas bort.
  for (var q = 0; q < ut.length; q++) {
    if (ut[q].typ !== 'fraga') continue;
    var n = ut[q + 1];
    if ((n && n.typ === 'p' && n.tom) || !n || n.typ === 'h2' || n.typ === 'fraga') { ut[q].html = ''; ut[q].tom = true; }
  }
  // Rubrik utan innehåll tas bort.
  for (var j = 0; j < ut.length; j++) {
    if (ut[j].typ !== 'h2') continue;
    var har = false;
    for (var k = j + 1; k < ut.length && ut[k].typ !== 'h2'; k++) {
      if (ut[k].html && ut[k].html.replace(/\s+/g, '') !== '' && !ut[k].tom) { har = true; break; }
    }
    if (!har) ut[j].html = '';
  }
  var nyHtml = ut.map(function (x) { return x.html; }).join('');
  var forandrad = bort.length + kortade.length + omskrivna.length > 0;
  return { html: forandrad ? nyHtml : original, bort: bort, kortade: kortade, omskrivna: omskrivna, lamnade: lamnade, tom: !textAv(nyHtml) };
}

if (typeof module !== 'undefined') module.exports = { rensaKallprat: rensaKallprat, rensaSats: rensaSats, textAv: textAv };
