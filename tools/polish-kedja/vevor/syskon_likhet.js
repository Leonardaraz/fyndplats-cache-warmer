// syskon_likhet.js: ExecuteWixAPI-kod (bara läsning) som mäter hur lik varje kandidats titel är titeln på VEVOR-registrets övriga rader.
// Skicka som `code` med hasMutations: false.
//
// Mätt 2026-12-03 (runda vevor-571): hela VEVOR-registret (11 885 rader i `FyndplatsMappings` med `supplier: vevor`) läses på 4,5 till
// 6,7 sekunder med `fields` och sex sidor om hundra åt gången, och jämförelsen av 744 kandidater mot alla rader tar en bråkdel av det.
// Det går alltså att svara på "har den här varan en rad med liknande titel, publicerad eller utkast?" för en hel pool i ETT anrop, i
// stället för en sökning per varuord (`syskon_foton.js`). Svaret ersätter inte tvillingkontrollen på fotona och inte läsningen av de
// publicerade sidorna (en liknande titel kan vara en annan vara, och en annan titel kan vara samma vara), men det visar på sekunder vilka
// kandidater som över huvud taget saknar syskon.
//
// KAND är kandidaternas id8 (de åtta första tecknen i Wix-id:t, ur `pool.tsv`). Titlarna delas i ord om minst fyra bokstäver utan enheter,
// färger och vanliga adjektiv (STOP), och likheten är Jaccard över de två ordmängderna. Per kandidat skrivs
//   id8|bästa likhet i procent|rader med minst 0,3|rader med minst 0,4|antal ord i titeln|status, id8 och titel på den mest lika raden
// där status är de två första tecknen i `draftStatus` (pu = publicerad, pe = väntande utkast). *(runda 583, 2026-12-03)* Sist på raden står
//   |tal=id8:status:talet:antal delade ord,…|egen=kandidatens egen titel (de 40 första tecknen)
// *egen=* finns eftersom titeln mitt på raden är SYSKONETS: runda 582 läste den som kandidatens och skrev att `07e33fd6` var ett vattenpass (det är en elektrisk smyckespolerare).
// för rader som delar ett SÄLLSYNT TAL med kandidaten (talet står i högst åtta titlar, minst tre siffror eller en decimal) och minst ett ord. Orden jämförs
// utan tal, så en storleksfamilj med olika tal i titeln (9U, 12U och 15U) får låg titellikhet men delar ändå ett mått som 68,04 kg: väggracket `040d272a` hade
// syskon i samma serie som varken titellikheten (under 0,4) eller fotona (66 steg, olika höjd ger olika bildförhållande) såg. En rad i `tal=` är ett skäl att
// läsa syskonets sida och jämföra fotona med ögonen innan kandidaten väljs. Med DETALJ = true skrivs i stället varje rad
// med minst 0,4 (id8:status:needsAiPolish:antal varianter:antal artiklar:likhet:titel), vilket visar om syskonen är enkla utkast
// (needsAiPolish 1, en variant, en artikel) eller redan publicerade sidor och sammanslagna sidor. Håll svaret under 100 000 tecken
// (ungefär 750 kandidater utan DETALJ, 200 med DETALJ): datadelen måste ligga före `pad`, som i `pool.js`.
//
// Mätt på poolen i runda 571: av 744 kandidater hade 51 ingen rad med likhet 0,4 och 25 ingen rad med 0,3, och efter titelsållningen på
// elektriska och medicinska ord återstod fem. Resten är familjer: en kandidat med bara enkla utkast som syskon är en storleks-, färg-,
// längd- eller förpackningsfamilj (VEVOR-sammanslagningen) eller en uppsättning varor med olika effekt eller kapacitet (egna sidor, men
// bara om fotona skiljer sig och specifikationen och betygen visar att det inte är samma vara).
async function () {
  const KAND = ["<id8>", "<id8>"];
  const DETALJ = false;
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
  const set = new Set(KAND);
  const ut = [];
  T.forEach(function (c, ci) {
    if (!set.has(c.id)) return;
    const cnt = {};
    c.tk.forEach(function (w) { idx[w].forEach(function (j) { if (j !== ci) cnt[j] = (cnt[j] || 0) + 1; }); });
    let best = 0, bj = -1, n3 = 0, n4 = 0;
    const sib = [];
    Object.keys(cnt).forEach(function (j) {
      const r = T[j];
      const inter = cnt[j];
      const uni = c.tk.length + r.tk.length - inter;
      const J = uni ? inter / uni : 0;
      if (J >= 0.3) n3++;
      if (J >= 0.4) { n4++; sib.push(r.id + ":" + r.st + ":" + r.np + ":" + r.nv + ":" + r.na + ":" + Math.round(J * 100) + ":" + r.t.replace(/^VEVOR\s+/i, "").slice(0, 64)); }
      if (J > best) { best = J; bj = Number(j); }
    });
    const delat = [];
    c.nt.forEach(function (x) {
      const lista = nidx[x];
      if (lista.length > 8) return;
      lista.forEach(function (j) {
        if (j === ci) return;
        const r = T[j];
        const gemensamma = c.tk.filter(function (w) { return r.tk.indexOf(w) >= 0; }).length;
        if (gemensamma >= 1) delat.push(r.id + ":" + r.st + ":" + x + ":" + gemensamma);
      });
    });
    const talrad = Array.from(new Set(delat)).slice(0, 6).join(",");
    if (DETALJ) {
      ut.push(c.id + "#" + c.nv + "#" + c.na + "#" + c.t.replace(/^VEVOR\s+/i, "").slice(0, 64) + "#" + sib.join("#") + "#TAL#" + talrad);
    } else {
      ut.push(c.id + "|" + Math.round(best * 100) + "|" + n3 + "|" + n4 + "|" + c.tk.length + "|" + (bj >= 0 ? T[bj].st + "|" + T[bj].id + "|" + T[bj].t.replace(/^VEVOR\s+/i, "").slice(0, 40) : "-") + "|tal=" + talrad + "|egen=" + c.t.replace(/^VEVOR\s+/i, "").slice(0, 40));
    }
  });
  return { nRows: rows.length, nKand: ut.length, fel: fel, ms: Date.now() - t0, klar: klar, ut: ut, pad: "x".repeat(101000) };
}
