// Vilka sortssidor varje vara hör till, med motorns regler (lib/polish/typregler.ts).
//   node --experimental-strip-types typer.mjs <varor.json>   →  {slug: [sidor]} på stdout
import { readFileSync } from "node:fs";
const { typtraffar } = await import(new URL("../../../lib/polish/typregler.ts", import.meta.url));
const { varor } = JSON.parse(readFileSync(process.argv[2], "utf8"));
console.log(JSON.stringify(Object.fromEntries(varor.map((v) => [v.slug, typtraffar(v.namn).map((t) => t.regel.kategori)]).filter(([, t]) => t.length))));
