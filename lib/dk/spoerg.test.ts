import { test } from "node:test";
import assert from "node:assert/strict";
import { modtagSpoergsmaal, provSpoergsmaal, spoergLink, vareAf, type Spoergedeps, type Spoergsmaal } from "./spoerg.ts";
import { oenskelink } from "./oenske.ts";

const hel = { navn: " Eva  Holm ", mejl: " Eva@Test.dk ", ordre: "dk7k3qfp", besked: "Hej\n\nKan bordet stå ude?  ", vare: "bord-i-eg" };
function verden(over: Partial<Spoergedeps> = {}) {
  const sendt: { s: Spoergsmaal; navn: string | null; noegle: string }[] = [];
  const d: Spoergedeps = { vare: async (a) => (a === "bord-i-eg" ? "Bord i eg" : null), send: async (s, navn, noegle) => void sendt.push({ s, navn, noegle }), ...over };
  return { d, sendt };
}

test("spørgsmålet når os med varens navn, og beskedens linjer står, som kunden skrev dem", async () => {
  const { d, sendt } = verden();
  assert.deepEqual(await modtagSpoergsmaal(d, hel), { ok: true });
  assert.deepEqual(sendt[0].s, { navn: "Eva Holm", mejl: "eva@test.dk", ordre: "DK7K3QFP", besked: "Hej\n\nKan bordet stå ude?", vare: "bord-i-eg" });
  assert.equal(sendt[0].navn, "Bord i eg");
});

test("et dobbelt tryk giver samme nøgle, og et nyt spørgsmål en ny", async () => {
  const { d, sendt } = verden();
  for (const x of [hel, hel, { ...hel, besked: "Noget andet" }]) await modtagSpoergsmaal(d, x);
  assert.equal(sendt[0].noegle, sendt[1].noegle);
  assert.notEqual(sendt[0].noegle, sendt[2].noegle);
});

test("navn, e-mail og besked skal med. Vare og ordrenummer er valgfri", async () => {
  const { d, sendt } = verden();
  const r = await modtagSpoergsmaal(d, { ordre: "x" });
  assert.deepEqual(!r.ok && r.fejl && Object.keys(r.fejl).sort(), ["besked", "mejl", "navn"]);
  for (const x of [null, "x", [], { ...hel, mejl: "eva" }, { ...hel, besked: "  " }]) assert.equal((await modtagSpoergsmaal(d, x)).ok, false);
  assert.equal(sendt.length, 0);
  assert.deepEqual(await modtagSpoergsmaal(d, { ...hel, ordre: undefined, vare: undefined }), { ok: true });
  assert.deepEqual([sendt[0].s.ordre, sendt[0].s.vare, sendt[0].navn], ["", "", null]);
});

test("en ukendt vare eller et nedbrud i kataloget stopper ikke spørgsmålet", async () => {
  for (const [vare, over] of [["findes-ikke", {}], ["bord-i-eg", { vare: async () => Promise.reject(new Error("nede")) }]] as const) {
    const { d, sendt } = verden(over);
    assert.deepEqual(await modtagSpoergsmaal(d, { ...hel, vare }), { ok: true });
    assert.deepEqual([sendt[0].s.vare, sendt[0].navn], [vare, null]);
  }
  // Det, der ikke er en adresse, sendes ikke videre.
  assert.deepEqual(provSpoergsmaal({ ...hel, vare: "javascript:alert(1)" }), provSpoergsmaal({ ...hel, vare: "" }));
});

test("en robot får et ja, og intet bliver sendt", async () => {
  const { d, sendt } = verden();
  assert.deepEqual(await modtagSpoergsmaal(d, { ...hel, hp: "x" }), { ok: true });
  assert.equal(sendt.length, 0);
});

test("lange felter bliver kortet af, så mailen ikke kan fyldes", () => {
  const p = provSpoergsmaal({ ...hel, navn: "a".repeat(900), besked: "b".repeat(9000) });
  assert.ok(p.ok && p.s.navn.length === 120 && p.s.besked.length === 5000);
});

test("varen står efter #, så siden kun har én adresse", () => {
  assert.equal(spoergLink("bord-i-eg"), "/kundeservice#vare=bord-i-eg");
  assert.equal(vareAf("#vare=bord-i-eg"), "bord-i-eg");
  for (const h of ["", "#", "#vare=", "#vare=Bord%20i%20eg", "#andet"]) assert.equal(vareAf(h), "", h);
});

test("ønskelisten får varens egen adresse, på dansk", () => {
  assert.equal(oenskelink("bord-i-eg"), "https://gowish.com/da/quick-add?source=button&crawlerTarget=https%3A%2F%2Fwww.fyndplats.dk%2Fprodukt%2Fbord-i-eg");
});
