// Hårde mellemrum i en hel side (lib/dk/tekst.ts), som hartNod i den svenske butik.
import type { ReactNode } from "react";
import { hartNod } from "../hart-nod";
import { daTekst } from "./tekst";

export const daNod = (nod: ReactNode): ReactNode => hartNod(nod, daTekst);
