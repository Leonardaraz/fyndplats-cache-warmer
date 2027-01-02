import { test } from "node:test";
import assert from "node:assert/strict";
import { egneOmtaler, initialerAf, modtagAnmeldelse, samletKarakter, tillAnmeldelse, type Anmeldelse, type Anmeldelsesdeps } from "./anmeldelse.ts";

const V = "11111111-2222-4333-8444-555555555555";
const ordre = { status: "trukket", noegle: "k1", linjer: [{ v: V, navn: "Bord i eg" }], kunde: { fornavn: "eva marie", efternavn: "Holm" } };
const hel = { o: "DKAAAAAA", k: "k1", v: V, stjerner: 4, tekst: "  Flot bord, men skuffen binder lidt.  " };
function verden(over: Partial<Anmeldelsesdeps> = {}) {
  const gemt: Anmeldelse[] = [];
  const besked: string[] = [];
  const d: Anmeldelsesdeps = {
    nu: () => new Date("2027-04-02T10:00:00Z"),
    ordre: async (id) => (id === "DKAAAAAA" ? ordre : null),
    gem: async (a) => void gemt.push(a),
    besked: async (a, navn) => void besked.push(`${a.stjerner} ${navn}`),
    logg: () => {},
    ...over,
  };
  return { d, gemt, besked };
}

test("den, der har købt varen, kan skrive, og vi får besked", async () => {
  const { d, gemt, besked } = verden();
  assert.deepEqual(await modtagAnmeldelse(d, hel), { ok: true });
  assert.deepEqual(gemt, [{ _id: "DKAAAAAA-11111111", vare: V, ordre: "DKAAAAAA", navn: "E.H.", stjerner: 4, tekst: "Flot bord, men skuffen binder lidt.", dato: "2027-04-02" }]);
  assert.deepEqual(besked, ["4 Bord i eg"]);
  // Skriver kunden igen, er det den samme række.
  await modtagAnmeldelse(d, { ...hel, stjerner: 5 });
  assert.equal(gemt[1]._id, gemt[0]._id);
});

test("☠️ ingen andre kan skrive", async () => {
  const { d, gemt } = verden();
  for (const x of [null, {}, { ...hel, k: "forkert" }, { ...hel, k: undefined }, { ...hel, o: "DKXXXXXX" }, { ...hel, v: "en-anden-vare" }]) assert.deepEqual(await modtagAnmeldelse(d, x), { ok: false, kode: "ordre" }, JSON.stringify(x));
  const ikkeSendt = verden({ ordre: async () => ({ ...ordre, status: "reserveret" }) });
  assert.deepEqual(await modtagAnmeldelse(ikkeSendt.d, hel), { ok: false, kode: "ordre" });
  assert.equal(gemt.length + ikkeSendt.gemt.length, 0);
});

test("karakter og tekst skal med, og links og kontaktoplysninger må ikke", async () => {
  const { d, gemt } = verden();
  for (const over of [{ stjerner: 0 }, { stjerner: 6 }, { stjerner: 4.5 }, { stjerner: "4" }, { tekst: "ok" }, { tekst: undefined }, { tekst: "Se https://andet.dk her" }, { tekst: "Køb hos www.andet.dk" }, { tekst: "Skriv til mig på eva@test.dk" }, { tekst: "Ring til mig på 20 30 40 50" }]) {
    const r = await modtagAnmeldelse(d, { ...hel, ...over });
    assert.ok(!r.ok && r.kode === "tekst" && r.fejl, JSON.stringify(over));
  }
  assert.equal(gemt.length, 0);
  // Mål og priser er ikke telefonnumre.
  assert.equal((await modtagAnmeldelse(d, { ...hel, tekst: "Den måler 120 x 60 x 75 cm og kostede 1.499 kr." })).ok, true);
  assert.equal((await modtagAnmeldelse(d, { ...hel, tekst: "a".repeat(5000) })).ok, true);
  assert.equal(gemt.at(-1)!.tekst.length, 2000);
});

test("går beskeden til os ikke afsted, er omtalen stadig gemt", async () => {
  const { d, gemt } = verden({ besked: async () => Promise.reject(new Error("nede")) });
  assert.deepEqual(await modtagAnmeldelse(d, hel), { ok: true });
  assert.equal(gemt.length, 1);
});

test("navnet er kun initialer, og et tomt navn bliver til Køber", () => {
  assert.equal(initialerAf("eva marie", "holm"), "E.H.");
  assert.equal(initialerAf("Åse", ""), "Å.");
  assert.equal(initialerAf(" ", "-"), "Køber");
});

test("alle omtaler vises, også de dårlige. Kun den skjulte er væk", () => {
  const r = (x: object) => ({ _id: "a", vare: V, ordre: "o", navn: "E.H.", stjerner: 1, tekst: "Gik i stykker", dato: "2027-04-02", ...x });
  const egne = [r({}), r({ _id: "b", stjerner: 5, tekst: "God", dato: "2027-05-01" }), r({ _id: "c", skjult: true }), { _id: "d" }].flatMap((x) => tillAnmeldelse(x) ?? []);
  assert.equal(egne.length, 2);
  assert.deepEqual(egneOmtaler(egne).map((o) => [o.navn, o.stjerner, o.koebt]), [["E.H.", 5, true], ["E.H.", 1, true]]);
});

test("karakteren er samlet af producentens og vores egne", () => {
  assert.equal(samletKarakter(undefined, []), undefined);
  assert.deepEqual(samletKarakter({ antal: 10, snit: 4.5 }, []), { antal: 10, snit: 4.5 });
  assert.deepEqual(samletKarakter(undefined, [{ stjerner: 2 }, { stjerner: 3 }]), { antal: 2, snit: 2.5 });
  assert.deepEqual(samletKarakter({ antal: 8, snit: 5 }, [{ stjerner: 1 }, { stjerner: 1 }]), { antal: 10, snit: 4.2 });
});

test("☠️ initialer, der ligner opdigtede, bliver til Køber (Leonard 2026-10-30)", () => {
  assert.equal(initialerAf("Mette", "Hansen"), "M.H.");
  assert.equal(initialerAf("Åse", "Berg"), "Å.B.");
  assert.equal(initialerAf("Bo", "Andersen"), "B.A.", "baglæns er i orden");
  for (const [f, e] of [["Anna", "Berg"], ["Lars", "Møller"], ["William", "Juhl"], ["Yrsa", "Dam"], ["Karl", "Zacho"], ["Øjvind", "Ågård"]]) assert.equal(initialerAf(f, e), "Køber", `${f} ${e}`);
});
