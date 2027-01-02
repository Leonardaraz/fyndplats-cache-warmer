// lib/prov-sida.mjs
//
// BARA FÖR PROVEN. En sida kan ligga i två filer: app/kopvillkor/page.tsx ritar
// <Villkorstext> ur ./villkorstext.tsx. Kunden läser dem som en sida, så ett
// prov som frågar "står det här på sidan?" måste göra det också.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * Filens källa ihop med komponenterna bredvid som den ritar.
 * En import räcker inte: komponenten måste ritas (`<Namn`) eller anropas där sidan ritas
 * (`{Namn(`, så att lib/hart-nod.ts når texten), annars ser kunden den inte.
 * @param {string} fil
 */
export function sidansKalla(fil) {
  const kalla = readFileSync(fil, "utf8");
  const delar = [kalla];
  for (const [, namn, granne] of kalla.matchAll(/^import \{([^}]*)\} from "\.\/([\w-]+)";$/gm)) {
    const grannfil = join(dirname(fil), `${granne}.tsx`);
    if (existsSync(grannfil) && namn.split(",").some((n) => kalla.includes(`<${n.trim()}`) || kalla.includes(`{${n.trim()}(`))) {
      delar.push(readFileSync(grannfil, "utf8"));
    }
  }
  return delar.join("\n");
}
