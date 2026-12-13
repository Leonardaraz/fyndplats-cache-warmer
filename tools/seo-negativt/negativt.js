// Tar bort negativa formuleringar ur en produkttext (Wix plainDescription, HTML).
//
// Leonards regel 2026-12-13: vi skriver inga negativa saker på produktsidor.
// Aldrig "Det finns ingen uppgift om …", "Källan innehåller ingen …", "Sidan
// lovar ingen …", "Sidan bekräftar inte …" eller liknande luckor och friskrivningar.
//
// Ren funktion utan beroenden, skriven i vanlig JavaScript så att samma fil kan
// köras både i Node (test) och inuti ExecuteWixAPI-anropet som städar butiken.
//
//   rensaNegativt(html) -> { html, borttagna: string[], kortade: string[], tom: boolean }
//
// Tre nivåer:
//   1. En mening som BÖRJAR negativt tas bort helt.
//   2. En mening med ett positivt huvud och en negativ bisats kortas av vid
//      bisatsen ("Namnet anger 76 x 170 cm, och det finns ingen uppgift om djupet."
//      blir "Namnet anger 76 x 170 cm.").
//   3. Stycken, listposter, vanliga-frågor-par och rubriker som blir tomma tas bort.
//
// Rör INTE (☠️ den första versionen gjorde det och tog 2026-12-13 bort riktiga fakta på
// ca hundra sidor innan det upptäcktes):
//   - egenskaper hos varan: "Det finns ingen motor att ladda", "Materialet innehåller inga
//     ftalater", "Paketet innehåller inte batterier", "Stolen saknar armstöd", "Ingen
//     montering krävs", "Montering: ingen", "Armstöd: Saknas"
//   - "ingår inte" (vad som inte följer med är köpinformation)
//   - "högra sidan har inga hyllplan" (sidan = produktens sida, inte vår sida)
// Regeln tar bara luckor i uppgifterna: "Det finns ingen uppgift/angiven/intyg …", "Källan
// innehåller ingen …", "Sidan lovar/bekräftar inte …", "anges inte", "framgår inte", "är inte
// angiven", "kan inte garanteras". En mening som inte går att korta rent tas bort helt.

// \b i JavaScript känner inte igen å, ä och ö som bokstäver, så ordgränserna skrivs
// med \p{L} och regexen kompileras med flaggan u.
function ord(m) { return '(?<!\\p{L})(?:' + m + ')(?!\\p{L})'; }

var SUBJEKT = '(?:källan|specifikationen|beskrivningen|beskrivningarna|punkterna|punktlistan|namnet|titeln|säljbilden|säljbilderna|måttbilden|produktdata|produktdatan|bilderna|bilden|fotona|fotot|foton|underlaget)';
var VERB = '(?:innehåller|anger|nämner|saknar|har|säger|listar|skriver|lovar|bekräftar|återger|garanterar|ger|visar|specificerar|beskriver|redovisar|förklarar)';
var NEG = '(?:inte|ingen|inget|inga|ej)';

