// Run: node --test --experimental-strip-types lib/track17-registreringar.test.ts
//
// ☠️ Order #10313 (Leonard 2026-12-02): ett VEVOR-paket som PostNord delar ut
// stod som "Registrerat" utan händelser på /sparning, fast PostNord hade en
// föravisering. 17TRACK hade godtagit numret hos en transportör som inte hade
// paketet, och rutten läste bara första raden. Numren här är påhittade.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { antalHandelser, bastForst, sammanfoga } from "./track17-registreringar.ts";
import { POSTNORD_SE_NYCKEL, postnordForm, registerWith17Track } from "./track17.ts";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");

const rad = (carrier: number | undefined, handelser: number, senaste?: string) => ({
  carrier,
  track_info: {
    latest_event: senaste ? { time_iso: senaste } : null,
    tracking: { providers: [{ events: Array.from({ length: handelser }, (_, i) => ({ i })) }] },
  },
});

test("antalHandelser räknar alla led och tål tomma rader", () => {
  assert.equal(antalHandelser(rad(1, 3)), 3);
  assert.equal(
    antalHandelser({ track_info: { tracking: { providers: [{ events: [1, 2] }, null, { events: null }, { events: [3] }] } } }),
    3,
  );
  assert.equal(antalHandelser({}), 0);
  assert.equal(antalHandelser({ track_info: null }), 0);
});

test("bastForst: raden med händelser först, annars 17TRACK:s ordning", () => {
  const gissad = rad(100007, 0);
  const postnord = rad(POSTNORD_SE_NYCKEL, 1);
  assert.deepEqual(bastForst([gissad, postnord]), [postnord, gissad]);
  // Lika många: raden med senaste händelse först, sedan 17TRACK:s ordning.
  const a = rad(1, 0);
  const b = rad(2, 0, "2026-11-28T22:22:00+01:00");
  const c = rad(3, 0);
  assert.deepEqual(bastForst([a, b, c]), [b, a, c]);
  assert.deepEqual(bastForst([a, c]), [a, c]);
  // Listan som skickas in ändras inte.
  const in_ = [gissad, postnord];
  bastForst(in_);
  assert.deepEqual(in_, [gissad, postnord]);
  assert.deepEqual(bastForst([]), []);
});

test("sammanfoga: PostNords rad läggs in, samma transportör blir en rad, ingen rad försvinner", () => {
  const gissad = rad(100007, 0);
  const pnTom = rad(POSTNORD_SE_NYCKEL, 0);
  const pnMed = rad(POSTNORD_SE_NYCKEL, 2);
  // Typfallet: 17TRACK gav sin gissning utan händelser, PostNords rad har dem.
  assert.deepEqual(sammanfoga([gissad], [pnMed]), [pnMed, gissad]);
  // PostNord fanns redan med i svaret: en rad, den med flest händelser.
  assert.deepEqual(sammanfoga([pnTom, gissad], [pnMed]), [pnMed, gissad]);
  assert.deepEqual(sammanfoga([pnMed], [pnTom]), [pnMed]);
  // Rader utan transportörsnyckel slås aldrig ihop.
  const utan1 = rad(undefined, 0);
  const utan2 = rad(undefined, 1);
  assert.deepEqual(sammanfoga([utan1], [utan2]), [utan2, utan1]);
  assert.deepEqual(sammanfoga([], []), []);
});

test("10 + 12 siffror är en PostNord-form (VEVOR från Frankrike), fel längd är det inte", () => {
  assert.equal(postnordForm("10123456789012"), true);
  assert.equal(postnordForm(" 10123456789012 "), true);
  assert.equal(postnordForm("1012345678901"), false); // 13 siffror
  assert.equal(postnordForm("101234567890123"), false); // 15 siffror
  assert.equal(postnordForm("1012345678901A"), false);
  // De andra formerna är oförändrade.
  assert.equal(postnordForm("07123456789012"), true);
  assert.equal(postnordForm("13123456789012"), true);
  assert.equal(postnordForm("RR123456789SE"), true);
  assert.equal(postnordForm("01234567890123"), false); // DPD
  assert.equal(postnordForm("21012345678"), false); // PPL
  assert.equal(POSTNORD_SE_NYCKEL, 19241);
});

// --- registerWith17Track med en fejkad 17TRACK ---------------------------

type Anrop = { number?: string; carrier?: number; destination_country?: string };

async function medFejk17Track(
  svar: Array<Record<string, unknown>>,
  kor: () => Promise<void>,
): Promise<{ anrop: Anrop[]; varningar: string[] }> {
  const anrop: Anrop[] = [];
  const varningar: string[] = [];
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
  console.warn = (...delar: unknown[]) => void varningar.push(delar.map(String).join(" "));
  console.log = () => {};
  try {
    await kor();
  } finally {
    globalThis.fetch = fetchFore;
    console.warn = warnFore;
    console.log = logFore;
    if (nyckelFore === undefined) delete process.env.TRACK17_API_KEY;
    else process.env.TRACK17_API_KEY = nyckelFore;
  }
  return { anrop, varningar };
}

