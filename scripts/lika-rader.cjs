// Ser alla rader i samma lista likadana ut?
//
//   npx next build --experimental-build-mode compile && npx next start -p 3988
//   node scripts/lika-rader.cjs 518 "/#meny" "/kategori/kok-husgerad#lista" /rea
//   node scripts/lika-rader.cjs 1366 "/#meny" /
//
// Första argumentet är bredden. En sida med #meny öppnar menyn och går igenom varje
// avdelning, #lista öppnar "Alla kategorier". Varje lista med tre rader eller fler läses,
// och en roll (radens text, namnet, antalet, bilden) som ser annorlunda ut än hos
// grannarna skrivs ut med typsnitt, storlek, tjocklek och färg.
//
// VARFÖR. Leonard hittade det två dagar i rad: rader utan bild (2026-12-31) och rader med
// tunnare, gråare text (2027-01-01). Båda var gjorda med flit och lästes som fel.
//
// Inte allt är fel: aktiv kategori, "Fri frakt" mot "+ 49 kr frakt" och rubriker som inte är
// en lista kommer också med. Läs raderna och fråga om kunden förstår skillnaden.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- playwright ligger globalt, utanför package.json
const { chromium } = require("playwright");

const [, , breddArg, ...sidor] = process.argv;
const bredd = Number(breddArg);
const mobil = bredd < 800;
const BAS = process.env.BAS || "http://localhost:3988";

/** Körs i sidan. En rad per roll som inte ser likadan ut i hela listan. */
function avvikelser() {
  const syns = (e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
  };
  const stil = (e) => {
    const s = getComputedStyle(e);
    return [s.fontFamily.split(",")[0].replace(/"/g, ""), s.fontSize, s.fontWeight, s.color, s.textTransform].join(" ");
  };
  const egenText = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const ut = [];
  for (const lista of document.querySelectorAll("body *")) {
    const perTagg = {};
    for (const barn of lista.children) if (!/^(SCRIPT|STYLE)$/.test(barn.tagName) && syns(barn)) (perTagg[barn.tagName] ??= []).push(barn);
    for (const [tagg, rader] of Object.entries(perTagg)) {
      if (rader.length < 3) continue;
      const roller = new Map();
      for (const rad of rader) {
        const sedda = new Set();
        for (const e of [rad, ...rad.querySelectorAll("*")]) {
          const bild = e.tagName === "IMG";
          if (!syns(e) || (!bild && !egenText(e))) continue;
          const roll = (e === rad ? tagg : `${e.tagName}.${e.classList[0] || ""}`) + (bild ? " (bild)" : "");
          if (sedda.has(roll)) continue;
          sedda.add(roll);
          const ruta = e.getBoundingClientRect();
          const varde = bild ? `${Math.round(ruta.width / 4) * 4}×${Math.round(ruta.height / 4) * 4}` : stil(e);
          const m = roller.get(roll) ?? new Map();
          m.set(varde, [...(m.get(varde) ?? []), rad.textContent.trim().replace(/\s+/g, " ").slice(0, 34)]);
          roller.set(roll, m);
        }
      }
      for (const [roll, m] of roller) {
        const antal = [...m.values()].reduce((a, x) => a + x.length, 0);
        if (m.size < 2 || antal < 3) continue;
        const [vanlig, ...andra] = [...m].sort((a, b) => b[1].length - a[1].length);
        ut.push(`${lista.tagName.toLowerCase()}.${String(lista.className).split(" ")[0]} ${roll} | ${vanlig[0]} (${vanlig[1].length}) | ` +
          andra.map(([v, x]) => `${v} (${x.length}): ${x.slice(0, 3).join(" / ")}`).join(" || "));
      }
    }
  }
  return ut;
}

(async () => {
  const webb = await chromium.launch({ args: ["--no-proxy-server"] });
  const kontext = await webb.newContext({ viewport: { width: bredd, height: 950 }, isMobile: mobil, hasTouch: mobil, locale: "sv-SE" });
  const skrivna = new Set();
  const las = async (sida, namn) => {
    for (const rad of await sida.evaluate(avvikelser)) {
      const nyckel = rad.replace(/ \(\d+\)[^|]*/g, "");
      if (skrivna.has(nyckel)) continue;
      skrivna.add(nyckel);
      console.log(`[${bredd} ${namn}] ${rad}`.slice(0, 420));
    }
  };
  for (const s of sidor) {
    const [adress, del] = s.split("#");
    const sida = await kontext.newPage();
    await sida.goto(BAS + adress, { waitUntil: "load", timeout: 50000 });
    await sida.waitForTimeout(700);
    const nej = sida.getByRole("button", { name: "Endast nödvändiga" });
    if (await nej.count()) await nej.first().click().catch(() => {});
    if (!mobil) await sida.mouse.move(2, 2); // en rad under musen har hovringsfärg
    if (del === "meny" && mobil) {
      await sida.locator('button[aria-label="Öppna meny"]').first().tap();
      await sida.waitForTimeout(900);
      await las(sida, "meny");
      const avdelningar = sida.locator(".mm-avd");
      const antal = await avdelningar.count();
      for (let i = 0; i < antal; i++) {
        const namn = (await avdelningar.nth(i).textContent()).trim().slice(0, 20);
        await avdelningar.nth(i).tap();
        await sida.waitForTimeout(600);
        await las(sida, `meny: ${namn}`);
        await sida.locator('.mm-steg-2 button[aria-label*="illbaka"]').first().tap();
        await sida.waitForTimeout(500);
      }
      console.log(`[${bredd}] menyns ${antal} avdelningar är lästa`);
    } else if (del === "meny") {
      const lankar = sida.locator(".meganav > .meganav-link[aria-haspopup]");
      const antal = await lankar.count();
      for (let i = 0; i < antal; i++) {
        await lankar.nth(i).hover();
        await sida.waitForTimeout(500);
        await las(sida, `meny: ${(await lankar.nth(i).textContent()).trim()}`);
      }
      console.log(`[${bredd}] menyns ${antal} avdelningar är lästa`);
    } else {
      if (del === "lista") {
        await sida.locator(".catdrop-btn").first().click();
        await sida.waitForTimeout(900);
      }
      await las(sida, s);
    }
    await sida.close();
  }
  await webb.close();
})();