// Början av en negativ sats. Används både för "börjar meningen" och "bisats mitt i".
// "väljer" och "utgår från" (motstridiga uppgifter) ingår MEDVETET inte: det är en
// egen fråga som Leonard avgör.
var NEGSATS = [
  // "Det finns ingen uppgift om X", "Det finns inga angivna mått". Bara luckor i uppgifterna.
  // "Det finns ingen motor att ladda" är en egenskap hos varan och står kvar.
  'det (?:finns|fanns) (?:ingen|inga|inget) (?:\\p{L}+ )?(?:uppgift\\p{L}*|information\\p{L}*|angiv\\p{L}+|intyg\\p{L}*|dokumentation\\p{L}*|belägg|provning\\p{L}*|källa|källor|data)',
  SUBJEKT + ' ' + VERB + ' (?:därför |dessutom |heller )?' + NEG,
  // "sidan" är bara vår egen sida, inte "högra sidan har inga hyllplan".
  '(?<!(?:högra|vänstra|främre|bakre|övre|nedre|undre|ena|andra|båda|korta|långa|smala|breda|motsatta|lilla|stora|yttre|inre) )sidan (?:lovar|bekräftar|återger|anger|nämner|garanterar|specificerar|redovisar|beskriver|förklarar|innehåller|säger|saknar) (?:därför |dessutom |heller )?' + NEG,
  '(?<!(?:högra|vänstra|främre|bakre|övre|nedre|undre|ena|andra|båda|korta|långa|smala|breda|motsatta|lilla|stora|yttre|inre) )sidan ' + NEG + ' (?:lovar|bekräftar|återger|anger|nämner|garanterar|specificerar|redovisar|beskriver|förklarar)',
  'vi (?:anger|skriver|nämner|lovar|bekräftar) (?:därför |dessutom |heller )?(?:inte|ingen|inget|inga)',
  SUBJEKT + ' ' + NEG + ' ' + VERB,
  '(?:nämner|redovisar|specificerar|förklarar|listar) (?:ingen|inga|inget|inte)',
  '(?:bekräftar|lovar|garanterar) (?:därför |dessutom )?(?:inte|ingen|inget|inga|varken)',
  'kan inte garanteras',
  'garanteras inte',
  'anges (?:inte|ingen|inga|inget)',
  'framgår inte',
  '(?:ingen|inga) (?:uppgift|uppgifter|information) (?:om|finns|är|på)',
  'uppgift(?:en|er|erna)? (?:om [^.]{0,60} )?saknas',
  '(?:uppgiften|uppgifterna|informationen) saknas',
  'saknas (?:uppgift|uppgifter|information)',
  '(?:är|var) (?:inte|ej) (?:angiv\\p{L}+|specificerad\\p{L}*|uppgiv\\p{L}+)',
  'återges inte',
  'återger inte'
].map(ord);
var RE_NEGSATS = new RegExp('(?:' + NEGSATS.join('|') + ')', 'iu');

// Meningen slängs helt var den än står i meningen.
var HELA = [
  'återges inte som (?:ett )?löfte(?:n|t)?',
  'återger inte som (?:ett )?löfte(?:n|t)?',
  'skrivs inte',
  'är källans eg(?:en|na) (?:påståenden?|uppgift(?:er)?)',
  'återger uppgifterna med sin källa',
  'det som saknas i uppgifterna',
  'vilket inte är en rimlig',
  'vi gissar inte(?: fram)?',
  'vi skriver ingen'
].map(ord);
var RE_HELA = new RegExp('(?:' + HELA.join('|') + ')|^påståendena att [^.]*är källans|^användning enligt källan\\.?$|^sidan (?:nämner|återger|anger) (?:båda|alla|alla värdena|alla uppgifterna|båda uppgifterna|de andra|det andra)\\.?$', 'iu');

var FORKORTNINGAR = ['t.ex.', 'bl.a.', 'm.m.', 'm.fl.', 'dvs.', 'osv.', 'inkl.', 'ev.', 'ung.', 'resp.', 'tel.', 'sid.', 'jfr.'];
var PUNKT = '\u0001';

function skyddaForkortningar(s) {
  var ut = s;
  FORKORTNINGAR.forEach(function (f) {
    var re = new RegExp('(^|[\\s(>])' + f.replace(/\./g, '\\.'), 'gi');
    ut = ut.replace(re, function (m, pre) { return pre + f.replace(/\./g, PUNKT); });
  });
  return ut;
}
function aterstallForkortningar(s) { return s.split(PUNKT).join('.'); }

function delaMeningar(inre) {
  var s = skyddaForkortningar(inre);
  var delar = s.split(/(?<=[.!?])\s+(?=[A-ZÅÄÖ<])/);
  return delar.map(aterstallForkortningar);
}

function textAv(html) { return html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); }

