// Danska adresser och sökord. Ren modul.
//
// ☠️ æ, ø och å faller inte bort. Den svenska butikens `asciiSlug` gör Højbede till
// "h-jbede". Här blir æ "ae", ø "oe" och å "aa", som i de flesta danska adresser.

const BOKSTAV: Record<string, string> = { æ: "ae", ø: "oe", å: "aa", ä: "ae", ö: "oe", ß: "ss", "×": " x ", "&": " og " };

/** Texten i gemener med danska bokstäver utskrivna och accenter borttagna. */
export function sokform(text: string): string {
  return text
    .toLowerCase()
    .replace(/[æøåäöß×&]/g, (c) => BOKSTAV[c])
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function danskAdress(namn: string, max = 90): string {
  const hel = sokform(namn).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (hel.length <= max) return hel;
  const kapad = hel.slice(0, max + 1);
  return kapad.slice(0, kapad.lastIndexOf("-"));
}
