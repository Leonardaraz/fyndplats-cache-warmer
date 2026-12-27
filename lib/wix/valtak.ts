// Förkontroll av Wix delade vallistor innan en produkt skapas (docs/claude/49-valtaket.md).
//
// Wix sparar inte en produkts val på produkten. Varje option (t.ex. "Storlek") hör till
// en delad lista över hela butiken, och listan tar högst WIX_MAX_CHOICES_PER_CUSTOMIZATION
// val. 2026-12-11 stod "Storlek" på 999 av 1 000, och create-product nekades med
// "Choices limit exceeded, more then 1000 choices per customization". Importen hade då
// redan laddat upp produktens bilder till Media Manager, och de blev kvar utan produkt.
//
// Den här kontrollen körs i importProduct när valen är klara men INNAN bilderna laddas upp:
//   1. ☠️ Får produkten inte plats kastas ValtakFulltError, och inga bilder laddas upp.
//   2. Ett val som redan finns i listan tar ingen ny plats; bara nya namn räknas.
//      Namnen jämförs exakt (som Wix matchar listan). Skulle Wix matcha valen lösare
//      räknar kontrollen hellre för många nya än för få.
//   3. Kontrollen får aldrig fälla en import på egen hand: går listorna inte att läsa
//      skapas produkten som förut, utan förkontroll (create-product säger då själv ifrån).
//   4. Listorna läses en gång per tio minuter och instans. En produkt som skapas lägger
//      sina nya val i minnet (noteraSkapadeVal), så att nästa produkt i samma körning
//      räknar mot rätt antal.

import { WIX_MAX_CHOICES_PER_CUSTOMIZATION } from "./limits";
import { customizationIdentityKey, type WixCustomizationRenderType } from "./customization-identity";
import { queryCustomizations, type WixCustomization } from "./prune-customizations";

/** En option som en produkt ska skapas med: namn, render-typ och valens namn. */
export interface ValtakOption {
  name: string;
  renderType: WixCustomizationRenderType;
  choiceNames: string[];
}

/** En lista som inte rymmer produktens nya val. Bär bara listnamn och antal. */
export interface ValtakBrist {
  name: string;
  renderType: WixCustomizationRenderType;
  /** Val som listan har i dag. */
  befintliga: number;
  /** Val som produkten behöver och som listan saknar. */
  nya: number;
  tak: number;
}

/** Produkten får inte plats i en delad vallista. Kastas innan bilderna laddas upp. */
export class ValtakFulltError extends Error {
  readonly brister: ValtakBrist[];

  constructor(brister: ValtakBrist[]) {
    super(
      "valtak: " +
        brister
          .map((b) => `"${b.name}" har ${b.befintliga} av ${b.tak} val och produkten behöver ${b.nya} nya`)
          .join("; ") +
        " – produkten hoppas över innan bilderna laddas upp",
    );
    this.name = "ValtakFulltError";
    this.brister = brister;
  }
}

export function arValtakFullt(err: unknown): err is ValtakFulltError {
  return err instanceof ValtakFulltError;
}

function nyckel(name: string, renderType: WixCustomizationRenderType): string {
  return customizationIdentityKey({ name, renderType });
}

/**
 * PUR planerare: vilka av produktens options får inte plats i sin delade lista?
 * Tom lista = produkten får plats. En option utan befintlig lista blir en ny lista
 * och får plats så länge den själv har högst `tak` val.
 */
export function planeraValtak(
  options: ValtakOption[],
  listor: WixCustomization[],
  tak = WIX_MAX_CHOICES_PER_CUSTOMIZATION,
): ValtakBrist[] {
  const perNyckel = new Map<string, WixCustomization>();
  for (const c of listor) {
    if (c.customizationType === "PRODUCT_OPTION") perNyckel.set(nyckel(c.name, c.renderType), c);
  }
  const brister: ValtakBrist[] = [];
  for (const o of options) {
    const unika = [...new Set(o.choiceNames)];
    const lista = perNyckel.get(nyckel(o.name, o.renderType));
    // Saknas valen på listan räknas alla produktens val som nya: hellre för många än för få.
    const finns = new Set((lista?.choices ?? []).map((c) => c.name));
    const befintliga = lista ? Math.max(lista.choiceCount, lista.choices?.length ?? 0) : 0;
    const nya = unika.filter((n) => !finns.has(n)).length;
    if (befintliga + nya > tak) {
      brister.push({ name: o.name, renderType: o.renderType, befintliga, nya, tak });
    }
  }
  return brister;
}

const CACHE_MS = 10 * 60_000;
let cache: { at: number; listor: WixCustomization[] } | null = null;

export interface ValtakDeps {
  hamta?: () => Promise<WixCustomization[]>;
  nu?: () => number;
}

/**
 * Kastar ValtakFulltError om produkten inte får plats. Läser listorna (cachat) och
 * släpper igenom produkten utan kontroll om de inte går att läsa.
 */
export async function forkontrolleraValtak(options: ValtakOption[], deps: ValtakDeps = {}): Promise<void> {
  if (options.length === 0) return;
  const nu = (deps.nu ?? Date.now)();
  let listor: WixCustomization[];
  if (cache && nu - cache.at < CACHE_MS) {
    listor = cache.listor;
  } else {
    try {
      listor = await (deps.hamta ?? queryCustomizations)();
      cache = { at: nu, listor };
    } catch (err) {
      console.warn(
        `[valtak] listorna gick inte att läsa, produkten skapas utan förkontroll: ${err instanceof Error ? err.message : String(err)}`,
      );
      return;
    }
  }
  const brister = planeraValtak(options, listor);
  if (brister.length > 0) throw new ValtakFulltError(brister);
}

/** Efter en skapad produkt: lägg in dess nya val i minnet, så att nästa produkt räknar rätt. */
export function noteraSkapadeVal(options: ValtakOption[]): void {
  if (!cache) return;
  for (const o of options) {
    const k = nyckel(o.name, o.renderType);
    let lista = cache.listor.find(
      (c) => c.customizationType === "PRODUCT_OPTION" && nyckel(c.name, c.renderType) === k,
    );
    if (!lista) {
      lista = { id: "", name: o.name, customizationType: "PRODUCT_OPTION", renderType: o.renderType, choiceCount: 0, choices: [] };
      cache.listor.push(lista);
    }
    const val = lista.choices ?? (lista.choices = []);
    const fore = val.length;
    const finns = new Set(val.map((c) => c.name));
    for (const n of new Set(o.choiceNames)) {
      if (!finns.has(n)) val.push({ choiceId: "", name: n });
    }
    lista.choiceCount += val.length - fore;
  }
}

/** Bara för prov: glöm de cachade listorna. */
export function nollstallValtakCache(): void {
  cache = null;
}
