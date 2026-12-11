// Valnamn efter vad valet är (förslag B, docs/claude/49-valtaket.md, 2026-12-11).
//
// Wix lägger varje option i en delad lista per namn och render-typ, och en lista
// rymmer 1 000 val. "Storlek" blev full 2026-12-11 eftersom den bar varje
// produkts egna mått: 568 av 913 använda val var mått med flera led
// ("120 × 60 cm"). Två listor kan inte heta likadant (Wix svarar 409), så en ny
// produkt får ett namn som säger vad valet är när varje värde är samma sort:
//
//   Mått      ett mått med två eller fler led ("120 × 60 cm", "Ø38 × 90 cm")
//   Volym     en volym ("500 ml", "1,5 l")
//   Vikt      en vikt ("5 kg", "500 g")
//   Diameter  en diameter ("Ø 60 cm")
//
// Fem egenskaper som inte ska tas bort:
//
// 1. ☠️ Bara axeln "Storlek" byter namn, och bara när VARJE värde är samma sort.
//    Ett ensamt mått ("75 mm") kan vara en längd, en bredd eller en diameter och
//    heter Storlek som förut. Hellre kvar än fel.
// 2. ☠️ Namnet sätts bara när en ny produkt skapas. Befintliga sidor rörs inte,
//    och synken matchar varianter på sparade kopplingar, inte på namn.
// 3. Ett namn som en annan axel på produkten redan har tas inte.
// 4. En klädstorlek med mått inom parentes ("S (120 × 60 cm)") är en storlek.
// 5. Ett mått med flera led måste ha en längdenhet ("120 × 60" utan enhet kan
//    vara en modellbeteckning).
//
// Ren modul.

/** Axeln som byter namn. */
export const STORLEK = "Storlek";

const TAL = String.raw`\d+(?:[.,]\d+)?`;
const LANGDENHET = String.raw`(?:mm|cm|dm|m|meter|metre|meters|tum|inches|inch|in|ft|fot|feet|["”″])`;

/** Två tal med ×, x eller * emellan, med eller utan enhet efter det första. */
const KEDJA = new RegExp(String.raw`${TAL}\s*(?:${LANGDENHET}\s*)?[x×*]\s*${TAL}`, "i");
/** Ett tal följt av en längdenhet som inte fortsätter i ett ord ("5 in 1" räknas inte: 1 är ingen enhet). */
const HAR_LANGDENHET = new RegExp(String.raw`\d\s*${LANGDENHET}(?![a-zåäö])`, "i");
/** En klädstorlek först i värdet, ensam eller före en parentes eller ett snedstreck. */
const KLADSTORLEK_FORST = /^(?:xxs|xs|s|m|l|xl|xxl|xxxl|[2-9]xl)(?:\s*$|\s*[(/])/i;

const VOLYM = new RegExp(String.raw`^${TAL}\s*(?:ml|cl|dl|l|liter|litre|liters|litres)$`, "i");
const VIKT = new RegExp(String.raw`^${TAL}\s*(?:g|kg|gram|kilo)$`, "i");
const DIAMETER = new RegExp(String.raw`^(?:Ø|⌀|diameter|dia\.?)\s*${TAL}\s*(?:mm|cm|m|tum|["”″])$`, "i");

const ren = (v: string) => v.replace(/\s+/g, " ").trim();

/** "120 × 60 cm", "80 x 30 x 1,38 tum / 2035 x 765 x 35 mm", "Ø38 × 90 cm". */
export function arMattMedFleraLed(v: string): boolean {
  const s = ren(v);
  return KEDJA.test(s) && HAR_LANGDENHET.test(s) && !KLADSTORLEK_FORST.test(s);
}

export function arVolym(v: string): boolean {
  return VOLYM.test(ren(v));
}

export function arVikt(v: string): boolean {
  return VIKT.test(ren(v));
}

export function arDiameter(v: string): boolean {
  return DIAMETER.test(ren(v));
}

/** Namnet för axeln `namn` med värdena `varden`: ett av sortnamnen, eller `namn` som förut. */
export function valnamnEfterSort(namn: string, varden: readonly string[]): string {
  if (namn !== STORLEK) return namn;
  const vs = [...new Set(varden.map(ren).filter(Boolean))];
  if (vs.length === 0) return namn;
  if (vs.every(arMattMedFleraLed)) return "Mått";
  if (vs.every(arVolym)) return "Volym";
  if (vs.every(arVikt)) return "Vikt";
  if (vs.every(arDiameter)) return "Diameter";
  return namn;
}

/**
 * Namnet per axel på en produkt. Ett sortnamn som en annan axel redan bär, eller
 * som en tidigare axel fick, tas inte (egenskap 3): axeln heter då som förut.
 * `far` svarar på om axeln får heta det nya namnet med sina värden. Svarar den
 * nej heter axeln som förut (VEVOR: familjeregeln, lib/vevor/familj.ts).
 */
export function valnamnFor(
  axlar: readonly string[],
  vardenFor: (axel: string) => readonly string[],
  far: (namn: string, varden: readonly string[]) => boolean = () => true,
): Map<string, string> {
  const ut = new Map<string, string>();
  const tagna = new Set(axlar);
  for (const axel of axlar) {
    const varden = vardenFor(axel);
    const nytt = valnamnEfterSort(axel, varden);
    if (nytt !== axel && !tagna.has(nytt) && far(nytt, varden)) {
      ut.set(axel, nytt);
      tagna.add(nytt);
    } else {
      ut.set(axel, axel);
    }
  }
  return ut;
}
