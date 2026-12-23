// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// Takten i formulären (lib/takt.ts): nyhetsbrevet, kontaktformuläret och
// företagsansökan (granskningen 2026-12-23).
import "./prov-tsx.mjs";
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { anropare, taktsparr } from "./takt.ts";

describe("taktspärren", () => {
  it("släpper igenom så många som får plats i fönstret, sedan ingen", () => {
    const tillaten = taktsparr(3, 60_000);
    assert.deepEqual([0, 1, 2, 3, 4].map((s) => tillaten("a", 1_000 * s)), [true, true, true, false, false]);
  });

  it("öppnar igen när det äldsta anropet lämnat fönstret, och ett nekat anrop räknas inte", () => {
    const tillaten = taktsparr(2, 60_000);
    assert.equal(tillaten("a", 0), true);
    assert.equal(tillaten("a", 30_000), true);
    assert.equal(tillaten("a", 59_999), false);
    assert.equal(tillaten("a", 60_000), true);
    assert.equal(tillaten("a", 61_000), false);
  });

  it("räknar varje avsändare för sig", () => {
    const tillaten = taktsparr(1, 60_000);
    assert.equal(tillaten("a", 0), true);
    assert.equal(tillaten("b", 0), true);
    assert.equal(tillaten("a", 1), false);
  });

  it("växer inte utan gräns: är listan full släpps de äldsta, inte den som är spärrad nu", () => {
    const tillaten = taktsparr(1, 60_000, 100);
    for (let i = 0; i < 500; i++) tillaten(`k${i}`, i);
    assert.equal(tillaten("k499", 500), false);
    assert.equal(tillaten("k0", 501), true);
  });
});

describe("anroparen", () => {
  const h = (v?: string) => new Headers(v === undefined ? {} : { "x-forwarded-for": v });
  it("är den första adressen", () => {
    assert.equal(anropare(h("203.0.113.7, 10.0.0.1")), "203.0.113.7");
  });
  it("är hela hushållet för IPv6: de sista fyra grupperna byter kunden själv", () => {
    assert.equal(anropare(h("2001:db8:1:2:aaaa:bbbb:cccc:dddd")), anropare(h("2001:db8:1:2:1:2:3:4")));
    assert.notEqual(anropare(h("2001:db8:1:2:1:2:3:4")), anropare(h("2001:db8:1:3:1:2:3:4")));
    assert.equal(anropare(h("2001:db8::1")), anropare(h("2001:db8:0:0:9::")));
  });
  it("är en gemensam nyckel när adressen saknas", () => {
    assert.equal(anropare(h()), "okand");
    assert.equal(anropare(h("  ")), "okand");
  });
});

describe("formulären", () => {
  beforeEach(() => {
    delete process.env.RESEND_API_KEY;
    // Ingen kontakt med Wix eller mejltjänsten i provet.
    globalThis.fetch = (async () => { throw new Error("inget nät i provet"); }) as typeof fetch;
  });
  const anrop = (vag: string, kropp: unknown, ip: string) =>
    new Request(`https://www.fyndplats.se${vag}`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(kropp) });

  it("kontaktformuläret säger ifrån efter fem meddelanden från samma håll", async () => {
    const { POST } = await import("../app/api/contact/route.ts");
    const kropp = { fornamn: "Prov", efternamn: "Provsson", epost: "prov@example.com", meddelande: "Hej" };
    const svar: number[] = [];
    for (let i = 0; i < 6; i++) svar.push((await POST(anrop("/api/contact", kropp, "203.0.113.10"))).status);
    assert.deepEqual(svar.slice(0, 5).includes(429), false);
    assert.equal(svar[5], 429);
    // En annan kund märker ingenting.
    assert.notEqual((await POST(anrop("/api/contact", kropp, "203.0.113.11"))).status, 429);
  });

  it("ett ofullständigt formulär förbrukar inget försök", async () => {
    const { POST } = await import("../app/api/contact/route.ts");
    for (let i = 0; i < 10; i++) assert.equal((await POST(anrop("/api/contact", { fornamn: "Prov" }, "203.0.113.12"))).status, 400);
    const kropp = { fornamn: "Prov", efternamn: "Provsson", epost: "prov@example.com", meddelande: "Hej" };
    assert.notEqual((await POST(anrop("/api/contact", kropp, "203.0.113.12"))).status, 429);
  });

  it("nyhetsbrevet säger ifrån efter fem anmälningar från samma håll", async () => {
    const { POST } = await import("../app/api/newsletter-signup/route.ts");
    const svar: number[] = [];
    for (let i = 0; i < 6; i++) svar.push((await POST(anrop("/api/newsletter-signup", { email: `prov${i}@example.com`, consent: true }, "203.0.113.20"))).status);
    assert.deepEqual(svar.slice(0, 5).includes(429), false);
    assert.equal(svar[5], 429);
  });
});
