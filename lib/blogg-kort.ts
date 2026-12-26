// lib/blogg-kort.ts
//
// Inläggen som kort (components/blogg-kort.tsx). Ingressen kortas vid ett
// ordslut: listan klippte den vid 120 tecken, mitt i ord ("välj rätt för gäs").
// Kortet visar två rader och det stora kortet fyra, så resten av texten hade
// bara vägt i sidan.
import { amneFor, bind } from "./blogg-amnen";
import { fmtDate, type Post } from "./blog";
import { kortIngress } from "./guide-kort";
import type { BloggKortData } from "../components/blogg-kort";

export function bloggKort(poster: readonly Post[]): BloggKortData[] {
  return poster.map((p) => {
    const amne = amneFor(p.slug);
    return {
      url: `/blogg/${p.slug}`,
      titel: bind(p.title),
      ingress: bind(kortIngress(p.excerpt, 170)),
      datum: fmtDate(p.date),
      iso: (p.date || "").slice(0, 10),
      amne: amne.id,
      amneNamn: amne.namn,
      cover: p.cover,
    };
  });
}
