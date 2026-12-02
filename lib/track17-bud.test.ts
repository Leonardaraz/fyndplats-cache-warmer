// Run: node --test --experimental-strip-types lib/track17-bud.test.ts
//
// ☠️ VEVOR-ordern #10340 (2026-12-02): ett GLS-paket med 11 siffror
// registrerades hos 17TRACK som PPL CZ vid utskicket, fast det stod GLS i Wix.
// 17TRACK kände inte igen numret, och formgissningen säger PPL för 11 siffror.
// Budet i Wix ska väga tyngre än formen, och en GLS-bekräftelse på /sparning
// ska rätta ett nummer som redan ligger fel. Numren här är påhittade.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { hintForBud, registerHosBud, registerWith17Track } from "./track17.ts";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");

type Anrop = { number?: string; carrier?: number };

async function medFejk17Track(
  svar: Array<Record<string, unknown>>,
  kor: () => Promise<void>,
): Promise<{ anrop: Anrop[]; loggar: string[] }> {
  const anrop: Anrop[] = [];
  const loggar: string[] = [];
  const fetchFore = globalThis.fetch;
  const warnFore = console.warn;
  const logFore = console.log;
  const nyckelFore = process.env.TRACK17_API_KEY;
  process.env.TRACK17_API_KEY = "prov-nyckel-inte-riktig";
  let i = 0;
  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    const [forsta] = JSON.parse(String(init?.body)) as Anrop[];
    anrop.push(forsta);
    const data = svar[Math.min(i++, svar.length - 1)];
    return new Response(JSON.stringify({ code: 0, data }), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  console.warn = (...delar: unknown[]) => void loggar.push(delar.map(String).join(" "));
  console.log = (...delar: unknown[]) => void loggar.push(delar.map(String).join(" "));
  try {
    await kor();
  } finally {
    globalThis.fetch = fetchFore;
    console.warn = warnFore;
    console.log = logFore;
    if (nyckelFore === undefined) delete process.env.TRACK17_API_KEY;
    else process.env.TRACK17_API_KEY = nyckelFore;
  }
  return { anrop, loggar };
}

const godtagen = (number: string, carrier: number) => ({ accepted: [{ number, carrier }], rejected: [] });
const avvisad = (number: string, code: number) => ({ accepted: [], rejected: [{ number, error: { code } }] });
const OKAND = -18019903;
const REDAN = -18019901;

test("hintForBud: budet i Wix ger 17TRACK:s nyckel, tvetydiga och okända ger null", () => {
  assert.equal(hintForBud("GLS")?.key, 100005);
  assert.equal(hintForBud(" gls ")?.key, 100005);
  assert.equal(hintForBud("PPL")?.key, 100176);
  assert.equal(hintForBud("DPD")?.key, 100007);
  assert.equal(hintForBud("UPS")?.key, 100002);
  assert.equal(hintForBud("ups")?.key, 100002);
  assert.equal(hintForBud("PostNord")?.key, 19241);
  // DHL har flera nycklar hos 17TRACK, och maskeringens neutrala ord säger inget.
  for (const bud of ["DHL", "Fraktpartner", "Transportör", "", undefined, null, "GLS France"]) {
    assert.equal(hintForBud(bud), null, String(bud));
  }
});

test("registerWith17Track: ett GLS-nummer med 11 siffror blir GLS när Wix säger GLS (order #10340)", async () => {
  const { anrop, loggar } = await medFejk17Track(
    [avvisad("90123456789", OKAND), godtagen("90123456789", 100005)],
    () => registerWith17Track("90123456789", "10340", "GLS"),
  );
  assert.deepEqual(anrop.map((a) => a.carrier), [undefined, 100005]);
  assert.ok(loggar.some((l) => l.includes("carrier-hint GLS (100005) ur budet i Wix")), loggar.join("\n"));
});

test("registerWith17Track: utan bud gäller formen (21 → PPL, 90 → GLS, 31 → ingen gissning)", async () => {
  const ppl = await medFejk17Track(
    [avvisad("21012345678", OKAND), godtagen("21012345678", 100176)],
    () => registerWith17Track("21012345678"),
  );
  assert.deepEqual(ppl.anrop.map((a) => a.carrier), [undefined, 100176]);
  assert.ok(ppl.loggar.some((l) => l.includes("ur numrets form")), ppl.loggar.join("\n"));
  // Sista auditen 2026-12-02: ett GLS-nummer (^90) blev PPL med det gamla breda
  // mönstret också när en kund frågade /sparning, där budet saknas.
  const gls = await medFejk17Track(
    [avvisad("90123456789", OKAND), godtagen("90123456789", 100005)],
    () => registerWith17Track("90123456789"),
  );
  assert.deepEqual(gls.anrop.map((a) => a.carrier), [undefined, 100005]);
  // AliExpress-nummer (^31) gissas inte alls.
  const ae = await medFejk17Track([avvisad("31234567890", OKAND)], () => registerWith17Track("31234567890"));
  assert.deepEqual(ae.anrop.map((a) => a.carrier), [undefined]);
});

test("registerWith17Track: ett tvetydigt bud (DHL) lämnar valet åt formen", async () => {
  const { anrop } = await medFejk17Track(
    [avvisad("21012345678", OKAND), godtagen("21012345678", 100176)],
    () => registerWith17Track("21012345678", null, "DHL"),
  );
  assert.deepEqual(anrop.map((a) => a.carrier), [undefined, 100176]);
});

test("registerWith17Track: ett GLS-nummer med 12 siffror registreras nu också (förut ingen hint alls)", async () => {
  const utanBud = await medFejk17Track([avvisad("901234567890", OKAND)], () => registerWith17Track("901234567890"));
  assert.deepEqual(utanBud.anrop.map((a) => a.carrier), [undefined]);
  const medBud = await medFejk17Track(
    [avvisad("901234567890", OKAND), godtagen("901234567890", 100005)],
    () => registerWith17Track("901234567890", null, "GLS"),
  );
  assert.deepEqual(medBud.anrop.map((a) => a.carrier), [undefined, 100005]);
});

test("registerWith17Track: känner 17TRACK igen numret rör budet ingenting", async () => {
  const { anrop } = await medFejk17Track([godtagen("1Z999AA10123456784", 100002)], () =>
    registerWith17Track("1Z999AA10123456784", null, "GLS"),
  );
  assert.deepEqual(anrop.map((a) => a.carrier), [undefined]);
});

test("registerWith17Track: PostNords former går först till PostNord, vad Wix än säger", async () => {
  const { anrop } = await medFejk17Track([godtagen("10123456789012", 19241)], () =>
    registerWith17Track("10123456789012", null, "DPD"),
  );
  assert.deepEqual(anrop.map((a) => a.carrier), [19241]);
  // PostNord avvisar och 17TRACK känner inte igen numret: budet får sista ordet.
  const efter = await medFejk17Track(
    [avvisad("10123456789012", -18019911), avvisad("10123456789012", OKAND), godtagen("10123456789012", 100005)],
    () => registerWith17Track("10123456789012", null, "GLS"),
  );
  assert.deepEqual(efter.anrop.map((a) => a.carrier), [19241, undefined, 100005]);
  // Utan bud är hinten PostNord igen, som just avvisade: inget tredje anrop.
  const utan = await medFejk17Track(
    [avvisad("10123456789012", -18019911), avvisad("10123456789012", OKAND)],
    () => registerWith17Track("10123456789012"),
  );
  assert.deepEqual(utan.anrop.map((a) => a.carrier), [19241, undefined]);
});

test("registerHosBud: registrerar direkt hos budet, tyst när det redan finns, inget för okänt bud", async () => {
  const ny = await medFejk17Track([godtagen("90123456789", 100005)], () => registerHosBud("90123456789", "GLS"));
  assert.deepEqual(ny.anrop.map((a) => a.carrier), [100005]);
  assert.ok(ny.loggar.some((l) => l.includes("registrerad hos GLS (100005)")), ny.loggar.join("\n"));

  const redan = await medFejk17Track([avvisad("90123456789", REDAN)], () => registerHosBud("90123456789", "GLS"));
  assert.deepEqual(redan.anrop.map((a) => a.carrier), [100005]);
  assert.deepEqual(redan.loggar, []);

  const avvisat = await medFejk17Track([avvisad("90123456789", -18019911)], () => registerHosBud("90123456789", "GLS"));
  assert.ok(avvisat.loggar.some((l) => l.includes("GLS avvisade numret (kod -18019911)")), avvisat.loggar.join("\n"));

  const okant = await medFejk17Track([godtagen("90123456789", 1)], () => registerHosBud("90123456789", "DHL"));
  assert.deepEqual(okant.anrop, []);
});

// --- Var budet kommer ifrån ------------------------------------------------

test("wix-webhook: utskicket skickar med budet från Wix till 17TRACK-registreringen", () => {
  const src = las("app", "api", "wix-webhook", "route.ts");
  // Fulfillment-vägen: budet för just det numrets sändning.
  assert.match(src, /registerWith17Track\(tn, mappadOrder, budForNummer\(fulfillmentsArr, tn, order\)\)/);
  assert.match(src, /function budForNummer\([\s\S]*?sandningarIFulfillment\(x\)\.some\(\(s\) => s\.trackingNumber === trackingNumber\)[\s\S]*?maskatBud\(f, order\)/);
  // Mappningen (order_shipped-vägen) registrerar med budet den fick.
  assert.match(src, /await registerWith17Track\(opts\.trackingNumber, opts\.orderId, opts\.bud\)/);
  assert.match(src, /customerPhone: extractCustomerPhone\(orderForCustomer\) \?\? null,\s*bud: built\.bud,/);
});

test("/api/track: när GLS egen spårning bekräftar paketet läggs GLS till hos 17TRACK efter svaret", () => {
  const src = las("app", "api", "track", "route.ts");
  assert.match(src, /import \{ NextResponse, after, type NextRequest \} from "next\/server";/);
  const gls = src.slice(src.indexOf("const body = gls ? buildGlsBody(tn, gls, eta) : null;"));
  const villkor = gls.indexOf('if (maskCarrier(leverantor17) !== "GLS")');
  const registrering = gls.indexOf('after(() => registerHosBud(tn, "GLS"))');
  const svar = gls.indexOf("return NextResponse.json(body, { status: 200 });");
  assert.ok(villkor > 0 && registrering > villkor && svar > registrering, "GLS ska registreras före svaret, och bara när 17TRACK inte redan har GLS");
});
