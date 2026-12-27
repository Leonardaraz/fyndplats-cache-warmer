// Wix render-typ för en option som vi skapar. En regel för create-product
// (lib/wix/client.ts) och valtakskontrollen (lib/wix/valtak.ts): räknade de olika
// skulle kontrollen titta i fel delad lista ("Färg" som text och som färgruta är två
// olika listor i Wix).

/** En option blir färg-swatch om alla dess val har en colorCode. */
export function isSwatchOption(o: { choices: { colorCode?: string }[] }): boolean {
  return o.choices.length > 0 && o.choices.every((c) => Boolean(c.colorCode));
}

/** Render-typen som create-product skickar för optionen. */
export function optionRenderType(o: { choices: { colorCode?: string }[] }): "SWATCH_CHOICES" | "TEXT_CHOICES" {
  return isSwatchOption(o) ? "SWATCH_CHOICES" : "TEXT_CHOICES";
}
