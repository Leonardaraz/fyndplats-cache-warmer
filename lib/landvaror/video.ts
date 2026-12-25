// Produktvideon ur den svenska varan: samma film visas i landets butik.
//
// Bara Wix egna adresser och bara mp4, som i den svenska butikens spelare. En film som inte
// går att spela utelämnas, och sidan visar bara bilderna.

export interface Video {
  id: string;
  b: number;
  h: number;
  /** Hela sekunder, 0 när längden är okänd. */
  sek: number;
  /** Stillbildens fil-id i Wix. */
  bild?: string;
  /** Stigande bredd, en per storlek. */
  filer: { url: string; b: number; h: number }[];
}

const FILM = /^https:\/\/video\.wixstatic\.com\/video\//;
const STILLBILD = /^https:\/\/static\.wixstatic\.com\/media\/([\w.~-]+)$/;

interface Fil {
  url?: string;
  format?: string;
  width?: number;
  height?: number;
  private?: boolean;
  durationInMilliseconds?: number;
}

/** En mediapost i Wix, så mycket som behövs här. */
export interface Filmpost {
  id?: string;
  video?: { id?: string; resolutions?: Fil[]; posters?: { url?: string }[]; durationInMilliseconds?: number };
}

function videoAv(post: Filmpost): Video | undefined {
  const v = post.video;
  const spelbara = (v?.resolutions ?? []).filter((f) => f.format === "mp4" && !f.private && f.width && f.height && FILM.test(f.url ?? ""));
  if (!v || !spelbara.length) return undefined;
  const filer = [...new Map(spelbara.map((f) => [f.width!, { url: f.url!, b: f.width!, h: f.height! }])).values()].sort((a, b) => a.b - b.b);
  const storst = filer[filer.length - 1];
  // Filmens allra första bild är ofta svart eller en titelruta.
  const stillbilder = (v.posters ?? []).flatMap((p) => STILLBILD.exec(p.url ?? "")?.[1] ?? []);
  const bild = stillbilder[1] ?? stillbilder[0];
  const ms = v.durationInMilliseconds ?? spelbara.find((f) => f.durationInMilliseconds)?.durationInMilliseconds ?? 0;
  return { id: v.id || post.id || storst.url, b: storst.b, h: storst.h, sek: Math.round(ms / 1000), ...(bild ? { bild } : {}), filer };
}

export function forstaVideo(poster: readonly Filmpost[] | undefined): Video | undefined {
  for (const p of poster ?? []) {
    const v = videoAv(p);
    if (v) return v;
  }
  return undefined;
}
