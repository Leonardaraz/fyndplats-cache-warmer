// Betyg og omtaler fra motoren, som den svenske butik også læser. Kun på serveren.
//
// Svarene bærer kun varens id, stjerner, tekst og initialer.

const BAS = process.env.MOTOR_URL ?? "https://fyndplats-cache-warmer.vercel.app";

async function hent(sti: string): Promise<unknown> {
  const r = await fetch(`${BAS}${sti}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`motoren svarede ${r.status}`);
  return r.json();
}

export const hentBetyg = (): Promise<unknown> => hent("/api/review-aggregates");
export const hentOmtaler = (id: string): Promise<unknown> => hent(`/api/reviews/${encodeURIComponent(id)}`);
