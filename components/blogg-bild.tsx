// Bloggens omslag, i kortens och inläggens form 40:21.
//
// En bild hos Wix skalas av bildladdaren (lib/image-loader.ts) till rutans
// bredd och hämtas som WebP (wixOmslag). En bild i /public går ut orörd, så den
// har två mindre versioner bredvid sig (tools/bloggbild/sma.py), och webbläsaren
// väljer ur srcset.
import Image from "next/image";
import { lokalaBredder, wixOmslag } from "../lib/blogg-amnen";

export function BloggBild({ cover, alt, sizes, prio = false }: { cover: string; alt: string; sizes: string; prio?: boolean }) {
  if (cover.startsWith("/")) {
    const b = lokalaBredder(cover);
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={b.src} srcSet={b.srcSet} sizes={sizes} alt={alt} width={1200} height={630} decoding="async"
        loading={prio ? "eager" : "lazy"} fetchPriority={prio ? "high" : undefined} />
    );
  }
  // Inläggets omslag är det största på sidan. `preload` ensamt höjer inte
  // prioriteten, så utan fetchPriority hämtades det efter skripten.
  return (
    <Image src={wixOmslag(cover)} alt={alt} width={1200} height={630} sizes={sizes}
      preload={prio} fetchPriority={prio ? "high" : undefined} />
  );
}
