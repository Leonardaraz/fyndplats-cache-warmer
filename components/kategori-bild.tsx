"use client";

// Kategorins bild framför dess namn, överallt där kategorier räknas upp utanför
// menyn: raden "Utforska fler avdelningar", sökfältet, söksidan, felsidan och
// listan på /butik (Leonard 2026-12-31: "Vrf har du inte gett bilder på kategori
// överallt"). lib/kategori-bild.test.ts fäller en ny lista utan bild.
//
// Samma bild som i menyn. Hämtningen är menyns: sidhuvudet startar den när sidan
// har laddat klart (forvarmMenyBilder), så raden kostar varken en egen hämtning
// eller plats i sidans HTML. Rutan har fast storlek och tar sin plats direkt.
//
// Finns ingen bild för kategorin visas `reserv`, eller ingen ruta alls: hellre
// ett namn utan bild än en tom ram.

import type { ReactNode } from "react";
import { MenyBild, useMenyBilder } from "./use-meny-bilder";

export function KategoriBild({ slug, klass = "chip-bild", reserv }: { slug: string; klass?: string; reserv?: ReactNode }) {
  const svar = useMenyBilder();
  const src = svar?.bilder[slug];
  if (!src && (svar || reserv)) return <>{reserv}</>;
  return <MenyBild src={src} klass={klass} />;
}
