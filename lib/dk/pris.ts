// Danska priser. Ren modul.
//
// Skrivs för hand i stället för med Intl: webbläsaren och servern kan ha olika
// språkdata, och då ritas priset om när sidan vaknar.

export function oreAv(kronor: number): number {
  if (!Number.isFinite(kronor) || kronor < 0) throw new Error("priset är inget tal");
  return Math.round(kronor * 100);
}

/** 1419 → "1.419 kr." Ören skrivs bara när de finns. */
export function kr(kronor: number): string {
  const ore = oreAv(kronor);
  const hela = String(Math.trunc(ore / 100)).replace(/\B(?=(\d{3})+$)/g, ".");
  const rest = ore % 100;
  return `${hela}${rest ? `,${String(rest).padStart(2, "0")}` : ""} kr.`;
}
