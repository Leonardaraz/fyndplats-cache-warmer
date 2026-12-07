// Produktsidans huvudbild: laddaren som galleriet och förhämtningen delar.
//
// Galleriets huvudbild visas i aspect-ratio:1 med object-fit:cover, så en
// kvadratisk fill (w=h) matchar exakt utan dubbelbeskärning.
//
// q_72 i stället för 82: hjältebilden var en PNG-sourcad produktbild som
// komprimerade dåligt → 114 KB webp och ~6 s LCP på 4G (mätt på prod). Vid 72
// sparas ~25–30 % utan synlig kvalitetsförlust i webp → snabbare första paint.
// tightFillUrl: när crop-data finns i image-crops.json byggs en /v1/crop-URL
// (bbox i original-pixlar); annars samma fill-URL som tidigare. Säker fallback.
//
// ☠️ Laddaren står i en egen fil för att lib/hjaltebild-varm.ts ska bygga
// EXAKT samma adress som galleriet. Skiljer de sig åt hämtas bilden två
// gånger, och förhämtningen kostar i stället för att hjälpa.
//
// Ett täckande PNG-original hämtas som JPEG q85 (lib/png-jpeg.ts): Wix gör
// annars en förlustfri WebP av det, i snitt 438 kB i stället för 147 kB i
// telefonens storlek (mätt 2026-12-06). Galleriet, korten, förhämtningen och
// sidans tidiga skript (lib/pdp-val-bild.ts) går alla genom den här laddaren
// och begär därför samma fil.
import type { ImageLoaderProps } from "next/image";
import { arTackandePng, PNG_JPEG_KVALITET, somJpeg } from "./png-jpeg";
import { PNG_TACKANDE } from "./png-tackande";
import { medSkarpning } from "./wix-crop";
import { tightFillUrl } from "./wix-image";
import { wixMediaKey } from "./wix-media-key";

export function wixMainLoader({ src, width, quality }: ImageLoaderProps): string {
  if (!(src || "").includes("static.wixstatic.com")) return src; // icke-Wix (ska inte hända för katalogbilder) → orört
  // Skärpningen (lib/wix-crop.ts) står i laddaren och inte i tightFillUrl:
  // den adressen används också i flöden, mejl och delningsbilder, som inte ska
  // byta adress. Samma sak gäller JPEG-bytet för PNG-originalen.
  if (arTackandePng(wixMediaKey(src), PNG_TACKANDE)) return somJpeg(medSkarpning(tightFillUrl(src, width, width, PNG_JPEG_KVALITET)));
  return medSkarpning(tightFillUrl(src, width, width, quality || 72));
}
