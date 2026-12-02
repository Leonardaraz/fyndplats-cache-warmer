// Run: node --test --experimental-strip-types lib/kundvagn-paminnelse.test.ts
//
// ☠️ BARA FÖRSTA MEJLET (Leonard 2026-12-01: "Det räcker med första mailet att du
// glömde något i kundvagnen mailet. Dom andra 2 påminnelserna inklusive
// rabattkoden kan du ta bort"). lib/abandoned-cart.ts importerar Resend och Wix,
// så proven läser källan, som de andra proven av rutter gör.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const las = (vag: string) => readFileSync(new URL(`../${vag}`, import.meta.url), "utf8");
const finns = (vag: string) => existsSync(new URL(`../${vag}`, import.meta.url));

const flode = las("lib/abandoned-cart.ts");

test("bara mejl 1 finns: mallarna för mejl 2 och 3 och kodbyggaren är borta", () => {
  for (const vag of [
    "emails/abandoned-cart-2.tsx",
    "emails/abandoned-cart-3.tsx",
    "emails/abandoned-cart-3-no-code.tsx",
    "lib/rabattkupong.ts",
  ]) {
    assert.equal(finns(vag), false, `${vag} ska vara borta`);
  }
  assert.equal(finns("emails/abandoned-cart-1.tsx"), true);
  assert.match(flode, /import \{ renderAbandonedCart1 \} from '\.\.\/emails\/abandoned-cart-1';/);
  assert.doesNotMatch(flode, /renderAbandonedCart[23]|sendStep[23]|mintAbandonedCartCoupon|anvandaAdresser/);
});

test("☠️ ingen rabattkod skapas längre, bara återkallas", () => {
  const koder = las("lib/discount-codes.ts");
  assert.doesNotMatch(koder, /export async function mintAbandonedCartCoupon|POST|\/stores\/v2\/coupons'/);
  assert.match(koder, /export async function revokeCoupon\(/);
  // Ingen annan kod i butiken skapar kuponger i Wix.
  assert.doesNotMatch(flode, /method: 'POST'/);
});

test("påminnelsen går en timme efter korgen, och vagnen är klar efter den", () => {
  assert.match(flode, /export const PAMINNELSE_EFTER_MS = 1 \* ONE_HOUR_MS;/);
  assert.match(flode, /const subject = 'Du glömde något i kundvagnen';/);
  assert.match(flode, /const result = await sendStep1\(cart\);\s+await sattStatus\(cart\.id, 'done'\);\s+return result;/);
  // Inget nästa steg schemaläggs.
  assert.doesNotMatch(flode, /sattNastaSteg|nextStep: 2|nextStep: 3/);
});

test("☠️ en vagn som stod på steg 2 eller 3 avslutas utan mejl, och en oskickad kod återkallas", () => {
  const start = flode.indexOf("export async function processDueCart(");
  const kropp = flode.slice(start, flode.indexOf("async function kassanAterVunnen"));
  const stang = kropp.indexOf("if (step !== 1) {");
  assert.ok(stang > 0, "steg 2 och 3 stängs");
  // Före allt annat: inga uppslag, inget mejl.
  assert.ok(stang < kropp.indexOf("mejladNyligen("), "före kontrollerna");
  assert.ok(stang < kropp.indexOf("sendStep1("), "före mejlet");
  const gren = kropp.slice(stang, kropp.indexOf("}", kropp.indexOf("return", stang)) + 1);
  assert.match(gren, /if \(cart\.discount_code_wix_id\) await revokeCoupon\(cart\.discount_code_wix_id\);/);
  assert.match(gren, /await sattStatus\(cart\.id, 'done'\);/);
  assert.match(gren, /action: 'completed'/);
  assert.doesNotMatch(gren, /send|resend\(\)/i);
});

test("☠️ ett fel från Resend räknas inte som skickat och förbrukar inte kundens 30 dagar", () => {
  const steg1 = flode.slice(flode.indexOf("async function sendStep1("));
  assert.match(steg1, /const resendFel = send\.error \? String\(send\.error\.name \?\? send\.error\.message \?\? 'okänt'\) : null;/);
  assert.match(steg1, /if \(resendFel\) console\.error\('\[abandoned-cart\] Resend svarade fel', cart\.id, resendFel\);\s+else await loggaMejl\(cart, send\.data\?\.id \?\? null\);/);
  assert.match(steg1, /if \(resendFel\) return \{ cartId: cart\.id, step: 1, action: 'error', error: `resend: \$\{resendFel\}` \};/);
  // Adressen loggas aldrig.
  assert.doesNotMatch(steg1, /console\.\w+\([^)]*cart\.email/);
});

test("spärrarna står kvar: 30 dagar, avregistrering, återvunnen kassa och köp sedan korgen", () => {
  assert.match(flode, /const COOLDOWN_DAYS = 30;/);
  for (const sparr of ["mejladNyligen(cart.email.toLowerCase(), cooldownCutoff, cart.id)", "isSuppressed(cart.email)", "kassanAterVunnen(cart.id)", "ordrar.kopSedan("]) {
    assert.ok(flode.includes(sparr), sparr);
  }
  // Pushen följer med mejlet som förut.
  assert.match(flode, /firePush\(\{\s+userEmail: cart\.email,\s+channel: 'cart',/);
});

test("admins förhandsvisning, provrutten och cronen känner bara mejl 1", () => {
  const sida = las("app/admin/email-test/page.tsx");
  const rutt = las("app/api/admin/email-test/route.ts");
  for (const k of [sida, rutt]) {
    assert.match(k, /"abandoned-cart-1"/);
    assert.doesNotMatch(k, /abandoned-cart-2|abandoned-cart-3/);
  }
  const prov = las("app/api/dev/test-abandoned-cart/route.ts");
  assert.doesNotMatch(prov, /simulate_no_code|simulate_below_min|delaysMsOverride|anvandaAdresser/);
  assert.match(prov, /delayMsOverride: 1_000,/);
  const cron = las("app/api/cron/abandoned-cart-sender/route.ts");
  assert.match(cron, /const skickade = results\.filter\(\(r\) => r\.action === 'sent'\)\.length;/);
  assert.doesNotMatch(cron, /sent_no_code/);
});
