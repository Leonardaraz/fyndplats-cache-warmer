// syskon_spec.js: mall för ett litet ExecuteWixAPI-anrop som läser SPECIFIKATIONEN för några syskon, utan bilder (runda 591 och 593).
//
// När: tvillingkontrollen (`syskon_foton.js` och `syskon_twin.py`) visar ett syskon 16 till 30 steg bort, eller ett syskon av samma
// slag som en vald vara, och frågan är om det är samma vara i en annan storlek, färg eller effekt (se `docs/polish/vevor.md`,
// punkten om syskon 16 till 30 steg bort). Skicka koden som `code`, med `hasMutations: false`. Svaret är litet och kommer direkt,
// så det behöver ingen padding och sparas inte i en fil.
//
// Byt ID8 mot de åtta första tecknen i syskonens id (högst tio per anrop). Koden slår upp mappningsraden i `FyndplatsMappings`
// (`wixProductId $startsWith`), läser avläsningen i `FyndplatsVevorAvlasningar` och skriver ut BARA namn, specifikationsrader, saldo,
// betyg och de två första punkterna.
//
// ☠️ Artikelnumret (`supplierProductId`) används för uppslaget men skrivs aldrig ut, och bildadresserna (som bär det) läses inte.
// Rader vars text innehåller *modell*, *artikel*, *model* eller *sku* tas bort ur svaret.
async function () {
  const ID8 = ["<id8-1>", "<id8-2>"];
  const ut = [];
  const bort = /modell|artikel|item\s*no|model|sku/i;
  for (const k8 of ID8) {
    const q = await wix.request({
      method: "POST",
      url: "https://www.wixapis.com/wix-data/v2/items/query",
      body: {
        dataCollectionId: "FyndplatsMappings",
        query: {
          filter: { wixProductId: { $startsWith: k8 } },
          paging: { limit: 1 }
        }
      }
    });
    const rr = (q.data || q).dataItems || [];
    if (!rr.length) {
      ut.push({ k: k8, fel: "ingen mappningsrad" });
      continue;
    }
    const m = rr[0].data || {};
    const art = String(m.supplierProductId || "").replace(/^vevor:/, "");
    const o = { k: k8, status: m.draftStatus, seoTitle: String(m.seoTitle || "").slice(0, 110) };
    if (art) {
      try {
        const a = await wix.request({
          method: "GET",
          url: "https://www.wixapis.com/wix-data/v2/items/" + encodeURIComponent(art) + "?dataCollectionId=FyndplatsVevorAvlasningar"
        });
        const x = ((a.data || a).dataItem || {}).data || {};
        o.namn = String(x.namn || "").slice(0, 200);
        o.spec = (x.spec || []).filter(function (r) { return !bort.test(JSON.stringify(r).slice(0, 60)); }).map(function (r) { return JSON.stringify(r).slice(0, 170); });
        o.saldo = x.saldo;
        o.betyg = x.betyg || null;
        o.punkter = (x.punkter || []).slice(0, 2).map(function (p) { return String(p).slice(0, 200); });
      } catch (e) {
        o.avlasningsfel = String(e && e.message || e).slice(0, 120);
      }
    }
    ut.push(o);
  }
  return { ut: ut };
}
