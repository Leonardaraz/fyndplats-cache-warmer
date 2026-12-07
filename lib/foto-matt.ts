// Måttlinjer på produktens huvudbild: hämtar en liten kopia (120 px) från
// Wix-CDN:n och läser varans ram ur den med sharp. Bara på servern; spärrarna
// och ritningen står i den rena modulen lib/foto-matt-analys.ts.
//
// Kopian är en PNG ur samma fil som galleriet visar, `fit` så att hela bilden
// kommer med i sin egen form. Figuren visar sedan samma fil `fit` (components/
// matt-sektion.tsx), så ramen i andelar gäller också den stora bilden.
//
// Defensiv som getBlurDataURL (lib/lqip.ts): kort timeout, och ett fel ger
// null, vilket betyder tabellen utan bild. Svaret sparas per bildnyckel i en
// begränsad karta mellan anropen; ett misslyckat svar sparas inte.

import { analysera, dugerForLinjer, FLERA_I_NAMNET, type Analys, type Ram } from "./foto-matt-analys";
import type { MattUppgifter } from "./spec-facets";
import { wixMediaKey } from "./wix-media-key";

export type MattFoto = {
  /** Bilden som figuren visar: hela filen, `fit`. */
  src: string;
  /** Bildens bredd delat med höjd. */
  format: number;
  /** Varans ram i andelar (0–1) av bildens bredd och höjd. */
  ram: Ram;
};

const KOPIA = 120;
const TIMEOUT_MS = 2000;
const MAX_SPARADE = 5000;
const sparade = new Map<string, { analys: Analys; w: number; h: number }>();

/**
 * Kopian från Wix, eller null. ☠️ Wix svarar ibland 400 första gången en
 * storlek av en bild begärs, och sekunden efter 200 (mätt 2026-12-06), så ett
 * snabbt nej prövas en gång till efter 300 ms. En timeout eller ett nätfel
 * prövas inte igen: sidan ska inte vänta dubbelt.
 */
async function hamta(nyckel: string): Promise<Buffer | null> {
  const url = `https://static.wixstatic.com/media/${nyckel}/v1/fit/w_${KOPIA},h_${KOPIA}/file.png`;
  for (let forsok = 1; forsok <= 2; forsok++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (res.ok) return Buffer.from(await res.arrayBuffer());
    } catch {
      return null;
    } finally {
      clearTimeout(t);
    }
    if (forsok === 1) await new Promise((klar) => setTimeout(klar, 300));
  }
  return null;
}

async function lasBild(nyckel: string): Promise<{ analys: Analys; w: number; h: number } | null> {
  const sparad = sparade.get(nyckel);
  if (sparad) return sparad;
  try {
    const buf = await hamta(nyckel);
    if (!buf) return null;
    const { default: sharp } = await import("sharp");
    const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
    const ut = { analys: analysera(data, info.width, info.height, info.channels), w: info.width, h: info.height };
    if (sparade.size >= MAX_SPARADE) sparade.clear();
    sparade.set(nyckel, ut);
    return ut;
  } catch {
    return null;
  }
}

/**
 * Huvudbilden med varans ram, eller null när linjerna inte ska ritas: inga
 * mått att rita, ett namn som säger att bilden visar flera saker, en bild som
 * inte är en Wix-bild, eller en bild som inte klarar spärrarna.
 */
export async function mattFoto(namn: string, bild: string | undefined, skiss: MattUppgifter["skiss"]): Promise<MattFoto | null> {
  if (!bild || !skiss || FLERA_I_NAMNET.test(namn)) return null;
  const nyckel = wixMediaKey(bild);
  if (!nyckel) return null;
  const last = await lasBild(nyckel);
  const ram = last?.analys.ram;
  if (!last || !ram || !dugerForLinjer(last.analys, last.w, last.h, skiss.forsta.cm, skiss.hojd.cm)) return null;
  const { w, h } = last;
  return {
    src: `https://static.wixstatic.com/media/${nyckel}/v1/fit/w_640,h_640,q_80/file.webp`,
    format: w / h,
    ram: { l: ram.l / w, r: (ram.r + 1) / w, t: ram.t / h, b: (ram.b + 1) / h },
  };
}
