// Produktfilmen: den samme som i den svenske butik. Ren modul.
//
// ☠️ Kun Wix' egen adresse afspilles. En række med en fejl giver ingen film, og siden viser
// billederne som før.

export interface Film {
  id: string;
  b: number;
  h: number;
  /** Hele sekunder, 0 når længden er ukendt. */
  sek: number;
  /** Stillbilledets fil i Wix. */
  bild?: string;
  /** Stigende bredde, en per størrelse. */
  filer: { url: string; b: number; h: number }[];
}

const ADRESSE = /^https:\/\/video\.wixstatic\.com\/video\/[\w./~-]+$/;
const FIL = /^[\w.~-]+$/;
const maal = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

export function tilFilm(v: unknown): Film | undefined {
  const x = (v && typeof v === "object" ? v : {}) as Partial<Film>;
  const filer = (Array.isArray(x.filer) ? x.filer : []).filter((f) => f && ADRESSE.test(String(f.url)) && maal(f.b) && maal(f.h)).map(({ url, b, h }) => ({ url, b, h }));
  if (typeof x.id !== "string" || !x.id || !maal(x.b) || !maal(x.h) || !filer.length) return undefined;
  return { id: x.id, b: x.b, h: x.h, sek: maal(x.sek) ? Math.round(x.sek) : 0, ...(typeof x.bild === "string" && FIL.test(x.bild) ? { bild: x.bild } : {}), filer };
}

/** "27 sekunder", "1 minut og 5 sekunder". Tom, når længden er ukendt. */
export function laengdeOrd(sek: number): string {
  const min = Math.floor(sek / 60);
  const rest = sek % 60;
  return [min && `${min} ${min === 1 ? "minut" : "minutter"}`, rest && `${rest} ${rest === 1 ? "sekund" : "sekunder"}`].filter(Boolean).join(" og ");
}
