// Varans film till Google Shopping (g:video_link, Leonard 2026-12-27).
//
// Google visar produktfilmer i Shopping, de fria listorna och AI-svaren sedan
// 2026-06-30. Det är gratis och påverkar inte om varan godkänns
// (support.google.com/merchants/answer/18545837). Kraven
// (support.google.com/merchants/answer/15216925): en öppen adress direkt till
// filen, 6–240 sekunder, minst 720p och 16:9, 9:16 eller 1:1. En film utanför
// kraven visas inte, så den skickas inte. Längden står inte i butikens lista;
// alla 3 071 filmer var 8–101 sekunder 2026-12-27.
//
// ☠️ FILMEN VISAR EN FÄRG, och inte alltid huvudbildens: hörnbäddsoffan i mörkgrått
// har en film på den beiga. Varor i flera färger skickas därför utan film (534 av
// 3 071). Produktsidan visar den ändå, men där har kunden redan valt färg.
//
// LÖVMODUL utan importer, så att node --test laddar den direkt.

const FIL_RE = /^https:\/\/video\.wixstatic\.com\/video\/([A-Za-z0-9_]+)\/(\d+p)\/mp4\/file\.mp4$/;
const NYCKEL_RE = /^[A-Za-z0-9_]+\/\d+p$/;
/** Googles minsta upplösning, räknat på kortsidan. */
const MIN_KORTSIDA = 720;
const FORMAT = [16 / 9, 9 / 16, 1];
/** 1904×1080 och 1920×1068 är 16:9 med några beskurna bildpunkter. */
const MARGINAL = 0.02;

const duger = (bredd: number, hojd: number): boolean =>
  Math.min(bredd, hojd) >= MIN_KORTSIDA && FORMAT.some((f) => Math.abs(bredd / hojd / f - 1) <= MARGINAL);

/**
 * Den största filen Google tar emot, ur varans mediaposter i listan (Stores V1,
 * `media.items`), som "<fil-id>/<storlek>". Hela adressen byggs i `filmrad`:
 * nyckeln är en tredjedel så lång, och varan sparas i katalogens kopia.
 */
export function filmForGoogle(poster: readonly unknown[] | null | undefined): string | undefined {
  for (const post of poster ?? []) {
    const filer = (post as { video?: { files?: unknown } | null } | null)?.video?.files;
    if (!Array.isArray(filer)) continue;
    let bast: string | undefined;
    let yta = 0;
    for (const f of filer as ({ url?: unknown; width?: unknown; height?: unknown } | null)[]) {
      const traff = typeof f?.url === "string" ? FIL_RE.exec(f.url) : null;
      const bredd = Number(f?.width);
      const hojd = Number(f?.height);
      if (!traff || !duger(bredd, hojd) || bredd * hojd <= yta) continue;
      bast = `${traff[1]}/${traff[2]}`;
      yta = bredd * hojd;
    }
    if (bast) return bast;
  }
  return undefined;
}

/** Filmens rad i flödet, eller tom sträng. */
export function filmrad(film: string | undefined): string {
  return film && NYCKEL_RE.test(film)
    ? `\n      <g:video_link>https://video.wixstatic.com/video/${film}/mp4/file.mp4</g:video_link>`
    : "";
}

/** Varorna som finns i mer än en färg. En rad utan färg räknas inte. */
export function varorIFleraFarger(rader: Iterable<{ produkt: string; farg: string }>): Set<string> {
  const forsta = new Map<string, string>();
  const flera = new Set<string>();
  for (const rad of rader) {
    const farg = rad.farg.trim().toLowerCase();
    if (!rad.produkt || !farg) continue;
    const sedd = forsta.get(rad.produkt);
    if (sedd === undefined) forsta.set(rad.produkt, farg);
    else if (sedd !== farg) flera.add(rad.produkt);
  }
  return flera;
}
