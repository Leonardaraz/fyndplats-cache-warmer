// Hårda mellanslag i en hel sida (lib/hart-mellanslag.ts). En infosida har hundratals meningar
// i JSX, och ett tal kan hamna sist på raden i vilken som helst av dem. Sidan skickar därför
// det den ritar genom hartNod i stället för att varje mening sköts för hand.
//
// Bara text i sidans egna element ändras: attribut, JSON-LD och det en komponent ritar själv
// är orört.
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { hartMellanslag } from "./hart-mellanslag";

const ORORDA = new Set(["script", "style", "title", "textarea", "option"]);

export function hartNod(nod: ReactNode): ReactNode {
  if (typeof nod === "string") return hartMellanslag(nod);
  if (Array.isArray(nod)) return nod.map(hartNod);
  if (!isValidElement(nod)) return nod;
  const el = nod as ReactElement<{ children?: ReactNode }>;
  if (typeof el.type === "string" && ORORDA.has(el.type)) return el;
  const barn = el.props.children;
  if (barn === undefined || barn === null || typeof barn === "function") return el;
  // Fasta barn skickas vart och ett, så att React inte tror att de är en lista utan nycklar.
  return Array.isArray(barn) ? cloneElement(el, undefined, ...barn.map(hartNod)) : cloneElement(el, undefined, hartNod(barn));
}
