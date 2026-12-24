// lib/feed/nya-varor.ts
//
// Varorna som publicerats efter att katalogen lästes. Flödets varianter läses
// färska ur Wix, men katalogen kan vara upp till en timme gammal
// (lib/katalog-alder.ts). En ny vara gick därför till Google utan beskrivning
// och kategori: 56 av 12 795 varor den 2026-12-23. Nu hämtas just de varorna på
// sina id, så att raden är hel från början.
//
// LÖVMODUL med flit, så att `node --test` kan ladda den.

/** Wix tar högst hundra id per fråga. */
const PER_FRAGA = 100;

/**
 * Saknas fler än så är det katalogen som är trasig, inte varorna som är nya.
 * Då skickas raderna som förut i stället för att fråga Wix om tusentals varor.
 */
export const MAX_NYA_VAROR = 500;

/**
 * Katalogen plus de varor den saknar. Ändrar aldrig listan som skickas in, och
 * ett fel hos Wix lämnar varan utanför: raden går då som förut.
 */
export async function medNyaVaror<T extends { id: string }>(
  katalog: ReadonlyMap<string, T>,
  idn: Iterable<string>,
  hamta: (idn: string[]) => Promise<T[]>,
): Promise<Map<string, T>> {
  const alla = new Map(katalog);
  const saknas = [...new Set(idn)].filter((id) => id && !alla.has(id));
  if (saknas.length === 0) return alla;
  if (saknas.length > MAX_NYA_VAROR) {
    console.warn(`[flode] katalogen saknar ${saknas.length} av flödets varor; de skickas utan beskrivning och kategori`);
    return alla;
  }
  for (let i = 0; i < saknas.length; i += PER_FRAGA) {
    try {
      for (const p of await hamta(saknas.slice(i, i + PER_FRAGA))) alla.set(p.id, p);
    } catch (e) {
      console.warn(`[flode] nya varor kunde inte hämtas: ${(e as Error).message}`);
    }
  }
  return alla;
}
