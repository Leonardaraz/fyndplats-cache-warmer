// katalog_las.js: ExecuteWixAPI-kod (bara läsning, hasMutations: false) som läser de publicerade VEVOR-sidorna ur butiken för driftkontrollen
// (`drift.py`). Skicka som `code`. Inga sparade markörer behövs: id:n tas ur registret (`FyndplatsMappings`, `supplier` lika med `vevor` och
// `draftStatus` lika med `published`, cirka 2 s för 3 400 rader) och produkterna läses med `id $in` i grupper om 100, åtta frågor samtidigt.
//
// Mätt 2026-12-04 (runda vevor-630): hela katalogen via markörsidor tog 22 s med sex parallella strömmar, men `numericId` och `slug` går inte att
// filtrera på, så markörerna måste sparas ur en första seriell läsning. Det här sättet slipper det och läser bara VEVOR-sidorna.
//
// Fyra lägen (ändra konstanterna överst):
//   fingeravtryck  Per sida `id8|texthash|textlängd|namnhash`, avgränsat med `~`, där texthash är FNV-1a över 64 bitar av UTF-8 i
//                  `plainDescription` (butikens lagrade text, med taggar) och namnhash är samma hash över `namn\nadress\nSEO-titel\nmetabeskrivning`.
//                  Samma hash som `fnv` i `tools/polish-gates/gatelib.py`, så `vantat-hash.tsv` går att jämföra rakt av. Sidorna delas i DELAR delar
//                  (en del per anrop, cirka 1 100 rader och 55 kB), eftersom ett svar över 100 000 tecken kapas när det sparas i en fil.
//   seo            Sammanfattar alla sidor i ETT anrop: antal utan SEO-titel eller metabeskrivning, titlar över 65 och beskrivningar över 165 tecken,
//                  samt grupper med lika SEO-titel, metabeskrivning eller namn.
//   media          Listar sidor med färre än MINST bilder (`id8:antal:varianter`) och ett histogram. Kräver `fields` med MEDIA_ITEMS_INFO (utan det
//                  ser varje sida ut att ha 0 bilder).
//   valbilder      Räknar de foton varje val visar på sidor med ETT val: länkade foton plus de delade (foton som inget val länkar), eller hela
//                  galleriet för ett val utan länkade foton. Listar val som visar färre än MINST (`id8:val:länkade+delade/galleri`). Sidor med
//                  två val (5 av 201 med val 2026-12-04) räknas inte, eftersom en variant där visar unionen av båda valens foton.
//
// PAD lägger fältet `pad` sist i svaret så att Claude Codes verktyg sparar det i en fil (ett kortare svar kommer inline och kan inte sparas).
// Klipp före fältet *pad* när filen läses i Python (`drift.py` gör det själv).
async function () {
  const LAGE = "fingeravtryck";
  const DEL = 0;
  const DELAR = 3;
  const MINST = 5;
  const PAD = true;
  const t0 = Date.now();
  const API = "https://www.wixapis.com";
  async function post(url, body) {
    let fel = null;
    for (let f = 0; f < 3; f++) {
      try {
        const r = await wix.request({ method: "POST", url: API + url, body: body });
        return r.data || r;
      } catch (e) {
        fel = e;
        await new Promise(function (res) { setTimeout(res, 1200); });
      }
    }
    throw fel;
  }
  // 1. id:n ur registret
  const ids = [];
  let off = 0;
  let klarReg = false;
  while (!klarReg) {
    const offs = [off, off + 100, off + 200, off + 300, off + 400, off + 500];
    const svar = await Promise.all(offs.map(function (o) {
      return post("/wix-data/v2/items/query", { dataCollectionId: "FyndplatsMappings", query: { filter: { supplier: { $eq: "vevor" }, draftStatus: { $eq: "published" } }, paging: { limit: 100, offset: o }, fields: ["wixProductId"] } });
    }));
    svar.forEach(function (d) {
      const it = d.dataItems || [];
      it.forEach(function (x) { if (x.data && x.data.wixProductId) ids.push(String(x.data.wixProductId)); });
      if (it.length < 100) klarReg = true;
    });
    off += 600;
  }
  ids.sort();
  let del = ids;
  if (LAGE === "fingeravtryck") {
    const per = Math.ceil(ids.length / DELAR);
    del = ids.slice(DEL * per, (DEL + 1) * per);
  }
  // 2. produkterna
  const fields = LAGE === "fingeravtryck" ? ["PLAIN_DESCRIPTION"] : LAGE === "media" ? ["MEDIA_ITEMS_INFO"] : LAGE === "valbilder" ? ["MEDIA_ITEMS_INFO", "VARIANT_OPTION_CHOICE_NAMES"] : [];
  const grupper = [];
  for (let i = 0; i < del.length; i += 100) grupper.push(del.slice(i, i + 100));
  const produkter = [];
  for (let i = 0; i < grupper.length; i += 8) {
    const svar = await Promise.all(grupper.slice(i, i + 8).map(function (g) {
      return post("/stores/v3/products/query", { query: { filter: { id: { $in: g } }, cursorPaging: { limit: 100 } }, fields: fields });
    }));
    svar.forEach(function (d) { (d.products || []).forEach(function (p) { produkter.push(p); }); });
  }
  function fnv(s) {
    const b = new TextEncoder().encode(s);
    let h = 0xcbf29ce484222325n;
    const M = 0xFFFFFFFFFFFFFFFFn;
    for (const c of b) {
      h ^= BigInt(c);
      h = (h * 0x100000001b3n) & M;
    }
    return h.toString(16).padStart(16, "0");
  }
  function seo(p) {
    let titel = "";
    let meta = "";
    ((p.seoData && p.seoData.tags) || []).forEach(function (x) {
      if (x.type === "title") titel = x.children || "";
      if (x.type === "meta" && x.props && x.props.name === "description") meta = x.props.content || "";
    });
    return { titel: titel, meta: meta };
  }
  const ut = { lage: LAGE, idnRegistret: ids.length, lasta: produkter.length, ms: 0 };
  if (LAGE === "fingeravtryck") {
    ut.del = DEL;
    ut.delar = DELAR;
    ut.rader = produkter.map(function (p) {
      const t = p.plainDescription || "";
      const s = seo(p);
      return String(p.id).slice(0, 8) + "|" + fnv(t) + "|" + t.length + "|" + fnv(String(p.name || "") + "\n" + String(p.slug || "") + "\n" + s.titel + "\n" + s.meta);
    }).join("~");
  } else if (LAGE === "seo") {
    const lista = produkter.map(function (p) { const s = seo(p); return { id: String(p.id).slice(0, 8), n: String(p.name || ""), t: s.titel, m: s.meta }; });
    function dubbletter(nyckel) {
      const m = new Map();
      lista.forEach(function (x) { if (x[nyckel]) { if (!m.has(x[nyckel])) m.set(x[nyckel], []); m.get(x[nyckel]).push(x.id); } });
      const g = [];
      m.forEach(function (v, k) { if (v.length > 1) g.push({ text: k.slice(0, 75), ids: v.slice(0, 8), antal: v.length }); });
      return g.sort(function (a, b) { return b.antal - a.antal; });
    }
    ut.utanTitel = lista.filter(function (x) { return !x.t; }).length;
    ut.utanBeskrivning = lista.filter(function (x) { return !x.m; }).map(function (x) { return x.id; });
    ut.langaTitlar = lista.filter(function (x) { return x.t.length > 65; }).map(function (x) { return x.id + ":" + x.t.length; });
    ut.langaBeskrivningar = lista.filter(function (x) { return x.m.length > 165; }).map(function (x) { return x.id + ":" + x.m.length; });
    ut.dubbelTitel = dubbletter("t").slice(0, 40);
    ut.dubbelBeskrivning = dubbletter("m").slice(0, 40);
    ut.dubbeltNamn = dubbletter("n").slice(0, 40);
  } else if (LAGE === "media") {
    const hist = {};
    const lag = [];
    produkter.forEach(function (p) {
      const n = ((p.media && p.media.itemsInfo && p.media.itemsInfo.items) || []).length;
      const k = Math.min(n, 20);
      hist[k] = (hist[k] || 0) + 1;
      if (n < MINST) lag.push(String(p.id).slice(0, 8) + ":" + n + ":" + ((p.variantsInfo && p.variantsInfo.variants) || []).length);
    });
    ut.histogram = hist;
    ut.antalUnderMinst = lag.length;
    ut.underMinst = lag.join(",");
  } else if (LAGE === "valbilder") {
    let enAxel = 0;
    let flerAxlar = 0;
    let valUtanLank = 0;
    const hist = {};
    const lag = [];
    produkter.forEach(function (p) {
      const opts = p.options || [];
      if (!opts.length) return;
      const items = (p.media && p.media.itemsInfo && p.media.itemsInfo.items) || [];
      const lankade = new Set();
      opts.forEach(function (o) {
        ((o.choicesSettings && o.choicesSettings.choices) || []).forEach(function (c) {
          (c.linkedMedia || []).forEach(function (m) { lankade.add(String(m.id || "")); });
        });
      });
      if (opts.length > 1) { flerAxlar += 1; return; }
      enAxel += 1;
      const delade = items.filter(function (i) { return !lankade.has(String(i.id || "")); }).length;
      ((opts[0].choicesSettings && opts[0].choicesSettings.choices) || []).forEach(function (c) {
        const l = (c.linkedMedia || []).length;
        if (l === 0) valUtanLank += 1;
        const synliga = l > 0 ? l + delade : items.length;
        const k = Math.min(synliga, 12);
        hist[k] = (hist[k] || 0) + 1;
        if (synliga < MINST) lag.push(String(p.id).slice(0, 8) + ":" + String(c.name).slice(0, 20) + ":" + l + "+" + delade + "/" + items.length);
      });
    });
    ut.sidorMedEttVal = enAxel;
    ut.sidorMedFlerVal = flerAxlar;
    ut.valUtanLankadeBilder = valUtanLank;
    ut.histogramSynligaPerVal = hist;
    ut.antalValUnderMinst = lag.length;
    ut.valUnderMinst = lag.join(",");
  }
  ut.ms = Date.now() - t0;
  if (PAD) ut.pad = "x".repeat(30000);
  return ut;
}
