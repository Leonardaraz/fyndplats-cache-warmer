import { afterEach, describe, expect, it } from "vitest";
import { KUND_BRAND, kundAvsandare, kundSidfotText, wrapInKundShell } from "./kundmejl";

describe("wrapInKundShell", () => {
  it("☠️ loggan ligger på den mörka rubrikraden — den är ritad för mörk botten", () => {
    const html = wrapInKundShell("<p>x</p>", "");
    const logga = html.indexOf(KUND_BRAND.logoUrl);
    expect(logga).toBeGreaterThan(-1);
    const rad = html.lastIndexOf("<td", logga);
    expect(html.slice(rad, logga)).toContain(`background:${KUND_BRAND.char}`);
  });

  it("☠️ sidfoten är skriven för kunden: kundservice, inga driftord", () => {
    const html = wrapInKundShell("<p>x</p>", "");
    expect(html).toContain("Behöver du hjälp?");
    expect(html).toContain("mailto:info@fyndplats.com");
    // Hårda mellanslag: numret bröts på två rader i en telefon ("+46 73 663" / "09 90").
    expect(html).toContain("+46&nbsp;73&nbsp;663&nbsp;09&nbsp;90</a>");
    // Numret är en länk på mobilen och bryts aldrig mitt i.
    expect(html).toContain('href="tel:+46736630990"');
    expect(html).not.toMatch(/sync-cron|okända länkar|automatiskt/i);
  });

  it("länkarna har butikens läsbara orange", () => {
    // #E5681F mot vitt är 3,4:1, under gränsen 4,5:1 för text. Butikens mejl bytte samma dag.
    const html = wrapInKundShell("<p>Hej</p>", "");
    expect(html).not.toMatch(/E5681F/i);
    expect(html).toMatch(/href="mailto:[^"]+" style="color:#C2410C;/);
  });

  it("förhandstexten ligger dold överst och escapas", () => {
    const html = wrapInKundShell("<p>x</p>", "Nu <b>finns</b> den");
    const dold = html.indexOf("display:none");
    expect(dold).toBeGreaterThan(-1);
    expect(dold).toBeLessThan(html.indexOf(KUND_BRAND.logoUrl));
    expect(html).toContain("Nu &lt;b&gt;finns&lt;/b&gt; den");
  });

  it("sidfoten har samma två rader som i butikens mejl: adressen och webbplatsen", () => {
    const html = wrapInKundShell("<p>x</p>", "y");
    expect(html).toMatch(/>Fyndplats · Bergviksgatan 10, 152 44 Södertälje<\/p>\s*<p [^>]*><a href="https:\/\/www\.fyndplats\.se"[^>]*>www\.fyndplats\.se<\/a><\/p>/);
  });
  it("innehållet hamnar mellan rubriken och sidfoten", () => {
    const html = wrapInKundShell('<p id="innehall">x</p>', "");
    const i = html.indexOf('id="innehall"');
    expect(i).toBeGreaterThan(html.indexOf(KUND_BRAND.logoUrl));
    expect(i).toBeLessThan(html.indexOf("Behöver du hjälp?"));
  });
});

describe("kundSidfotText", () => {
  it("samma uppgifter som HTML-sidfoten", () => {
    expect(kundSidfotText()).toBe(
      "Behöver du hjälp? Mejla info@fyndplats.com eller ring +46 73 663 09 90.\nFyndplats · Bergviksgatan 10, 152 44 Södertälje\nwww.fyndplats.se",
    );
  });
});

describe("kundAvsandare", () => {
  const forut = process.env.RESEND_KUND_FROM;
  afterEach(() => {
    if (forut === undefined) delete process.env.RESEND_KUND_FROM;
    else process.env.RESEND_KUND_FROM = forut;
  });

  it("butikens avsändare som standard, som orderbekräftelsen", () => {
    delete process.env.RESEND_KUND_FROM;
    expect(kundAvsandare()).toBe("Fyndplats <orders@fyndplats.se>");
  });

  it("går att byta i miljön", () => {
    process.env.RESEND_KUND_FROM = "Fyndplats <hej@fyndplats.se>";
    expect(kundAvsandare()).toBe("Fyndplats <hej@fyndplats.se>");
  });
});
