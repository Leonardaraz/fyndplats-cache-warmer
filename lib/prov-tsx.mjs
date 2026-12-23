// lib/prov-tsx.mjs
//
// BARA FÖR PROVEN. Låter `node --test` ladda butikens .tsx-filer och routes på
// riktigt.
//
// Node kan ta bort typer men läser varken .tsx, importer utan filändelse,
// CSS-moduler eller all TypeScript (`constructor(private x)`), så proven har fått
// läsa sidorna som text. Här översätts filen med projektets egen TypeScript innan
// den körs. Importera modulen först i provet och hämta sedan filen med
// `await import(...)`.
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import ts from "typescript";

const ROT = join(import.meta.dirname, "..");

// after(), revalidatePath() och unstable_cache() kastar utanför en begäran i Next.
// I proven körs jobbet direkt, cachen släpps förbi och ingen sida töms.
const NEXT = {
  "next/server": `import n from "next/server.js";
    export const { NextResponse, NextRequest } = n;
    export const after = (jobb) => { Promise.resolve(typeof jobb === "function" ? jobb() : jobb).catch(() => {}); };`,
  "next/cache": `export const unstable_cache = (f) => f; export const revalidatePath = () => {}; export const revalidateTag = () => {};`,
};

registerHooks({
  resolve(namn, sammanhang, nasta) {
    const alias = namn.startsWith("@/");
    if (alias || namn.startsWith(".")) {
      const fran = sammanhang.parentURL ? dirname(fileURLToPath(sammanhang.parentURL)) : ROT;
      const vag = alias ? join(ROT, namn.slice(2)) : join(fran, namn);
      for (const andelse of ["", ".ts", ".tsx"]) {
        if (/\.\w+$/.test(vag + andelse) && existsSync(vag + andelse)) {
          return { url: pathToFileURL(vag + andelse).href, shortCircuit: true };
        }
      }
    }
    if (namn in NEXT) return { url: pathToFileURL(join(ROT, `prov:${namn}`)).href, shortCircuit: true };
    // Bundlaren hittar next/headers utan .js, node gör det inte.
    return nasta(/^next\/\w+$/.test(namn) ? `${namn}.js` : namn, sammanhang);
  },
  load(url, sammanhang, nasta) {
    const stubbe = Object.keys(NEXT).find((namn) => url.endsWith(`/prov:${namn}`));
    if (stubbe) return { format: "module", shortCircuit: true, source: NEXT[stubbe] };
    if (url.endsWith(".module.css")) {
      // Klassnamnet blir sitt eget namn: s.anker → "anker".
      return { format: "module", shortCircuit: true, source: "export default new Proxy({}, { get: (_, k) => String(k) });" };
    }
    if (url.endsWith(".json") && !url.includes("/node_modules/")) {
      // Bundlaren läser json utan `with { type: "json" }`.
      return { format: "module", shortCircuit: true, source: `export default ${readFileSync(fileURLToPath(url), "utf8")};` };
    }
    if (/\.tsx?$/.test(url) && !url.includes("/node_modules/")) {
      const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), {
        compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
      });
      return { format: "module", shortCircuit: true, source: outputText };
    }
    return nasta(url, sammanhang);
  },
});
