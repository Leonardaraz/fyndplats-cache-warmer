// syskon_ensamma.js: ExecuteWixAPI-kod (bara läsning) som listar alla väntande enkla VEVOR-utkast som SAKNAR syskon: ingen annan rad i hela
// VEVOR-registret (publicerad eller utkast) har titellikhet 0,4 eller mer. Skicka som `code` med hasMutations: false.
//
// Mätt 2026-12-04 (efter runda vevor-618): hela registret (11 916 rader) läses på cirka 5 s och 7 929 enkla utkast mäts mot alla rader på
// 6,2 s i ETT anrop, utan KAND-lista (det som skiljer från `syskon_likhet.js`). Svaret hade 968 utkast utan syskon (68 kB, ryms före `pad`).
// Skär sedan svaret mot poolen (saldo 5 och uppåt, levereras, inte borta: `pool.js` per saldofönster) och mot det som redan hanterats, se
// `ensamma.py`. Efter runda 618 gav det 509 ensamma utkast i poolen (5 103 kandidater), av dem 140 som aldrig nämnts i `FLAGGADE-VEVOR.md`
// utanför styckena *Syskon som återstår* (45 utan el- eller bilord). Slutsatsen *poolen är tömd* gäller alltså bara de saldofönster som
// byggts som `pool.tsv`, inte registret.
//
// Titlarna delas i ord om minst fyra bokstäver utan enheter, färger och vanliga adjektiv (STOP), och likheten är Jaccard över de två
// ordmängderna, som i `syskon_likhet.js`. Per ensamt utkast skrivs
//   id8|bästa likhet i procent|rader med minst 0,3|antal ord i titeln|antal rader som delar ett sällsynt tal med utkastet|titeln (52 tecken)
// avgränsat med `~`. Ett utkast med n3 över noll eller ntal över noll har ändå en möjlig släkting: läs den raden innan utkastet väljs.
// Titellikhet ersätter inte tvillingkontrollen på fotona (`syskon_foton.js` och `syskon_twin.py`): en annan titel kan vara samma vara.
async function () {
  const t0 = Date.now();
  const rows = [];
  const fel = [];
  async function sida(o) {
    const r = await wix.request({ method: "POST", url: "https://www.wixapis.com/wix-data/v2/items/query", body: { dataCollectionId: "FyndplatsMappings", query: { filter: { supplier: { $eq: "vevor" } }, paging: { limit: 100, offset: o }, fields: ["wixProductId", "seoTitle", "draftStatus", "needsAiPolish", "variants", "vevorArtiklar"] } } });
    return (r.data || r).dataItems || [];
  }
  let off = 0;
  let klar = false;
  while (!klar) {
    const offs = [];
    for (let k = 0; k < 6; k++) offs.push(off + k * 100);
    const svar = await Promise.all(offs.map(function (o) { return sida(o).catch(function (e) { fel.push(o + ":" + String(e && e.message || e).slice(0, 60)); return null; }); }));
    svar.forEach(function (items) {
      if (items === null) return;
      items.forEach(function (it) {
        const m = it.data || {};
        rows.push({ id: String(m.wixProductId || "").slice(0, 8), st: String(m.draftStatus || "?").slice(0, 2), np: m.needsAiPolish === true ? 1 : 0, nv: (m.variants || []).length, na: (m.vevorArtiklar || []).length, t: String(m.seoTitle || "") });
      });
      if (items.length < 100) klar = true;
    });
    off += 600;
    if (fel.length) { break; }
    if (Date.now() - t0 > 50000) { fel.push("avbröts vid offset " + off); break; }
  }
  const STOP = new Set(["vevor", "tums", "stora", "stor", "stort", "kraftig", "kraftiga", "kraftigt", "bärbar", "bärbara", "bärbart", "svart", "svarta", "vitt", "vita", "gråa", "röda", "blåa", "gröna", "gula", "bruna", "rostfritt", "rostfri", "stål", "järn", "metall", "aluminium", "plast", "justerbar", "justerbara", "justerbart", "hopfällbar", "hopfällbara", "hopfällbart", "universal", "kommersiell", "kommersiella", "kommersiellt", "professionell", "professionella", "professionellt", "tung", "tunga", "kapacitet", "lastkapacitet", "maximal", "maximala", "belastning", "maxbelastning", "styck", "satser", "inklusive", "tillbehör", "höjd", "bredd", "längd", "djup", "diameter", "tjocklek", "tjock", "tjockt", "lång", "långa", "långt", "hög", "höga", "högt", "bred", "breda", "brett", "liten", "små", "litet", "mini", "kompakt", "kompakta", "robust", "robusta", "slitstark", "slitstarka", "hållbar", "hållbara", "hållbart", "tungt", "tungfunktion", "heavy", "duty"]);
  function tok(t) {
    const s = String(t || "").toLowerCase();
    const m = s.match(/[a-zåäöéèüß]+/g) || [];
    const out = [];
    m.forEach(function (w) { if (w.length >= 4 && !STOP.has(w)) out.push(w); });
    return Array.from(new Set(out));
  }
  const T = rows.map(function (r) { r.tk = tok(r.t); return r; });
  const idx = {};
  T.forEach(function (r, i) { r.tk.forEach(function (w) { (idx[w] = idx[w] || []).push(i); }); });
  function tal(t) {
    const m = String(t || "").match(/\d+(?:[.,]\d+)?/g) || [];
    const out = [];
    m.forEach(function (x) { if (x.replace(/[.,]/g, "").length >= 3 || /[.,]/.test(x)) out.push(x.replace(".", ",")); });
    return Array.from(new Set(out));
  }
  const nidx = {};
  T.forEach(function (r, i) { r.nt = tal(r.t); r.nt.forEach(function (x) { (nidx[x] = nidx[x] || []).push(i); }); });
  const ut = [];
  let nEval = 0;
  T.forEach(function (c, ci) {
    if (c.st !== "pe" || c.np !== 1 || c.nv > 1 || c.na > 1) return;
    nEval += 1;
    const cnt = {};
    c.tk.forEach(function (w) { idx[w].forEach(function (j) { if (j !== ci) cnt[j] = (cnt[j] || 0) + 1; }); });
    let best = 0, n3 = 0, n4 = 0;
    Object.keys(cnt).forEach(function (j) {
      const r = T[j];
      const inter = cnt[j];
      const uni = c.tk.length + r.tk.length - inter;
      const J = uni ? inter / uni : 0;
      if (J >= 0.3) n3++;
      if (J >= 0.4) n4++;
      if (J > best) best = J;
    });
    if (n4 > 0) return;
    let ntal = 0;
    c.nt.forEach(function (x) {
      const lista = nidx[x];
      if (lista.length > 8) return;
      lista.forEach(function (j) {
        if (j === ci) return;
        const r = T[j];
        const gemensamma = c.tk.filter(function (w) { return r.tk.indexOf(w) >= 0; }).length;
        if (gemensamma >= 1) ntal += 1;
      });
    });
    ut.push(c.id + "|" + Math.round(best * 100) + "|" + n3 + "|" + c.tk.length + "|" + ntal + "|" + c.t.replace(/^VEVOR\s+/i, "").slice(0, 52));
  });
  return { nRows: rows.length, nEval: nEval, nUt: ut.length, fel: fel, ms: Date.now() - t0, klar: klar, ut: ut.join("~"), pad: "x".repeat(101000) };
}
