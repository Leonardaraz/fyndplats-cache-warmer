// Hvordan de danske mails SER UD i en telefon (gennemgangen 2027-01-02). Som
// lib/mejl-utseende.test.ts for den svenske butik.
import "../prov-tsx.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Los = any;
const { render } = (await import("@react-email/render")) as Los;
const { createElement: h } = (await import("react")) as Los;
const M = (await import("../../emails/dk/mejl.tsx")) as Los;

const linje = (antal: number) => ({ v: "1", t: "a", navn: "Konsolbord med høj kant, 100 cm, rustik brun", val: ["Sort"], antal, prisOre: 210200, billede: "a.jpg", adresse: "x" });
const o = {
  _id: "DK7K3QFP", noegle: "abc", metode: "MobilePay", sumOre: 630600, leveranstid: "3–6 hverdage", returdage: 30,
  kunde: { fornavn: "Mette", efternavn: "Jensen", adresse: "Testvej 12", postnr: "8000", by: "Aarhus C", mejl: "prov@example.com", telefon: "20304050" },
  linjer: [linje(1), { ...linje(2), v: "2" }],
};
const MAILS: Record<string, string> = Object.fromEntries(
  await Promise.all(
    Object.entries({
      ordre: h(M.Ordrebekraeftelse, { o, dato: "15. marts 2027" }),
      sendt: h(M.Sendt, { o, f: { id: "1", nummer: "0037", transportoer: "GLS" }, dato: "16. marts 2027" }),
      leveret: h(M.Leveret, { o }),
      annulleret: h(M.Annulleret, { o }),
      tilbage: h(M.Tilbagebetaling, { o, ore: 303900 }),
      fortryd: h(M.Fortrydelseskvittering, { f: { nummer: "F-1", navn: "Mette Jensen", mejl: "prov@example.com", ordre: "DK7K3QFP", varer: "Hele ordren", tidspunkt: "20. marts 2027 kl. 14.05" } }),
      paaLager: h(M.PaaLager, { v: { navn: "Entrémøbel", valg: "Sort", adresse: "x" } }),
      kode: h(M.Loginkode, { kode: "482 913", token: "t" }),
      bekraeft: h(M.Bekraeft, { t: { _id: "1", tekst: "Ja tak, Fyndplats AB må sende mig e-mails." } }),
      afmeldt: h(M.Afmeldt, {}),
      kurv: h(M.Kurvpaamindelse, { linjer: o.linjer, link: "https://www.fyndplats.dk/kurv", samtykkeId: "1" }),
    }).map(async ([n, e]) => [n, (await render(e)) as string] as const),
  ),
);
const tekst = (html: string) => html.replace(/<head[\s\S]*?<\/head>/, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, "").replaceAll("&nbsp;", "\u00a0");

test("☠️ der er ikke to punktummer efter et beløb", () => {
  for (const [n, html] of Object.entries(MAILS)) assert.doesNotMatch(tekst(html), /\.\.(?!\.)/, n);
});

test("logoet har billedets form: 600 × 140 vist i 44 punkters højde", () => {
  for (const [n, html] of Object.entries(MAILS)) assert.match(html, /email-logo"[^>]*width="189"|width="189"[^>]*email-logo"/, n);
});

test("telefonnummeret, momsnummeret og et tal med enhed deles ikke mellem to linjer", () => {
  for (const [n, html] of Object.entries(MAILS)) {
    const t = tekst(html);
    assert.match(t, /\+46\u00a073\u00a0663\u00a009\u00a090/, n);
    assert.match(t, /Momsnr\.\u00a0SE/, n);
    // Det usynlige tegn mod linjeskift vises som en firkant i ældre mailprogrammer.
    assert.doesNotMatch(t, /\u2060/, n);
  }
  assert.match(tekst(MAILS.ordre), /3–6\u00a0hverdage/);
});

test("prisen pr. stk. står kun, når der er flere", () => {
  const t = tekst(MAILS.ordre).replaceAll("\u00a0", " ");
  assert.match(t, /Antal: 1(?! ·)/);
  assert.match(t, /Antal: 2 · 2\.102 kr\. pr\. stk\./);
});
