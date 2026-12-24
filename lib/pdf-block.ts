// lib/pdf-block.ts
//
// Läser en sidas React-element till stycken som går att rita i en pdf.
// Används för köpvillkoren i orderbekräftelsen: sidan och pdf:en har samma text.
import { Fragment, isValidElement, type ReactNode } from "react";

export interface Del { text: string; fet: boolean }
export interface Block { typ: "rubrik" | "stycke" | "ruta"; delar: Del[] }

const SAJT = "www.fyndplats.se";

type Egenskaper = { children?: ReactNode; className?: string; href?: string };

/**
 * ☠️ Ett element som inte är känt KASTAR. Tyst bortfall hade gett en pdf som
 * ser hel ut men saknar ett villkor. Provet kör den riktiga villkorstexten.
 */
export function pdfBlock(nod: ReactNode, sajt = SAJT): Block[] {
  const ut: Block[] = [];

  const las = (n: ReactNode, block: Block | null, fet: boolean, iRuta: boolean): void => {
    if (n === null || n === undefined || typeof n === "boolean") return;
    if (Array.isArray(n)) return n.forEach((barn) => las(barn, block, fet, iRuta));
    if (typeof n === "string" || typeof n === "number") {
      if (!block) throw new Error(`pdf: text utanför ett stycke: ${String(n).slice(0, 40)}`);
      block.delar.push({ text: String(n), fet });
      return;
    }
    if (!isValidElement<Egenskaper>(n)) throw new Error("pdf: okänd nod");

    const { type, props } = n;
    const nytt = (typ: Block["typ"], helFet = false) => {
      const b: Block = { typ, delar: [] };
      ut.push(b);
      las(props.children, b, helFet, iRuta);
    };
    if ((type as unknown) === Fragment) return las(props.children, block, fet, iRuta);
    if (typeof type === "function") return las((type as (p: Egenskaper) => ReactNode)(props), block, fet, iRuta);
    switch (type) {
      case "h2": return nytt("rubrik");
      case "h3": return nytt("stycke", true);
      case "p": return nytt(iRuta ? "ruta" : "stycke");
      case "div": return las(props.children, null, fet, iRuta || props.className === "callout");
      case "strong": return las(props.children, block, true, iRuta);
      case "br": return las("\n", block, fet, iRuta);
      case "a":
        las(props.children, block, fet, iRuta);
        // På papper går en länk inte att klicka på, så en intern adress skrivs ut.
        if (props.href?.startsWith("/")) las(` (${sajt}${props.href})`, block, fet, iRuta);
        return;
      default: throw new Error(`pdf: elementet <${String(type)}> stöds inte`);
    }
  };

  las(nod, null, false, false);
  return ut;
}
