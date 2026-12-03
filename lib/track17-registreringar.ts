// lib/track17-registreringar.ts
//
// Ett spårnummer kan vara registrerat hos 17TRACK under flera transportörer.
// 17TRACK:s dokumentation: changecarrier tar `carrier_old` "if you have
// assigned multiple carriers to a single tracking number" (felkod -18019801),
// och gettrackinfo utan `carrier` behandlar numret "for multiple times for
// each carrier matched", en rad per transportör. Den första raden är inte
// alltid den som har händelserna.
//
// ☠️ Order #10313 (Leonard 2026-12-02): 17TRACK gissade på en transportör som
// inte hade paketet och godtog numret där, utan felkod. PostNord, som delar ut
// paketet i Sverige, hade händelserna. /sparning läste bara första raden och
// visade "Registrerat" utan något mer. Därför väljs raden med flest händelser
// (bastForst), och PostNords rad läggs in bland de andra (sammanfoga).
//
// Ren och utan importer, så att node --test kan läsa den direkt.

interface Rad {
  carrier?: number | null;
  track_info?: {
    latest_event?: { time_iso?: string | null } | null;
    tracking?: { providers?: Array<{ events?: unknown[] | null } | null> | null } | null;
  } | null;
}

/** Antal händelser i en rad, över alla transportörsled (providers). */
export function antalHandelser(rad: Rad): number {
  let antal = 0;
  for (const led of rad.track_info?.tracking?.providers ?? []) antal += led?.events?.length ?? 0;
  return antal;
}

/**
 * Raderna med flest händelser först. Lika många: en rad med senaste händelse
 * före en utan, annars 17TRACK:s ordning. Ändrar inte listan som skickas in.
 */
export function bastForst<T extends Rad>(rader: readonly T[]): T[] {
  return rader
    .map((rad, plats) => ({
      rad,
      plats,
      antal: antalHandelser(rad),
      senaste: rad.track_info?.latest_event?.time_iso ? 1 : 0,
    }))
    .sort((a, b) => b.antal - a.antal || b.senaste - a.senaste || a.plats - b.plats)
    .map((x) => x.rad);
}

/**
 * Två svars rader i en lista, bästa raden först. Samma transportör två gånger
 * blir en rad: den med flest händelser. En rad utan transportörsnyckel slås
 * aldrig ihop med en annan, så ingen rad försvinner av misstag.
 */
export function sammanfoga<T extends Rad>(a: readonly T[], b: readonly T[]): T[] {
  const ut: T[] = [];
  for (const rad of [...a, ...b]) {
    const plats = rad.carrier == null ? -1 : ut.findIndex((x) => x.carrier === rad.carrier);
    if (plats < 0) ut.push(rad);
    else if (antalHandelser(rad) > antalHandelser(ut[plats])) ut[plats] = rad;
  }
  return bastForst(ut);
}
