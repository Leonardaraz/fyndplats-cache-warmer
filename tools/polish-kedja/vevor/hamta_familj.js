// hamta_familj.js: mall för ett ExecuteWixAPI-anrop (bara läsning, hasMutations: false) som hämtar VEVOR-FAMILJESIDOR (utkast med flera varianter,
// en artikel per variant) och varje artikels avläsning till en ny familjerunda. Familjen för `hamta_vevor.js`, som bara läser sidans huvudartikel.
//
// Byt ID8 mot familjesidornas första åtta tecken i Wix-id (högst två eller tre sidor per anrop: varje artikel bär punkter, specifikation och
// tolv bildadresser, och svaret sparas av verktyget i en fil och blir avkortat vid cirka 100 000 tecken; datadelen måste ligga före `pad`).
// Svaret `{ data, ut, fel, pad }` läses av `ingest_familj.py` (scratchpad):
//   data[]   sidan: fullid, name, slug, visible, revision, html, items [{id, alt, mid}], variants [{sku, id, pris, vis, lager, ch, art}],
//            options [{n, v, lm}] (länkade bilder per val: listor av items[].mid), katNamn, lager
//   ut[id8]  { arts: [ { i, namn, punkter, spec, bilder [{url, egen}], status, saldo, borta, levererasTillSe, betyg, kategorier } ], map: {...} }
//            där variants[].art är index i arts (aldrig artikelnumret).
//
// ☠️ Artikelnumret (`supplierVariantId`, `vevorArtiklar`), avläsningens `sku` och bildadresserna (de bär artikelnumret) skrivs aldrig i en fil i repot, i
// en commit eller i ett svar till Leonard. Adresserna hämtas av `ingest_familj.py` med `curl` till scratchpad.
// Svaret paddas med 101 000 tecken så att verktyget sparar det i en fil.
async function () {
  const ID8 = ["<id8-1>", "<id8-2>"];
  const data = [];
  const ut = {};
  const fel = [];
  const PIDS = [];
  for (const k8 of ID8) {
    const q = await wix.request({ method: "POST", url: "https://www.wixapis.com/wix-data/v2/items/query", body: { dataCollectionId: "FyndplatsMappings", query: { filter: { wixProductId: { $startsWith: k8 } }, paging: { limit: 2 } } } });
    const rr = (q.data || q).dataItems || [];
    if (rr.length) PIDS.push(String((rr[0].data || {}).wixProductId));
  }
  const kmap = {};
  let kres = await wix.request({ method: "POST", url: "https://www.wixapis.com/categories/v1/categories/query", body: { query: { cursorPaging: { limit: 200 } }, treeReference: { appNamespace: "@wix/stores" }, returnNonVisibleCategories: true } });
  let kd = kres.data || kres;
  (kd.categories || []).forEach(function (c) { kmap[c.id] = c.name; });
  let sidor = 1;
  while (kd.pagingMetadata && kd.pagingMetadata.hasNext && kd.pagingMetadata.cursors && kd.pagingMetadata.cursors.next && sidor < 10) {
    kres = await wix.request({ method: "POST", url: "https://www.wixapis.com/categories/v1/categories/query", body: { query: { cursorPaging: { limit: 200, cursor: kd.pagingMetadata.cursors.next } }, treeReference: { appNamespace: "@wix/stores" }, returnNonVisibleCategories: true } });
    kd = kres.data || kres;
    (kd.categories || []).forEach(function (c) { kmap[c.id] = c.name; });
    sidor += 1;
  }
  const inv = await wix.request({ method: "POST", url: "https://www.wixapis.com/stores/v3/inventory-items/query", body: { query: { filter: { productId: { $in: PIDS } }, cursorPaging: { limit: 100 } } } });
  const lager = {};
  const lagerVar = {};
  ((inv.data || inv).inventoryItems || []).forEach(function (x) {
    const k = String(x.productId);
    lager[k] = (lager[k] || 0) + (x.quantity || 0);
    lagerVar[String(x.variantId)] = x.quantity || 0;
  });
  const mq = await wix.request({ method: "POST", url: "https://www.wixapis.com/wix-data/v2/items/query", body: { dataCollectionId: "FyndplatsMappings", query: { filter: { wixProductId: { $in: PIDS } }, paging: { limit: 20 } } } });
  const mrader = {};
  ((mq.data || mq).dataItems || []).forEach(function (it) {
    const m = it.data || {};
    mrader[String(m.wixProductId)] = m;
  });
  for (const pid of PIDS) {
    const k = pid.slice(0, 8);
    try {
      const r = await wix.request({ method: "GET", url: "https://www.wixapis.com/stores/v3/products/" + pid + "?fields=PLAIN_DESCRIPTION&fields=MEDIA_ITEMS_INFO&fields=DIRECT_CATEGORIES_INFO&fields=VARIANT_OPTION_CHOICE_NAMES" });
      const p = (r.data || r).product;
      const m = mrader[pid] || {};
      const mv = {};
      (m.variants || []).forEach(function (x) { mv[String(x.wixVariantId)] = String(x.supplierVariantId || "").replace(/^vevor:/, ""); });
      const artIdx = {};
      const arts = [];
      const items = (p.media && p.media.itemsInfo && p.media.itemsInfo.items) || [];
      const vs = (p.variantsInfo && p.variantsInfo.variants) || [];
      const catIds = ((p.directCategoriesInfo && p.directCategoriesInfo.categories) || []).map(function (c) { return c.id; });
      const html = typeof p.plainDescription === "string" ? p.plainDescription : "";
      const variants = vs.map(function (x) {
        const a = x.price && x.price.actualPrice && x.price.actualPrice.amount;
        const art = mv[String(x.id)] || "";
        if (art && artIdx[art] === undefined) { artIdx[art] = arts.length; arts.push(art); }
        return { sku: x.sku, id: x.id, pris: a === undefined || a === null ? null : String(a), vis: x.visible, lager: lagerVar[String(x.id)] === undefined ? null : lagerVar[String(x.id)], ch: (x.choices || []).map(function (c) { return c.optionChoiceNames && c.optionChoiceNames.choiceName; }), art: art ? artIdx[art] : -1 };
      });
      data.push({
        fullid: pid,
        name: p.name,
        slug: typeof p.slug === "string" ? p.slug : (p.slug && p.slug.name) || "",
        visible: p.visible,
        revision: p.revision,
        html: html,
        text: html,
        items: items.map(function (it) {
          const u = (typeof it.image === "string" ? it.image : (it.image && it.image.url)) || "";
          const a = u.indexOf("/media/");
          return { id: a >= 0 ? u.slice(a + 7).split("/")[0] : (it.id || ""), alt: it.altText || "", mid: it.id || "" };
        }),
        variants: variants,
        options: (p.options || []).map(function (o) { const cs = (o.choicesSettings && o.choicesSettings.choices) || []; return { n: o.name, v: cs.map(function (c) { return c.name; }), lm: cs.map(function (c) { return (c.linkedMedia || []).map(function (l) { return l.id; }); }) }; }),
        katNamn: catIds.map(function (id) { return kmap[id] || ("OKAND:" + id); }),
        lager: lager[pid] || 0
      });
      const o = { arts: [], map: { status: m.draftStatus, polish: m.needsAiPolish, gransk: m.vevorGranskning ? "finns" : null, prisLast: m.prisLast, nArtiklar: (m.vevorArtiklar || []).length } };
      for (let i = 0; i < arts.length; i++) {
        const e = { i: i };
        try {
          const a = await wix.request({ method: "GET", url: "https://www.wixapis.com/wix-data/v2/items/" + encodeURIComponent(arts[i]) + "?dataCollectionId=FyndplatsVevorAvlasningar" });
          const x = ((a.data || a).dataItem || {}).data || {};
          e.funnen = !!x.namn;
          e.namn = x.namn;
          e.punkter = x.punkter || [];
          e.spec = x.spec || [];
          e.bilder = (x.bilder || []).map(function (b) { return { url: b.url, egen: !!b.egen }; });
          e.status = x.status;
          e.saldo = x.saldo;
          e.borta = x.borta;
          e.levererasTillSe = x.levererasTillSe;
          e.betyg = x.betyg || null;
          e.kategorier = (x.kategorier || []).map(function (c) { return c.namn || c.name || c; });
          e.egenskaper = x.egenskaper || null;
        } catch (er) {
          e.avlasningsfel = String(er && er.message || er).slice(0, 120);
        }
        o.arts.push(e);
      }
      ut[k] = o;
    } catch (e) {
      fel.push(k + ": " + String(e && e.message || e).slice(0, 160));
    }
  }
  return { data: data, ut: ut, fel: fel, pad: "x".repeat(101000) };
}