// Ger { sats: tom sträng | kortad mening, aktion: 'kvar' | 'kortad' | 'bort' }
function rensaMening(mening) {
  var ren = textAv(mening);
  if (RE_HELA.test(ren)) return { sats: '', aktion: 'bort' };
  var m = RE_NEGSATS.exec(ren);
  if (!m) return { sats: mening, aktion: 'kvar' };
  // Friskrivningar som "vilket sidan inte återger" och "bekräftar inte att" gäller
  // just det huvudet påstår. Då tas hela meningen bort, annars blir påståendet kvar
  // utan sin friskrivning.
  if (/(?<!\p{L})(?:återge[rs]|bekräftar)(?!\p{L})/iu.test(m[0])) return { sats: '', aktion: 'bort' };
  // En negativ sats utan eget subjekt ("sockeltyp anges inte", "kan inte garanteras") sitter
  // i meningens egen sats och går inte att klippa bort utan att lämna en bit mening.
  var egetSubjekt = new RegExp('^(?:det (?:finns|fanns)|' + SUBJEKT + '|sidan|vi)(?!\\p{L})', 'iu').test(m[0]);
  if (!egetSubjekt) return { sats: '', aktion: 'bort' };
  // Negativ sats i början (efter ev. inledande ord) -> hela meningen bort.
  var fore = ren.slice(0, m.index).replace(/[\s,;:–-]+$/, '');
  if (fore.length < 25) return { sats: '', aktion: 'bort' };
  // Positivt huvud: skär vid bindeordet närmast före den negativa satsen.
  var huvud = fore.replace(/(?:,\s*)?(?:(?<!\p{L})(?:och|men|så|medan|eftersom|vilket|samt|utan att)(?!\p{L})\s*)?(?:(?<!\p{L})(?:det|den|sidan|källan)(?!\p{L})\s*)?$/iu, '').replace(/[\s,;:]+$/, '');
  if (huvud.length < 25) return { sats: '', aktion: 'bort' };
  // Huvudet får inte sluta mitt i en uppräkning eller med ett bindeord.
  if (/(?<!\p{L})(?:och|men|samt|eller|att|som|vilket|så)$/iu.test(huvud)) return { sats: '', aktion: 'bort' };
  if (/[—–:;,-]$/.test(huvud)) return { sats: '', aktion: 'bort' };
  // Ett huvud som bara pratar om underlaget eller bilderna, utan siffra, har ingen mening kvar utan sin lucka.
  if (/(?<!\p{L})(?:underlaget|bilden|bilderna|förpackningen|källan)(?!\p{L})/iu.test(huvud) && !/\d/.test(huvud)) return { sats: '', aktion: 'bort' };
  // Behåll HTML-formateringen om meningen har taggar: klipp i klartexten bara om taggfri.
  // Ett huvud om att uppgifter skiljer sig åt hör ihop med luckan och blir obegripligt utan den.
  if (/skiljer sig åt|står olika|inte lika stora|säger emot|stämmer inte/iu.test(huvud)) return { sats: '', aktion: 'bort' };
  // Ett huvud som bara refererar till en källa (utan en siffra att stå på) tas bort helt.
  if (/^(?:källan|specifikationen|beskrivningen|beskrivningarna|punkterna|punktlistan|titeln|titlarna|säljbilden|en säljbild|en punkt|ett ställe i texten|produktdata|produktdatan|underlaget|uppgifterna)(?!\p{L})/iu.test(huvud) && !/\d/.test(huvud)) return { sats: '', aktion: 'bort' };
  if (/<[^>]+>/.test(mening)) return { sats: '', aktion: 'bort' };
  return { sats: /[.!?]$/.test(huvud) ? huvud : huvud + '.', aktion: 'kortad' };
}

function rensaInre(inre, borttagna, kortade) {
  var delar = delaMeningar(inre);
  var kvar = [];
  delar.forEach(function (d) {
    var r = rensaMening(d);
    if (r.aktion === 'bort') { borttagna.push(textAv(d)); return; }
    if (r.aktion === 'kortad') { kortade.push(textAv(d) + '  =>  ' + r.sats); kvar.push(r.sats); return; }
    kvar.push(d);
  });
  return kvar.join(' ').trim();
}

