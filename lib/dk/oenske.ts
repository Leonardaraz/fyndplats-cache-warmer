// GoWish (før Ønskeskyen): et almindeligt link til deres egen side med varen. Butikken
// henter intet fra dem, så der skal ikke spørges om cookies.
import { absolut } from "./butik.ts";

export const oenskelink = (adresse: string): string => `https://gowish.com/da/quick-add?source=button&crawlerTarget=${encodeURIComponent(absolut(`/produkt/${adresse}`))}`;
