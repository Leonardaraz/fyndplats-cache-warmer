// Tal på dansk: punktum ved tusind, og ental når der kun er en. Ren modul.
export const tal = (n: number): string => n.toLocaleString("da-DK");
export const antalVarer = (n: number): string => `${tal(n)} ${n === 1 ? "vare" : "varer"}`;
export const antalKategorier = (n: number): string => `${tal(n)} ${n === 1 ? "kategori" : "kategorier"}`;