const godtagen = (number: string, carrier: number) => ({ accepted: [{ number, carrier }], rejected: [] });
const avvisad = (number: string, code: number) => ({ accepted: [], rejected: [{ number, error: { code } }] });

test("registerWith17Track: en PostNord-form registreras hos PostNord i första försöket", async () => {
  const { anrop } = await medFejk17Track([godtagen("10123456789012", 19241)], () => registerWith17Track("10123456789012", "ord-1"));
  assert.equal(anrop.length, 1);
  assert.equal(anrop[0].carrier, 19241);
  assert.equal(anrop[0].destination_country, "SE");
});

test("registerWith17Track: redan registrerad hos PostNord är klart, inget mer anrop", async () => {
  const { anrop } = await medFejk17Track([avvisad("10123456789012", -18019901)], () => registerWith17Track("10123456789012"));
  assert.equal(anrop.length, 1);
  assert.equal(anrop[0].carrier, 19241);
});

test("registerWith17Track: avvisar 17TRACK PostNord provas 17TRACK:s egen gissning, som förut", async () => {
  const { anrop, varningar } = await medFejk17Track(
    [avvisad("10123456789012", -18019911), godtagen("10123456789012", 100007)],
    () => registerWith17Track("10123456789012"),
  );
  assert.equal(anrop.length, 2);
  assert.equal(anrop[0].carrier, 19241);
  assert.equal(anrop[1].carrier, undefined);
  assert.ok(varningar.some((v) => v.includes("PostNord avvisade numret")), varningar.join("\n"));
});

test("registerWith17Track: PostNord avvisad och ingen transportör hittad ger inget tredje anrop", async () => {
  const { anrop } = await medFejk17Track(
    [avvisad("10123456789012", -18019911), avvisad("10123456789012", -18019903)],
    () => registerWith17Track("10123456789012"),
  );
  assert.equal(anrop.length, 2);
});

test("registerWith17Track: andra former börjar med 17TRACK:s egen gissning, som förut", async () => {
  // DPD: gissningen godtas direkt.
  const dpd = await medFejk17Track([godtagen("01234567890123", 100007)], () => registerWith17Track("01234567890123"));
  assert.deepEqual(dpd.anrop.map((a) => a.carrier), [undefined]);
  // PPL: gissningen går bet, och hinten används i andra försöket.
  const ppl = await medFejk17Track(
    [avvisad("21012345678", -18019903), godtagen("21012345678", 100176)],
    () => registerWith17Track("21012345678"),
  );
  assert.deepEqual(ppl.anrop.map((a) => a.carrier), [undefined, 100176]);
  // Okänd form: ingen hint, ett anrop.
  const okand = await medFejk17Track([avvisad("ABCDEFGH12", -18019903)], () => registerWith17Track("ABCDEFGH12"));
  assert.equal(okand.anrop.length, 1);
});

test("registerWith17Track: byter 17TRACK transportören syns det i loggen", async () => {
  const { varningar } = await medFejk17Track([godtagen("10123456789012", 100007)], () => registerWith17Track("10123456789012"));
  assert.ok(varningar.some((v) => v.includes("bad om transportör 19241, 17TRACK valde 100007")), varningar.join("\n"));
});

// --- /api/track läser raden med händelserna ------------------------------

test("/api/track: gettrackinfo tar en transportör och lägger raden med händelser först", () => {
  const src = las("app", "api", "track", "route.ts");
  assert.match(src, /async function gettrackinfo\(tn: string, apiKey: string, carrier\?: number\)/);
  assert.match(src, /JSON\.stringify\(\[carrier \? \{ number: tn, carrier \} : \{ number: tn \}\]\)/);
  assert.match(src, /accepted: bastForst\(rader\)/);
  assert.match(src, /gettrackinfo\(tn, apiKey, POSTNORD_SE_NYCKEL\)/);
  assert.match(src, /accepted: sammanfoga\(/);
});

test("/api/track: PostNords rad hämtas före registreringen och igen efter den", () => {
  const src = las("app", "api", "track", "route.ts");
  const get = src.slice(src.indexOf("export async function GET"));
  const forsta = get.indexOf("if (!hasRealEvents(json) && postnord) json = await medPostNord(json, tn, apiKey);");
  const registrering = get.indexOf("await registerWith17Track(tn);");
  const andra = get.indexOf("if (!hasRealEvents(json) && postnord) json = await medPostNord(json, tn, apiKey);", registrering);
  assert.ok(forsta > 0, "PostNords rad hämtas inte före registreringen");
  assert.ok(registrering > forsta, "registreringen ska komma efter första hämtningen");
  assert.ok(andra > registrering, "PostNords rad hämtas inte igen efter registreringen");
  assert.match(get, /const postnord = postnordForm\(tn\);/);
});

test("/api/track: ett väntande svar loggar vilka transportörer 17TRACK har numret hos", () => {
  const src = las("app", "api", "track", "route.ts");
  assert.match(src, /väntar på händelser; 17TRACK har numret hos/);
});
