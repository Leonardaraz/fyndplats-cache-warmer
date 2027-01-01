// Varor vars huvudbild Google nekar, med den bild som skickas i stället.
//
// Google Shopping tar inte emot en huvudbild med grafik ovanpå varan
// ("image_unwanted_overlays"). Kattlådan i XXL har en liten extra vy och
// blåmarkerad luft i sin huvudbild och var därför helt borta ur Shopping
// (Merchant Center 2026-12-27), fast den är en av varorna som oftast visas i
// AI-svaren. I butiken gör bilden sitt jobb och står kvar; bara flödet får
// varans andra bild, ett foto utan grafik.
//
// Nyckeln är varans adress, värdet bildens nyckel hos Wix. Försvinner bilden ur
// galleriet gäller huvudbilden igen. LÖVMODUL utan importer.
export const FLODESBILD: Readonly<Record<string, string>> = {
  "tackt-kattlada-xxl": "b379ce_6ee9e3c2219143b3a13cd8f6649138b0~mv2.jpg",
};

export function flodesbild(slug: string, galleri: readonly string[]): string | undefined {
  const nyckel = FLODESBILD[slug];
  if (!nyckel || !galleri.some((b) => b.includes(nyckel))) return undefined;
  return `https://static.wixstatic.com/media/${nyckel}`;
}