var NEG_VARDE = /^(?:ingen uppgift|inga uppgifter|uppgift saknas|information saknas|anges inte|ej angiven|ej angivet|ej specificerad|ej specificerat|okänd|okänt|framgår inte)\.?$/i;

function rensaNegativt(html) {
  var borttagna = [], kortade = [];
  var original = html;
  // 1. Stycken och listposter, ett i taget.
  var block = html.split(/(<h2>[\s\S]*?<\/h2>|<ul>[\s\S]*?<\/ul>|<p>[\s\S]*?<\/p>)/).filter(function (x) { return x !== ''; });
  var ut = [];
  block.forEach(function (b) {
    if (/^<h2>/.test(b)) { ut.push({ typ: 'h2', html: b }); return; }
    if (/^<p>/.test(b)) {
      var inre = b.slice(3, -4);
      if (/^<span[^>]*>[\s\S]*<\/span>$/.test(inre) && !/<\/span>[\s\S]*<span/.test(inre)) { ut.push({ typ: 'fraga', html: b }); return; }
      var ny = rensaInre(inre, borttagna, kortade);
      ut.push({ typ: 'p', html: ny ? '<p>' + ny + '</p>' : '', tom: !ny });
      return;
    }
    if (/^<ul>/.test(b)) {
      var lis = b.match(/<li>[\s\S]*?<\/li>/g) || [];
      var nyaLis = [];
      lis.forEach(function (li) {
        var m = li.match(/^<li>\s*<p>([\s\S]*?)<\/p>\s*<\/li>$/);
        if (!m) { nyaLis.push(li); return; }
        var inreLi = m[1];
        var lab = inreLi.match(/^(<span[^>]*>[^<]*<\/span>)\s*([\s\S]*)$/);
        if (lab) {
          var varde = textAv(lab[2]);
          if (NEG_VARDE.test(varde) || RE_NEGSATS.test(varde) && varde.length < 80) { borttagna.push(textAv(inreLi)); return; }
          nyaLis.push(li); return;
        }
        var nyInre = rensaInre(inreLi, borttagna, kortade);
        if (nyInre) nyaLis.push('<li><p>' + nyInre + '</p></li>');
      });
      ut.push({ typ: 'ul', html: nyaLis.length ? '<ul>' + nyaLis.join('') + '</ul>' : '', tom: nyaLis.length === 0 });
      return;
    }
    ut.push({ typ: 'annat', html: b });
  });
  // 2. Vanliga frågor: en fråga utan svar tas bort.
  for (var i = 0; i < ut.length; i++) {
    if (ut[i].typ === 'fraga') {
      var nasta = ut[i + 1];
      if (nasta && nasta.typ === 'p' && nasta.tom) { ut[i].html = ''; ut[i].tom = true; }
      else if (!nasta || nasta.typ === 'h2' || nasta.typ === 'fraga') { ut[i].html = ''; ut[i].tom = true; }
    }
  }
  // 3. Rubriker utan innehåll tas bort.
  for (var j = 0; j < ut.length; j++) {
    if (ut[j].typ !== 'h2') continue;
    var harInnehall = false;
    for (var k = j + 1; k < ut.length && ut[k].typ !== 'h2'; k++) {
      if (ut[k].html && ut[k].html.replace(/\s+/g, '') !== '' && !ut[k].tom) { harInnehall = true; break; }
    }
    if (!harInnehall) ut[j].html = '';
  }
  var nyHtml = ut.map(function (x) { return x.html; }).join('');
  var ingenForandring = (borttagna.length === 0 && kortade.length === 0);
  return { html: ingenForandring ? original : nyHtml, borttagna: borttagna, kortade: kortade, tom: !textAv(nyHtml) };
}

if (typeof module !== 'undefined') module.exports = { rensaNegativt: rensaNegativt, rensaMening: rensaMening, RE_NEGSATS: RE_NEGSATS, textAv: textAv };
