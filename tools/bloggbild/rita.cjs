// Köpguidernas 3D-bilder (Leonard 2026-11-28): ritar studio.html till bilder.
//
//   node tools/bloggbild/rita.cjs tools/bloggbild/<guide>.json [namn]
//
// JSON-filen är en lista med bilder: { ut, typ, etikett, rubrik, accent,
// brickor: [{ bild, x, y, storlek, z, ry, marke, namn, fakta }], pelare: [...] }.
// "omslag" blir 1800 × 945 jpg (formen bloggen reserverar), "val" och "steg"
// blir 1200 × 1200 webp (inläggets bildrutor är kvadratiska). Med [namn] ritas
// bara bilden vars utfil innehåller namnet.
// En bild med "mall" ritas i den mallen i stället: matt.html ritar måttbilderna
// i matt.json (1200 × 1200 webp).
//
// Körs i en terminal med Playwright, aldrig i bygget: bilderna läggs i public/
// och checkas in.
/* eslint-disable @typescript-eslint/no-require-imports -- ett nodeskript i CommonJS */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const [, , fil, bara] = process.argv;
if (!fil) {
  console.error("node tools/bloggbild/rita.cjs <bilder.json> [namn]");
  process.exit(1);
}
const rot = path.resolve(__dirname, "../..");
const bilder = JSON.parse(fs.readFileSync(fil, "utf8")).filter((b) => !bara || b.ut.includes(bara));

(async () => {
  const webb = await chromium.launch();
  for (const b of bilder) {
    const omslag = b.typ === "omslag";
    const W = omslag ? 1800 : 1200;
    const H = omslag ? 945 : 1200;
    const ctx = await webb.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    await p.addInitScript((spec) => { window.BILD = spec; }, b);
    await p.goto("file://" + path.join(__dirname, b.mall || "studio.html"));
    await p.evaluate(() => window.KLAR);
    await p.waitForTimeout(300);
    const trasiga = await p.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src));
    if (trasiga.length) throw new Error(`${b.ut}: bilder laddades inte: ${trasiga.join(", ")}`);
    const ut = path.join(rot, b.ut);
    const klipp = { x: 0, y: 0, width: W, height: H };
    if (/\.jpe?g$/.test(ut)) {
      await p.screenshot({ path: ut, type: "jpeg", quality: b.kvalitet || 84, clip: klipp });
    } else {
      const png = await p.screenshot({ type: "png", clip: klipp });
      const data = await p.evaluate(async ([b64, q]) => {
        const i = new Image();
        i.src = "data:image/png;base64," + b64;
        await i.decode();
        const c = document.createElement("canvas");
        c.width = i.naturalWidth;
        c.height = i.naturalHeight;
        c.getContext("2d").drawImage(i, 0, 0);
        return c.toDataURL("image/webp", q);
      }, [png.toString("base64"), (b.kvalitet || 82) / 100]);
      fs.writeFileSync(ut, Buffer.from(data.split(",")[1], "base64"));
    }
    const typsnitt = await p.evaluate(() => [...new Set([...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family))]);
    console.log(`${b.ut}  ${W}×${H}  ${Math.round(fs.statSync(ut).size / 1024)} kB  typsnitt: ${typsnitt.join(", ")}`);
    await ctx.close();
  }
  await webb.close();
})().catch((e) => {
  console.error(String(e).slice(0, 600));
  process.exit(1);
});
