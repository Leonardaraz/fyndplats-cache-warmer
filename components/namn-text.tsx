// En varas namn som text. "212 cm" och "2-i-1" står på en rad, och ett riktigt långt ord får
// avstavas (lib/kort-namn.ts). Texten är namnet, tecken för tecken, med "×" i måtten.
import { gangertecken } from "../lib/hart-mellanslag";
import { radDelar } from "../lib/kort-namn";

export const NamnText = ({ text }: { text: string }) =>
  radDelar(gangertecken(text)).map((del, i) => (del.sort ? <span className={del.sort} key={i}>{del.text}</span> : del.text));
