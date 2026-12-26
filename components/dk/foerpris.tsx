// Den eneste plads i den danske butik, hvor en overstreget pris bliver vist.
// Hvornår den må vises, og hvilken pris det er, står i lib/dk/tilbud.ts.
import { kr } from "../../lib/dk/pris";

/** `kort`: ved siden af prisen på et varekort. Ellers hele sætningen på varens side. */
export function Foerpris({ foer, kort = false }: { foer: number; kort?: boolean }) {
  if (kort)
    return (
      <s className="dk-foer">
        <span className="sr-only">Før </span>
        {kr(foer)}
      </s>
    );
  return (
    <p className="dk-foerlinje">
      Før <s>{kr(foer)}</s>. Det er vores laveste pris i de 30 dage før nedsættelsen.
    </p>
  );
}
