// Ser rubriker på samma nivå likadana ut på samma sida?
//
//   npx next build --experimental-build-mode compile && npx next start -p 3988
//   node scripts/rubriker.cjs 518 /returer /omoss /kategori/mobler
//
// Första argumentet är bredden. För varje sida skrivs h2-rubrikernas olika utseenden ut
// (typsnitt, storlek, tjocklek, läge) när de är fler än ett, och varje överrubrik vars streck
// inte stämmer: ett streck efter när den står till vänster, ett på var sida när den är mittad.
//
// Inte allt är fel: en etikett i en ruta, kortens rubriker och det mörka blocket sist har egna
// storlekar. Läs raderna och fråga om kunden ser två rubriker av samma slag.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- playwright ligger globalt, utanför package.json
const { chromium } = require("playwright");

const BAS = process.env.BAS || "http://localhost:3988";
const [, , breddArg, ...sidor] = process.argv;
const bredd = Number(breddArg);

/** Körs i sidan. */
function las() {
  const syns = (e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
  };
  const streck = (e, vad) => {
    const s = getComputedStyle(e, vad);
    return s.content !== "none" && s.display !== "none" && parseFloat(s.width) > 0;
  };
  const h2 = [...document.querySelectorAll("h2")].filter(syns).map((e) => {
    const s = getComputedStyle(e);
    return [`${s.fontFamily.split(",")[0].replace(/["']/g, "")} ${parseFloat(s.fontSize)} px ${s.fontWeight} ${s.textAlign === "center" ? "mittad" : "vänster"}`, e.textContent.trim().slice(0, 30)];
  });
  const over = [...document.querySelectorAll(".eyebrow, [class*=hero-eyebrow]")].filter(syns).map((e) => {
    const rubrik = e.parentElement.querySelector("h1, h2");
    const mittad = rubrik && getComputedStyle(rubrik).textAlign === "center";
    return { text: e.textContent.trim().slice(0, 30), mittad, fore: streck(e, "::before"), efter: streck(e, "::after") };
  });
  return { h2, over };
}

(async () => {
  const webb = await chromium.launch({ args: ["--no-proxy-server"] });
  let nasta = 0;
  const arbeta = async () => {
    const c = await webb.newContext({ viewport: { width: bredd, height: 900 }, isMobile: bredd < 800, hasTouch: bredd < 800 });
    while (nasta < sidor.length) {
      const sida = sidor[nasta++];
      const p = await c.newPage();
      try {
        await p.goto(BAS + sida, { waitUntil: "load", timeout: 45000 });
        const { h2, over } = await p.evaluate(las);
        const slag = new Map();
        for (const [stil, text] of h2) slag.set(stil, [...(slag.get(stil) || []), text]);
        const rader = slag.size > 1 ? [...slag].map(([stil, texter]) => `   h2 ${stil}: ${texter.slice(0, 3).join(" | ")}`) : [];
        for (const o of over) if (o.mittad ? !(o.fore && o.efter) : o.fore) rader.push(`   överrubriken "${o.text}" har fel streck`);
        if (rader.length) console.log([sida, ...rader].join("\n"));
      } catch (e) {
        console.log(`${sida}: ${String(e.message).split("\n")[0]}`);
      }
      await p.close();
    }
    await c.close();
  };
  await Promise.all([1, 2, 3, 4].map(arbeta));
  await webb.close();
  console.log(`${sidor.length} sidor lästa i ${bredd} px`);
})();
