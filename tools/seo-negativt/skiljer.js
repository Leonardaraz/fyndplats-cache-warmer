// Tar bort meningar som säger att uppgifterna skiljer sig åt (Leonard 2026-12-13).
// Smalt: bara meningar med "uppgifterna (om X) skiljer sig åt". Sidor med en rubrik om det hoppas över.
function textAv(h) { return h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); }
var RE_SK = /(?<!\p{L})uppgifterna(?: om [^.,:;]{1,60})? skiljer sig åt(?!\p{L})/iu;
var RE_SK_START = /^uppgifterna(?: om [^.,:;]{1,60})? skiljer sig åt(?!\p{L})/iu;
var FK = ['t.ex.', 'bl.a.', 'm.m.', 'm.fl.', 'dvs.', 'osv.', 'inkl.', 'ev.', 'ung.', 'resp.', 'tel.', 'sid.', 'jfr.'];
var PK = '\u0001';
function delaMeningar(inre) {
  var s = inre;
  FK.forEach(function (f) {
    var re = new RegExp('(^|[\\s(>])' + f.replace(/\./g, '\\.'), 'gi');
    s = s.replace(re, function (m, pre) { return pre + f.replace(/\./g, PK); });
  });
  return s.split(/(?<=[.!?])\s+(?=[A-ZÅÄÖ<])/).map(function (x) { return x.split(PK).join('.'); });
}
function rensaInre(inre, borttagna) {
  var kvar = [];
  delaMeningar(inre).forEach(function (d) {
    var t = textAv(d);
    if (RE_SK.test(t)) { borttagna.push(t); return; }
    kvar.push(d);
  });
  return kvar.join(' ').trim();
}
function rensaSkiljer(html) {
  var borttagna = [];
  if (!RE_SK.test(html)) return { html: html, borttagna: borttagna, hoppad: false };
  if (/<h2>[^<]*(?:skiljer sig åt|står olika)[^<]*<\/h2>/iu.test(html)) return { html: html, borttagna: borttagna, hoppad: true };
  var block = html.split(/(<h2>[\s\S]*?<\/h2>|<ul>[\s\S]*?<\/ul>|<p>[\s\S]*?<\/p>)/).filter(function (x) { return x !== ''; });
  var ut = [];
  block.forEach(function (b) {
    if (/^<h2>/.test(b)) { ut.push({ typ: 'h2', html: b }); return; }
    if (/^<p>/.test(b)) {
      var inre = b.slice(3, -4);
      if (/^<span[^>]*>[\s\S]*<\/span>$/.test(inre) && !/<\/span>[\s\S]*<span/.test(inre)) { ut.push({ typ: 'fraga', html: b }); return; }
      var ny = RE_SK.test(textAv(inre)) ? rensaInre(inre, borttagna) : inre;
      ut.push({ typ: 'p', html: ny ? '<p>' + ny + '</p>' : '', tom: !ny });
      return;
    }
    if (/^<ul>/.test(b)) {
      var lis = b.match(/<li>[\s\S]*?<\/li>/g) || [];
      var nya = [];
      lis.forEach(function (li) {
        if (!RE_SK.test(textAv(li))) { nya.push(li); return; }
        var m = li.match(/^<li>\s*<p>([\s\S]*?)<\/p>\s*<\/li>$/);
        if (!m) { nya.push(li); return; }
        var lab = m[1].match(/^(<span[^>]*>[^<]*<\/span>)\s*([\s\S]*)$/);
        if (lab) {
          var v = textAv(lab[2]);
          if (RE_SK_START.test(v)) { borttagna.push(textAv(m[1])); return; }
          var cut = v.replace(/,?\s*(?:och )?uppgifterna(?: om [^.,:;]{1,60})? skiljer sig åt\.?$/iu, '');
          if (cut !== v && cut.length > 0 && !RE_SK.test(cut)) { borttagna.push(textAv(m[1])); nya.push('<li><p>' + lab[1] + ' ' + cut + '</p></li>'); return; }
          nya.push(li); return;
        }
        var ny = rensaInre(m[1], borttagna);
        if (ny) nya.push('<li><p>' + ny + '</p></li>');
      });
      ut.push({ typ: 'ul', html: nya.length ? '<ul>' + nya.join('') + '</ul>' : '', tom: nya.length === 0 });
      return;
    }
    ut.push({ typ: 'annat', html: b });
  });
  for (var i = 0; i < ut.length; i++) {
    if (ut[i].typ === 'fraga') {
      var n = ut[i + 1];
      if (n && n.typ === 'p' && n.tom) { ut[i].html = ''; ut[i].tom = true; }
    }
  }
  for (var j = 0; j < ut.length; j++) {
    if (ut[j].typ !== 'h2') continue;
    var har = false;
    for (var k = j + 1; k < ut.length && ut[k].typ !== 'h2'; k++) {
      if (ut[k].html && !ut[k].tom) { har = true; break; }
    }
    if (!har) ut[j].html = '';
  }
  var ny = ut.map(function (x) { return x.html; }).join('');
  return { html: borttagna.length ? ny : html, borttagna: borttagna, hoppad: false };
}
if (typeof module !== 'undefined') module.exports = { rensaSkiljer: rensaSkiljer };
