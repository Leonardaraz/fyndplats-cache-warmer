// Hårda mellanslag i en hel sida (lib/hart-mellanslag.ts). En infosida har hundratals meningar
// i JSX, och ett tal kan hamna sist på raden i vilken som helst av dem. Sidan skickar därför
// det den ritar genom hartNod i stället för att varje mening sköts för hand.
//
// Bara text i sidans egna element ändras: attribut, JSON-LD och det en komponent ritar själv
// är orört.
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { hartMellanslag } from "./hart-mellanslag";

const ORORDA = new Set(["script", "style", "title", "textarea", "option"]);

/** "Om {namn} under {pris} kr" är fyra barn i koden och en mening för den som läser. */
function slaIhop(barn: ReactNode[]): ReactNode[] {
  const ut: ReactNode[] = [];
  for (const b of barn) {
    const text = typeof b === "string" || typeof b === "number";
    if (text && typeof ut.at(-1) === "string") ut[ut.length - 1] = `${ut.at(-1)}${b}`;
    else ut.push(text ? String(b) : b);
  }
  return ut;
}

/** `gor` är ett annat lands regler (lib/dk/tekst.ts). */
export function hartNod(nod: ReactNode, gor: (text: string) => string = hartMellanslag): ReactNode {
  const ner = (n: ReactNode) => hartNod(n, gor);
  if (typeof nod === "string") return gor(nod);
  if (Array.isArray(nod)) return slaIhop(nod).map(ner);
  if (!isValidElement(nod)) return nod;
  const el = nod as ReactElement<{ children?: ReactNode }>;
  if (typeof el.type === "string" && ORORDA.has(el.type)) return el;
  const barn = el.props.children;
  if (barn === undefined || barn === null || typeof barn === "function") return el;
  // Fasta barn skickas vart och ett, så att React inte tror att de är en lista utan nycklar.
  return Array.isArray(barn) ? cloneElement(el, undefined, ...slaIhop(barn).map(ner)) : cloneElement(el, undefined, ner(barn));
}
