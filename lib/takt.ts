// Högst så många anrop per avsändare och tidsfönster. För formulären som
// skickar ett mejl per anrop: kontaktformuläret, nyhetsbrevet och
// företagsansökan (granskningen 2026-12-23).
//
// Räknas i minnet, alltså per instans. Inget sparas, varken i Wix eller i loggen.

/**
 * Ger en funktion som svarar om anropet får gå vidare. Ett nekat anrop räknas
 * inte, så den som väntar ut fönstret släpps in.
 */
export function taktsparr(antal: number, fonsterMs: number, maxNycklar = 5_000): (nyckel: string, nuMs?: number) => boolean {
  const tider = new Map<string, number[]>();
  return (nyckel, nuMs = Date.now()) => {
    const inom = (tider.get(nyckel) ?? []).filter((t) => nuMs - t < fonsterMs);
    const tillaten = inom.length < antal;
    if (tillaten) inom.push(nuMs);
    // Ut och in igen: den som hördes av senast står sist, så de äldsta släpps först.
    tider.delete(nyckel);
    tider.set(nyckel, inom);
    for (const aldst of tider.keys()) {
      if (tider.size <= maxNycklar) break;
      tider.delete(aldst);
    }
    return tillaten;
  };
}

/**
 * Vem som anropar. Vercel skriver själv över `x-forwarded-for`, så den första
 * adressen går inte att hitta på. En IPv6-adress räknas som sitt nät (de fyra
 * första grupperna): resten byter enheten själv.
 */
export function anropare(headers: Headers): string {
  const ip = (headers.get("x-forwarded-for") ?? "").split(",")[0].trim().toLowerCase();
  if (!ip) return "okand";
  if (!ip.includes(":")) return ip;
  const [fore, efter] = ip.split("::");
  const grupper = fore ? fore.split(":") : [];
  if (efter !== undefined) {
    const sista = efter ? efter.split(":") : [];
    while (grupper.length + sista.length < 8) grupper.push("0");
    grupper.push(...sista);
  }
  return grupper.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}
