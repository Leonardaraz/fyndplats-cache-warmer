import { test } from "node:test";
import assert from "node:assert/strict";
import { danskBygge } from "./bygge.ts";

// Varje bredd skrivs ut i varje bilds srcset. En kategorisida har 48 kort med två bilder
// var, så tolv bredder blev 700 kB html (mätt 2026-12-25).
test("det danska bygget skriver få bildbredder och behåller resten av bildinställningarna", () => {
  const bas = { images: { loaderFile: "./lib/image-loader.ts", imageSizes: [32, 48, 64, 265, 542], deviceSizes: [640, 750, 828, 3840], qualities: [60, 75] } };
  const { images } = danskBygge(bas, "");
  assert.ok(images!.imageSizes!.length <= 5 && images!.deviceSizes!.length <= 4);
  assert.equal(images!.loaderFile, "./lib/image-loader.ts");
  assert.deepEqual(images!.qualities, [60, 75]);
  assert.deepEqual(bas.images.deviceSizes, [640, 750, 828, 3840], "det svenska byggets bredder rörs inte");
});
