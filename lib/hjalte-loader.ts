// Produktsidans bildladdare: kortens och bildrutornas (wixMainLoader), och
// huvudbildens med förstoringen (wixHjalteLoader, zoomAdress).
//
// wixMainLoader: kvadratisk fill (w=h) med q_72, för rutor med
// object-fit:cover. Produktkorten i listorna och bildrutorna under
// huvudbilden har den. q_72 i stället för 82: en PNG-sourcad produktbild
// komprimerade dåligt → 114 KB webp och ~6 s LCP på 4G (mätt på prod).
// tightFillUrl: när crop-data finns i image-crops.json byggs en /v1/crop-URL
// (bbox i original-pixlar); annars samma fill-URL som tidigare. Säker fallback.
//
// wixHjalteLoader (Leonard 2026-12-10): produktsidans huvudbild och
// förstoringens baslager. HELA bilden (fit), aldrig beskuren eller förstorad,
// med q_80 (lib/zoom-bild.ts). Visas med object-fit:contain på vit platta.
// För en kvadratisk bild är filen densamma som fill, bara kvaliteten högre.
//
// ☠️ Laddaren står i en egen fil för att lib/hjaltebild-varm.ts ska bygga
// EXAKT samma adress som galleriets huvudbild. Skiljer de sig åt hämtas bilden
// två gånger, och förhämtningen kostar i stället för att hjälpa.
//
// Ett täckande PNG-original hämtas som JPEG (lib/png-jpeg.ts): Wix gör annars
// en förlustfri WebP av det, i snitt 438 kB i stället för 147 kB i telefonens
// storlek (mätt 2026-12-06). Alla tre vägarna nedan byter för samma lista.
import type { ImageLoaderProps } from "next/image";
import { rutansFil } from "./bild-sizes";
import { arTackandePng, PNG_JPEG_KVALITET, somJpeg } from "./png-jpeg";
import { PNG_TACKANDE } from "./png-tackande";
import { medSkarpning } from "./wix-crop";
import { getCropEntry, tightFillUrl } from "./wix-image";
import { wixMediaKey } from "./wix-media-key";
import { HJALTE_KVALITET, helBildUrl, zoomBildUrl } from "./zoom-bild";

export function wixMainLoader({ src, width, quality }: ImageLoaderProps): string {
  if (!(src || "").includes("static.wixstatic.com")) return src; // icke-Wix (ska inte hända för katalogbilder) → orört
  // Skärpningen (lib/wix-crop.ts) står i laddaren och inte i tightFillUrl:
  // den adressen används också i flöden, mejl och delningsbilder, som inte ska
  // byta adress. Samma sak gäller JPEG-bytet för PNG-originalen.
  if (arTackandePng(wixMediaKey(src), PNG_TACKANDE)) return somJpeg(medSkarpning(tightFillUrl(src, width, width, PNG_JPEG_KVALITET)));
  return medSkarpning(tightFillUrl(src, width, width, quality || 72));
}

/** Bildrutorna under huvudbilden: samma filer som före kortets nya bredd. */
export function wixRutaLoader(p: ImageLoaderProps): string {
  return wixMainLoader({ ...p, width: rutansFil(p.width) });
}

/** Produktsidans huvudbild och förstoringens baslager: hela bilden, q_80. */
export function wixHjalteLoader({ src, width, quality }: ImageLoaderProps): string {
  const nyckel = (src || "").includes("static.wixstatic.com") ? wixMediaKey(src) : null;
  if (!nyckel) return src;
  const crop = getCropEntry(src);
  if (arTackandePng(nyckel, PNG_TACKANDE)) return somJpeg(medSkarpning(helBildUrl(nyckel, width, PNG_JPEG_KVALITET, crop)));
  return medSkarpning(helBildUrl(nyckel, width, quality || HJALTE_KVALITET, crop));
}

/** Förstoringens skarpa bild: originalets egen storlek, hela bilden, q_90. */
export function zoomAdress(src: string): string {
  const nyckel = (src || "").includes("static.wixstatic.com") ? wixMediaKey(src) : null;
  if (!nyckel) return src;
  const url = zoomBildUrl(nyckel, getCropEntry(src));
  return arTackandePng(nyckel, PNG_TACKANDE) ? somJpeg(url) : url;
}
