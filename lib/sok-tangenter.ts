// PILTANGENTERNA I DATORNS RUTNÄT (Leonard 2026-12-01: "kan du göra sökfältet
// för dator i samma nivå och funktionell som på telefonen för just nu är den
// skit"). Datorns förslag står sedan dess i ett rutnät med fyra kort i bredd
// (components/searchbox.tsx, DATOR_VAROR), och pilarna går dit de pekar: upp
// och ner byter rad, vänster och höger byter kort.
//
// -1 är fältet. Pil upp från översta raden går tillbaka dit. Vänster och höger
// flyttar bara när ett kort är valt: står markören i fältet flyttar de markören
// i texten, som i vilken textruta som helst. Svaret är då null, och tangenten
// får göra det den brukar.

export type Pil = "ArrowDown" | "ArrowUp" | "ArrowLeft" | "ArrowRight";

export const arPil = (tangent: string): tangent is Pil =>
  tangent === "ArrowDown" || tangent === "ArrowUp" || tangent === "ArrowLeft" || tangent === "ArrowRight";

/** Kortet som pilen leder till, -1 för fältet, eller null om pilen inte ska
 *  flytta valet (vänster och höger med markören i fältet, eller inga kort). */
export function nastaIRutnat(aktiv: number, pil: Pil, antal: number, kolumner: number): number | null {
  if (antal <= 0 || kolumner <= 0) return null;
  if (aktiv < 0) {
    if (pil === "ArrowDown") return 0;
    // Pil upp i fältet: valet står kvar där, och markören hoppar inte till början.
    if (pil === "ArrowUp") return -1;
    return null;
  }
  // Listan kan ha blivit kortare sedan kortet valdes.
  const a = Math.min(aktiv, antal - 1);
  const rad = (i: number) => Math.floor(i / kolumner);
  switch (pil) {
    case "ArrowDown": {
      const ner = a + kolumner;
      if (ner < antal) return ner;
      // Sista raden är inte full: kortet längst till höger i den.
      return rad(a) < rad(antal - 1) ? antal - 1 : a;
    }
    case "ArrowUp":
      return a - kolumner >= 0 ? a - kolumner : -1;
    case "ArrowRight":
      return a + 1 < antal ? a + 1 : a;
    case "ArrowLeft":
      return a > 0 ? a - 1 : a;
  }
}
