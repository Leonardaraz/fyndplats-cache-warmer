// node prova_smafel.mjs: kör koden ur bygg_smafel.mjs mot en låtsad Wix i minnet.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
process.argv[2] = "torrt";
const { kod } = await import("./bygg_smafel.mjs");
const plan = JSON.parse(readFileSync(new URL("./smafel.json", import.meta.url), "utf8"));

function butik() {
  const rad = {};
  const vara = (s) => (rad[s] ??= { id: "id-" + s, slug: s, revision: "7", visible: true, name: "Namn " + s, plainDescription: "<p>Text</p>", seoData: { tags: [{ type: "title", children: "T", custom: true }, { type: "meta", props: { name: "description", content: "B" } }, { type: "meta", props: { name: "robots", content: "x" } }], settings: { keywords: [] } } });
  for (const s of Object.keys(plan.fragor)) vara(s);
  for (const [s, [a]] of Object.entries(plan.titlar)) vara(s).seoData.tags[0].children = a;
  for (const [s, [a]] of Object.entries(plan.beskrivningar)) vara(s).seoData.tags[1].props.content = a;
  for (const [s, [a]] of Object.entries(plan.namn)) vara(s).name = a;
  return rad;
}
async function kor(rad, skriv, tid = "2026-12-28T01:35:00Z") {
  const skrivet = [];
  const wix = { request: async ({ method, url, body }) => {
    if (method === "POST") return { data: { products: body.query.filter.slug.$in.filter((s) => rad[s]).map((s) => structuredClone(rad[s])) } };
    assert.equal(method, "PATCH");
    const p = Object.values(rad).find((x) => url.endsWith("/" + x.id));
    assert.equal(body.product.revision, p.revision);
    assert.deepEqual(Object.keys(body.product).filter((k) => !["id", "revision"].includes(k)), body.fieldMask.paths);
    for (const f of body.fieldMask.paths) p[f] = body.product[f];
    p.revision = String(Number(p.revision) + 1); skrivet.push(p.slug); return { data: {} };
  } };
  const Klocka = class extends Date { constructor(...a) { super(...(a.length ? a : [tid])); } };
  const f = new Function("wix", "Date", "setTimeout", "return (" + kod(skriv) + ")");
  return { svar: await f(wix, Klocka, (r) => r())(), skrivet };
}
let n = 0; const ok = (namn, f) => f().then(() => { n++; console.log("ok", namn); });
await ok("torrt skriver ingenting och säger vad som skiljer", async () => {
  const { svar, skrivet } = await kor(butik(), false);
  assert.equal(skrivet.length, 0); assert.equal(svar.antal, 23);
  assert.ok(Object.values(svar.logg).every((x) => x.startsWith("skulle skriva")));
});
await ok("skarpt skriver 23 varor, och en omkörning skriver noll", async () => {
  const rad = butik(); const a = await kor(rad, true);
  assert.equal(a.skrivet.length, 23); assert.equal(a.svar.klara, 23); assert.deepEqual(a.svar.kvar, []);
  const v = rad["vaxthus-aluminium-skjutdorr-190x132-cm"].plainDescription;
  assert.ok(v.startsWith("<p>Text</p><h2>Vanliga frågor</h2>")); assert.equal(v.match(/font-weight: 700/g).length, 4);
  assert.equal(rad["bransledunk-metall-gul"].seoData.tags[0].children, "Bränsledunk i stål 20 liter, gul eller röd | Fyndplats");
  assert.equal(rad["bransledunk-metall-gul"].seoData.tags.length, 3); assert.equal(rad["bransledunk-metall-gul"].seoData.tags[0].custom, true);
  const b = await kor(rad, true); assert.equal(b.skrivet.length, 0); assert.equal(b.svar.klara, 23);
});
await ok("en vara som någon annan har ändrat rörs inte", async () => {
  const rad = butik(); rad["bransledunk-metall-gul"].seoData.tags[0].children = "Egen titel"; rad["paviljongtak-3x3-m-dubbeltak"].name = "Nytt namn"; rad["vaxthus-aluminium-skjutdorr-190x132-cm"].plainDescription += "<h2>Vanliga frågor</h2><p>x</p>"; rad["torsionsfjadrar-garageport-711"].visible = false;
  const { svar, skrivet } = await kor(rad, true);
  assert.equal(skrivet.length, 19); assert.match(svar.logg["bransledunk-metall-gul"], /^stopp: titel/); assert.match(svar.logg["paviljongtak-3x3-m-dubbeltak"], /^stopp: namnet/); assert.match(svar.logg["vaxthus-aluminium-skjutdorr-190x132-cm"], /redan andra frågor/); assert.equal(svar.logg["torsionsfjadrar-garageport-711"], "inte synlig");
});
await ok("ingenting körs i synkfönstren", async () => {
  for (const t of ["2026-12-28T00:12:00Z", "2026-12-28T03:20:00Z", "2026-12-28T01:46:00Z"]) { const { svar, skrivet } = await kor(butik(), true, t); assert.ok(svar.stopp); assert.equal(skrivet.length, 0); }
});
console.log(n, "av 4 prov klara");
