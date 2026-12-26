// Linket i påmindelsen: varerne står i selve linket, så kurven kan lægges tilbage på en
// anden telefon, uden at vi gemmer noget. De står efter #, som aldrig når serveren. Ren
// modul, også i browseren.

import { HOGST_PER_RAD, HOGST_RADER, type Korgrad } from "./katalog.ts";

const ID = /^[A-Za-z0-9_-]{4,60}$/;

export const kurvlink = (linjer: Korgrad[]): string => `/kurv#laeg=${linjer.map((l) => [l.v, l.t ?? "", l.n].join("~")).join("!")}`;

export function laesKurvlink(hash: string): Korgrad[] {
  // Nogle mailprogrammer skriver ~ og ! om til %7E og %21.
  const x = hash.replace(/%7e/gi, "~").replace(/%21/g, "!").match(/^#laeg=([\w~!-]+)$/)?.[1] ?? "";
  return x
    .split("!")
    .slice(0, HOGST_RADER)
    .flatMap((r) => {
      const [v = "", t = "", n = ""] = r.split("~");
      return ID.test(v) && (t === "" || ID.test(t)) && /^[1-9]\d{0,3}$/.test(n) ? [{ v, t: t || null, n: Math.min(Number(n), HOGST_PER_RAD) }] : [];
    });
}
