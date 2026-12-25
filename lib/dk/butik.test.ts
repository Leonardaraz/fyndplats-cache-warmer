import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { absolut, adresselinje, bolag } from "./butik.ts";
import { saljarenKlar, tolkaInstallningar } from "./lage.ts";

test("☠️ sælgerens navn, adresse, mail og nummer er på plads: loven kræver dem på siden og i mailene", () => {
  assert.equal(bolag().namn, "Fyndplats AB");
  assert.equal(bolag().registrering, "Svensk org.nr. 559282-3164");
  assert.equal(bolag().momsnr, "SE559282316401");
  assert.equal(adresselinje(), "Bergviksgatan 10, 152 44 Södertälje, Sverige");
  const b = bolag();
  assert.equal(b.mejl, "info@fyndplats.com");
  assert.match(b.telefon, /^\+46 /);
  assert.equal(b.registrering, `Svensk org.nr. ${b.orgnr}`);
  assert.equal(absolut("/kurv"), "https://www.fyndplats.dk/kurv");
});

test("☠️ adressen åbner ikke butikken: det gør kun læget i Wix", () => {
  assert.equal(tolkaInstallningar(null).lage, "stangd");
  assert.equal(tolkaInstallningar({ lage: "stangd" }).lage, "stangd");
  assert.equal(tolkaInstallningar({ lage: "oppen" }).lage, saljarenKlar() ? "oppen" : "stangd");
  assert.equal(tolkaInstallningar({ lage: "oppen" }, false).lage, "stangd");
});

test("☠️ adressen står der, hvor kunden leder: sidefoden, kundeservice, betingelser, om os, privatlivspolitik, mails og formularen", () => {
  for (const fil of [
    "components/dk/ramme.tsx",
    "app/(dk)/kundeservice/page.dk.tsx",
    "components/dk/vilkaarstekst.tsx",
    "app/(dk)/om-os/page.dk.tsx",
    "app/(dk)/privatlivspolitik/page.dk.tsx",
    "emails/dk/mejl.tsx",
    "lib/dk/bilag.ts",
  ])
    assert.match(readFileSync(fil, "utf8"), /adresselinje\(\)/, fil);
  // Returvarer skal ikke hertil: adressen til dem får kunden i mailen.
  assert.match(readFileSync("app/(dk)/kundeservice/page.dk.tsx", "utf8"), /Send ikke returvarer hertil/);
});
