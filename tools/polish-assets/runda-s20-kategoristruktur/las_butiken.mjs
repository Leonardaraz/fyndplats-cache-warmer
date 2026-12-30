// Läser alla synliga varor och kategorier som en vanlig besökare. Bara läsning.
//
//   NODE_USE_ENV_PROXY=1 node las_butiken.mjs <ut.json>
//
// Butikens klient-id är publikt (det ligger i webbläsarens kod). Ungefär 160
// frågor, en minut. Aldrig i leverantörernas synkfönster (VEVOR minut 45–57,
// Aosom :12–:29 var tredje timme UTC).
import { writeFileSync } from "node:fs";
const KLIENT = "3d8fdd09-3b3c-475f-aac2-b6bfa9e05153";
const ut = process.argv[2];
if (!ut) throw new Error("ange utfilen");
const post = async (u, b, t) => {
  for (let f = 0; ; f++) {
    const r = await fetch("https://www.wixapis.com" + u, { method: "POST", headers: { "content-type": "application/json", ...(t ? { authorization: t } : {}) }, body: JSON.stringify(b) });
    if (r.ok) return r.json();
    if (f >= 4 || (r.status !== 429 && r.status < 500)) throw new Error(`${u} ${r.status} ${(await r.text()).slice(0, 200)}`);
    await new Promise((k) => setTimeout(k, 1500 * (f + 1)));
  }
};
const { access_token: T } = await post("/oauth2/token", { clientId: KLIENT, grantType: "anonymous" });
const kat = [];
let c;
do {
  const query = c ? { cursorPaging: { limit: 100, cursor: c } } : { filter: { id: { $ne: "00000000-0000-0000-0000-000000000000" } }, cursorPaging: { limit: 100 } };
  const d = await post("/categories/v1/categories/query", { treeReference: { appNamespace: "@wix/stores", treeKey: null }, query }, T);
  kat.push(...(d.categories || []));
  c = d.pagingMetadata?.hasNext ? d.pagingMetadata.cursors.next : null;
} while (c);
// Tidsspannen läses samtidigt. De är valda så att de blir ungefär lika stora.
const DEL = ["2000-01-01", "2026-09-15", "2026-10-18", "2026-10-30", "2026-11-05", "2026-11-25", "2026-12-10", "2100-01-01"].map((d) => d + "T00:00:00.000Z");
const V = new Map();
await Promise.all(DEL.slice(0, -1).map(async (fran, i) => {
  let m;
  do {
    const query = m ? { cursorPaging: { limit: 100, cursor: m } } : { filter: { $and: [{ createdDate: { $gte: fran } }, { createdDate: { $lt: DEL[i + 1] } }] }, sort: [{ fieldName: "createdDate", order: "ASC" }], cursorPaging: { limit: 100 } };
    const d = await post("/stores/v3/products/query", { fields: ["DIRECT_CATEGORIES_INFO"], query }, T);
    for (const p of d.products || []) V.set(p.id, { id: p.id, slug: p.slug, namn: p.name, synlig: p.visible, lager: p.inventory?.availabilityStatus, k: (p.directCategoriesInfo?.categories || []).map((x) => x.id || x._id) });
    m = d.pagingMetadata?.hasNext ? d.pagingMetadata.cursors.next : null;
  } while (m);
}));
writeFileSync(ut, JSON.stringify({ tid: new Date().toISOString(), kat: kat.map((k) => ({ id: k.id, namn: k.name, slug: k.slug, synlig: k.visible, far: k.parentCategory?.id || null, index: k.parentCategory?.index ?? null })), varor: [...V.values()] }));
console.log("kategorier", kat.length, "varor", V.size);
