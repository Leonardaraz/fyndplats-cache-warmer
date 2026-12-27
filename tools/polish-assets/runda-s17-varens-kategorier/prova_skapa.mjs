// Provar bygg_skapa.py mot en påhittad butik, utan nät. Rundorna körs i den ordning de ges:
//   node prova_skapa.mjs                                  (bara den här rundan)
//   node prova_skapa.mjs . ../runda-s18-vaxthus           (två rundor efter varandra)
//   KORTA=1 node prova_skapa.mjs ../runda-s19-sommar-och-aret-runt   (planen med korta id)
// Butiken tar högst 100 varor per anrop, så som Wix svar är begränsat.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HAR = dirname(fileURLToPath(import.meta.url));
const rundor = (process.argv.length > 2 ? process.argv.slice(2) : ["."]).map((r) => resolve(HAR, r));
const KORTA = process.env.KORTA ? ["--korta"] : [];
const kod = (runda, lage) => execFileSync("python3", ["-I", "bygg_skapa.py", lage, "--runda", runda, ...KORTA], { cwd: HAR, encoding: "utf8" });
const plan = new Map(rundor.map((r) => [r, JSON.parse(readFileSync(r + "/koppling.json", "utf8"))]));

const nyButik = () => {
  const foraldrar = Object.entries(Object.assign({}, ...[...plan.values()].map((p) => p.foraldrar)));
  const kat = foraldrar.map(([slug, id]) => ({ id, slug, name: slug.replaceAll("-", " "), visible: true, parentCategory: { id: "tradets-rot" }, varor: [] }));
  while (kat.length < 203) kat.push({ id: "g" + kat.length, slug: "gammal-" + kat.length, name: "Gammal " + kat.length, visible: true, varor: [] });
  const varor = new Map([...plan.values()].flatMap((p) => p.kategorier.flatMap((k) => k.produkter.map((x) => [x.id, { id: x.id, name: x.namn, visible: true }]))));
  // Varorna ligger redan i sin avdelning. En av dem ligger i två, som i Wix.
  for (const p of plan.values()) for (const k of p.kategorier) kat.find((c) => c.slug === k.foralder).varor.push(...k.produkter.map((x) => x.id));
  kat[1]?.varor.push([...varor.keys()][0]);
  return { kat, varor, skrivningar: 0, storst: 0 };
};
const sida = (body, lista) => {
  const p = body.cursorPaging ?? body.query.cursorPaging;
  const a = Number(p.cursor ?? 0);
  return { del: lista.slice(a, a + 100), pagingMetadata: { cursors: { next: a + 100 < lista.length ? String(a + 100) : undefined } } };
};
const kor = async (runda, lage, b) => {
  const svara = (s, body) => {
    if (s === "/categories/v1/categories/query") { const r = sida(body, b.kat); return { categories: r.del, pagingMetadata: r.pagingMetadata }; }
    if (s === "/stores/v3/products/query") return { products: body.query.filter.id.$in.map((i) => b.varor.get(i)).filter(Boolean) };
    if (s === "/categories/v1/categories") { b.skrivningar += 1; const category = { id: "ny" + b.kat.length, varor: [], ...body.category }; b.kat.push(category); return { category }; }
    const [, koppla] = s.match(/^\/categories\/v1\/bulk\/categories\/([^/]+)\/add-items$/) ?? [];
    if (koppla) {
      b.skrivningar += 1;
      b.storst = Math.max(b.storst, body.items.length);
      if (body.items.length > 100) throw new Error("fler än 100 varor i ett anrop");
      b.kat.find((k) => k.id === koppla).varor.push(...body.items.map((i) => i.catalogItemId));
      return { bulkActionMetadata: { totalSuccesses: body.items.length, totalFailures: 0, undetailedFailures: 0 } };
    }
    const [, lista] = s.match(/^\/categories\/v1\/categories\/([^/]+)\/list-items$/) ?? [];
    if (lista) { const r = sida(body, b.kat.find((k) => k.id === lista).varor); return { items: r.del.map((id) => ({ catalogItemId: id })), pagingMetadata: r.pagingMetadata }; }
    throw new Error("okänd adress " + s);
  };
  const wix = { request: async ({ url, body }) => ({ data: svara(url.replace("https://www.wixapis.com", ""), body) }) };
  return new Function("wix", "return (" + kod(runda, lage) + ")()")(wix).catch((e) => ({ kast: e.message, rader: [], ut: [], stopp: [] }));
};

let fel = 0;
const kolla = (namn, ok, visa) => { fel += ok ? 0 : 1; console.log((ok ? "OK   " : "FEL  ") + namn + "  " + (visa ?? "")); };
const b = nyButik();
let antal = b.kat.length;
for (const [runda, p] of plan) {
  const namn = runda.split("/").pop();
  const vantat = p.kategorier.map((k) => k.produkter.length);
  const u = await kor(runda, "skarpt", b);
  kolla(namn + " skapar och kopplar", !u.kast && u.ut?.length === vantat.length && u.ut.every((x, i) => x.utfall?.totalSuccesses === vantat[i]), u.kast ?? vantat.join("/"));
  antal += vantat.length;
  const l = await kor(runda, "las", b);
  kolla(namn + " läses tillbaka lika", l.lika === true && l.kategorier === antal, `lika=${l.lika} kategorier=${l.kategorier}`);
}
kolla("högst 100 varor per anrop", b.storst <= 100, "störst " + b.storst);
for (const runda of plan.keys()) {
  const fore = b.skrivningar;
  const u = await kor(runda, "skarpt", b);
  kolla(runda.split("/").pop() + " en andra körning stoppas", u.stopp?.length > 0 && b.skrivningar === fore, u.stopp?.[0]);
}
const [sista, sistaPlan] = [...plan].at(-1);
const k0 = sistaPlan.kategorier[0];
const vara = (x) => x.varor.get(k0.produkter[0].id);
for (const [namn, andra] of [
  ["varan finns inte", (x) => x.varor.delete(k0.produkter[0].id)],
  ["varan är dold", (x) => { vara(x).visible = false; }],
  ["fel sorts vara", (x) => { vara(x).name = "Kattklösträd"; }],
  ["avdelningen är dold", (x) => { x.kat.find((k) => k.slug === k0.foralder).visible = false; }],
  ["namnet är upptaget av en dold kategori", (x) => { Object.assign(x.kat[50], { name: k0.namn, visible: false }); }],
  ["adressen är upptagen", (x) => { x.kat[50].slug = k0.slug; }],
  // Bara med korta id: två varor som börjar likadant går inte att skilja åt.
  ...(process.env.KORTA ? [["två varor med samma början", (x) => { x.kat[0].varor.push(k0.produkter[0].id.slice(0, 8) + "-0000-4000-8000-000000000000"); }]] : []),
]) {
  const x = nyButik();
  andra(x);
  const u = await kor(sista, "skarpt", x);
  kolla(namn + " stoppar före första skrivningen", u.stopp?.length > 0 && x.skrivningar === 0, u.stopp?.[0]);
}
console.log(fel ? "FALLER: " + fel : "ALLT OK");
process.exit(fel ? 1 : 0);
