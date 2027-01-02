"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import Cookies from "js-cookie";
import { useRouter } from "next/navigation";
// Typen bakom router.prefetch:s `kind` (FULL = hela sidan, inte bara vägen).
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import {
  stashPurchaseSnapshot,
  trackBeginCheckout,
  trackViewCart,
} from "../lib/analytics";
import type { RecoProduct } from "../lib/products";
import { tightFillUrl } from "../lib/wix-image";
import { DELIVERY_MAX_DAYS, DELIVERY_MIN_DAYS, DELIVERY_TIME, EU_STOCK_NOTE_SHORT, FREE_SHIPPING_FROM_KR, fraktKr } from "../lib/shipping";
import { leveransIntervall } from "../lib/leveransdatum";
import { skapaKassalankMinne, type Kassalank } from "../lib/kassalank";
import { harMedlemstecken, medlemskassa, useMedlemskorg } from "./medlemspris";
import { kronorText } from "../lib/medlem/kronor";
import { exklMoms } from "../lib/medlem/pris";
import { OffertForfragan } from "./offert-forfragan";
import { ForskottKnapp, type ForskottLagd } from "./forskott-knapp";
import { nivaNyckel } from "../lib/medlem/niva-nyckel";
import { normaliseraKundvagn, vagnenArBorta, valdaAlternativ } from "../lib/cart-shape";
import { visaValnamn } from "../lib/variant-lage";
import { usePanelFokus } from "./use-panel-fokus";
import { formatPrice } from "../lib/price-range";
import { arSammaSida, produktLankForRad } from "../lib/kundvagn-lank";
import { fordelaVantande, nyRadEfterTillagg, vantandeNyckel, type VantandeVara } from "../lib/kundvagn-rad";
import { PaymentMarks } from "./payment-marks";
import { NamnText } from "./namn-text";
import { Kryss } from "./kryss";

const STORES_APP_ID = "215238eb-22a5-4c36-9e7b-e7c08025e04e";
const HEADLESS_CLIENT_ID = "3d8fdd09-3b3c-475f-aac2-b6bfa9e05153";

export function liImageUrl(x: any): string {
  const u: any = typeof x === "string" ? x : (x?.url || x?.id || "");
  if (!u || typeof u !== "string") return "";
  if (u.startsWith("http")) return u;
  const m = u.match(/wix:image:\/\/v1\/([^/#]+)/);
  if (m) return `https://static.wixstatic.com/media/${m[1]}`;
  if (/^[\w]+_[\w~.%-]+\.(jpg|jpeg|png|webp|gif)/i.test(u)) return `https://static.wixstatic.com/media/${u}`;
  return "";
}

// Round-3 perf: lazy-import @wix/sdk + @wix/ecom so the ~600 KB SDK doesn't
// ship in the main bundle. Module-level imports made every page (incl. blog)
// pay the SDK weight up front. Now it's fetched only on first cart interaction.
let clientPromise: Promise<{ client: any }> | null = null;

/** Besökarens nycklar ur kakan. En trasig kaka ger tomma nycklar, inte ett kast. */
function sparadeNycklar(): any {
  try {
    const t = JSON.parse(Cookies.get("session") || "null");
    if (t && typeof t === "object") return t;
  } catch { /* trasig kaka: börja om som ny besökare */ }
  return { accessToken: {}, refreshToken: {} };
}

const harNycklar = (t: any): boolean => Boolean(t?.accessToken?.value || t?.refreshToken?.value);

/**
 * Var klienten håller besökarens nycklar: i minnet, och i kakan "session" så
 * att nästa sida har samma besökare. Varje ny nyckel sparas i kakan, också den
 * Wix förnyar efter fyra timmar (förut förnyades den på varje sida efter det).
 * Saknas nycklar i minnet läses kakan, som kan ha skrivits efter att klienten
 * skapades.
 *
 * ☠️ Förut låg nycklarna bara i klientens minne och besökarnyckeln bara i
 * kakan, så klienten såg inga nycklar och hämtade en ANDRA besökarnyckel före
 * första tillägget: en Wix-tur till på varje ny varukorg (mätt 2026-11-07,
 * median 194 ms, i 20 av 20 tillägg) och en besökare utan varukorg hos Wix.
 */
function nyckellager() {
  let minne: any = sparadeNycklar();
  return {
    getTokens: () => (harNycklar(minne) ? minne : (minne = sparadeNycklar())),
    setTokens: (t: any) => {
      minne = t;
      try { Cookies.set("session", JSON.stringify(t), { expires: 30 }); } catch { /* kakor avstängda: nycklarna finns i minnet */ }
    },
  };
}

function getClient(): Promise<{ client: any }> {
  if (!clientPromise) {
    const lofte = (async () => {
      // Cart API v2 för vagnen, @wix/redirects kvar för kassa-adressen.
      //
      // Jag tog först bort redirects helt och byggde tacksides-returen på en
      // egen ?origin=-parameter. Det var fel: Redirects-API:t är INTE med i
      // det som tas bort 1 februari 2027 (bara Cart V1 och Checkout V1 är),
      // och createRedirectSession med callbacks är Wix DOKUMENTERADE sätt att
      // få tillbaka kunden till en egen tacksida. Min parameter var en gissning
      // som ersatte något som redan fungerade i produktion.
      //
      // Varukorgens två moduler hämtas direkt, inte via @wix/ecom: paketet är
      // ett hölje runt ett hundratal moduler (820 kB okomprimerat i en enda
      // del, en lång uppgift på 0,1 s i en långsam telefon), och @wix/ecom
      // själv exporterar just de här två namnrymderna (currentCartV2, cartV2).
      const [sdk, currentCartV2, cartV2, redir] = await Promise.all([
        import("@wix/sdk"),
        import("@wix/auto_sdk_ecom_current-cart-v-2"),
        import("@wix/auto_sdk_ecom_cart-v-2"),
        import("@wix/redirects"),
      ]);
      // redir.redirects, INTE redir: paketets toppnivå är ett hölje runt
      // namnrymden. Skickar man in modulen rakt av blir
      // client.redirects.createRedirectSession undefined, anropet kastar, och
      // catch:en nedan sväljer det tyst — varje köp hade tagit reservvägen
      // utan att någon märkt det. Samma uppackning som produktionen gör.
      const client = sdk.createClient({
        modules: { currentCart: currentCartV2, cart: cartV2, redirects: redir.redirects },
        auth: sdk.OAuthStrategy({
          clientId: HEADLESS_CLIENT_ID,
          tokenStorage: nyckellager(),
        }),
      });
      return { client };
    })();
    // Ett misslyckat försök sparas inte. Annars hade en kod som inte gick att
    // hämta (ett hack i mobilnätet) gjort varukorgen oanvändbar tills sidan
    // laddades om; nu försöker nästa tryck igen.
    lofte.catch(() => { if (clientPromise === lofte) clientPromise = null; });
    clientPromise = lofte;
  }
  return clientPromise;
}

// Besökarnyckeln hämtas en gång, även om förvärmningen och ett tryck kommer
// samtidigt. Utan nyckel i kakan skapar Wix en ny besökare per anrop. Har
// klienten redan nycklar (kakan går inte att skriva) gäller de, annars hade
// varje tillägg fått en ny besökare och en ny, tom varukorg.
let besokareLofte: Promise<void> | null = null;
function sakraBesokare(client: any): Promise<void> {
  if (Cookies.get("session") || harNycklar(client.auth.getTokens?.())) return Promise.resolve();
  if (!besokareLofte) {
    besokareLofte = (async () => {
      try {
        // Till klienten OCH kakan (nyckellager): tillägget använder samma besökare.
        client.auth.setTokens(await client.auth.generateVisitorTokens());
      } catch { /* som förut: tillägget försöker ändå */ }
    })().finally(() => { besokareLofte = null; });
  }
  return besokareLofte;
}

// Förbindelserna till Wix API öppnas i förväg (namnuppslag, anslutning och
// kryptering), så att tillägget inte väntar på dem: varukorgen går till
// edge.wixapis.com och besökarnyckeln till www.wixapis.com, två värdar som inte
// delar förbindelse. Utan inloggningsuppgifter (crossorigin), som SDK:ns
// anrop. En webbläsare stänger en oanvänd förbindelse efter några sekunder,
// så tipset upprepas vid trycket, högst var femte sekund.
let senastForbundenWix = -Infinity;
function forbindTillWix(): void {
  try {
    const nu = performance.now();
    if (nu - senastForbundenWix < 5_000) return;
    senastForbundenWix = nu;
    const vardar = ["https://edge.wixapis.com"];
    if (!Cookies.get("session")) vardar.push("https://www.wixapis.com");
    for (const href of vardar) {
      const l = document.createElement("link");
      l.rel = "preconnect";
      l.href = href;
      l.crossOrigin = "anonymous";
      document.head.appendChild(l);
    }
  } catch { /* bara ett tips */ }
}

/** Laddar kassans kod och, med `nyckel`, besökarnyckeln innan kunden trycker.
 *  Mätt i butiken 2026-10-07 (mobil): första "Lägg i kundvagn" tog 2,4 s,
 *  varav 0,7 s kod och 0,9 s nyckel; senare tryck 0,7–0,8 s (Wix svar).
 *  Koden hämtas efter kundens första rörelse på produktsidan, nyckeln först
 *  vid avsikt (fingret på knappen), så att en ren titt varken laddar koden
 *  eller skapar en besökare hos Wix. Förbindelserna till Wix öppnas samtidigt
 *  (forbindTillWix). */
export function forvarmKundvagn(nyckel = false): void {
  forbindTillWix();
  getClient().then(({ client }) => (nyckel ? sakraBesokare(client) : undefined)).catch(() => {});
}

function persistTokens(client: any) {
  try {
    const t = client?.auth?.getTokens?.();
    if (t) Cookies.set("session", JSON.stringify(t), { expires: 30 });
  } catch {}
}

/** Det kunden ser i lådan medan Wix bekräftar tillägget. `bild` visas som
 *  den är: helst adressen sidan redan visar, så att den ligger i
 *  webbläsarens cache och syns direkt. */
export type Forhandsrad = { namn: string; bild?: string; val?: string; prisNum?: number };
type Vantande = Forhandsrad & VantandeVara;

type Ctx = {
  cart: any;
  count: number;
  open: boolean;
  setOpen: (b: boolean) => void;
  /** true när Wix tagit emot varan. Med `forhand` öppnas lådan direkt, med
   *  raden som väntande, i stället för när Wix svarat. */
  add: (id: string, variantId?: string, quantity?: number, forhand?: Forhandsrad) => Promise<boolean>;
  /** Flera varor i ett anrop ("Köp igen" på Mina sidor). true när Wix tagit
   *  emot dem; lådan öppnas då med varorna. */
  addMany: (rader: { id: string; variantId?: string; antal: number }[]) => Promise<boolean>;
  vantande: Vantande[];
  /** Radens React-nyckel. Raden som en väntande vara blev behåller den
   *  väntande radens nyckel, så att samma element står kvar (lib/kundvagn-rad.ts). */
  radNyckel: (li: any) => string;
  fel: string | null;
  remove: (lineId: string) => Promise<void>;
  updateQty: (lineId: string, quantity: number) => Promise<void>;
  checkout: () => Promise<void>;
  busy: boolean;
  /** Kassan håller på att öppnas (trycket är gjort, sidan inte bytt än). */
  tillKassan: boolean;
  /** E3: förskottsordern som just lades; lådan visar kvittensen. */
  forskottLagd: ForskottLagd | null;
  forskottKlar: (lagd: ForskottLagd) => void;
};
const CartCtx = createContext<Ctx | null>(null);
export const useCart = () => {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useCart must be used within CartProvider");
  return c;
};

// Kassans adress förbereds när lådan visar en vagn med varor och hämtas
// härifrån vid trycket på "Till kassan" (lib/kassalank.ts).
const kassalankMinne = skapaKassalankMinne();

// Förbindelsen till kassans värd öppnas medan kunden tittar i lådan, så att
// kassan börjar laddas direkt efter trycket: uppslag, anslutning och
// kryptering är redan gjorda. En gång per värd och sida.
const forbundna = new Set<string>();
function forbindTill(adress: string): void {
  try {
    const origin = new URL(adress).origin;
    if (forbundna.has(origin)) return;
    forbundna.add(origin);
    const l = document.createElement("link");
    l.rel = "preconnect";
    l.href = origin;
    document.head.appendChild(l);
  } catch { /* oparsbar adress: ingen förbindelse, inget fel */ }
}

/** Kassans adress för den aktuella vagnen. `forvantatId` är vagnen lådan
 *  visar när adressen förbereds: har vagnen bytts under tiden byggs ingen
 *  adress, så att en förberedd adress aldrig pekar på fel vagn. */
async function byggKassalank(client: any, forvantatId?: string): Promise<Kassalank> {
  // v2 slog ihop kundvagn och kassa till EN entitet: det finns ingen
  // createCheckoutFromCurrentCart längre. Vagnens id ÄR kassans id, så
  // det som förut krävde ett extra anrop är nu bara en uppslagning.
  const aktuell: any = await client.currentCart.getCurrentCart();
  const cartId: string = aktuell?.cart?._id || aktuell?._id || "";
  if (!cartId) throw new Error("ingen kundvagn att gå till kassan med");
  if (forvantatId && cartId !== forvantatId) throw new Error("vagnen byttes medan kassan förbereddes");

  const origin = window.location.origin;
  const thankYouUrl = `${origin}/tack`;
  const shopUrl = `${origin}/butik`;

  // KASSA-ADRESSEN, i två steg med olika roller.
  //
  // FÖRST redirect-sessionen — exakt samma anrop som produktionen kör
  // idag. Wix migreringsguide säger rakt ut att "the checkout ID is the
  // cart ID in V2", så vagnens id går rakt in där checkoutId ska stå.
  // Callbacks är hela poängen: thankYouPageUrl är det som gör att kunden
  // kommer tillbaka till /tack MED ?orderId, och det är den mekanism som
  // bevisligen fungerar i skarp drift.
  //
  // Den returnerade fullUrl pekar på en IAM-endpoint som 404:ar på
  // primärdomänen, så vi plockar ut den inre riktiga checkout-länken —
  // samma utplock som produktionen gör.
  let target = "";
  let vag = "redirect-session";
  try {
    const redirect: any = await client.redirects.createRedirectSession({
      ecomCheckout: { checkoutId: cartId },
      callbacks: { thankYouPageUrl: thankYouUrl, postFlowUrl: origin, cartPageUrl: shopUrl },
    });
    const fullUrl: string = redirect?.redirectSession?.fullUrl || "";
    const inner = fullUrl ? new URL(fullUrl).searchParams.get("redirectUrl") : null;
    if (inner && inner.includes("/__ecom/checkout")) target = inner;
  } catch (e: any) {
    // Aldrig tyst: faller sessionen ska det gå att se VARFÖR, annars
    // används reservvägen i månader utan att någon märker det.
    console.warn("[kassa] redirect-sessionen föll:", e?.message || e);
  }

  // SEDAN v2-adressen som reserv. getCheckoutUrl tar även ett
  // `currencyCode` — hooken för flera valutor, oanvänd här.
  //
  // Den ger en naken ?checkoutId=-adress utan callbacks, så ?origin läggs
  // på för hand. Den vägen är OPROVAD mot ett riktigt köp; den finns för
  // att kassan ska öppnas även om redirect-sessionen strular, inte för att
  // den är likvärdig.
  if (!target) {
    vag = "getCheckoutUrl (reserv)";
    const svar: any = await client.cart.getCheckoutUrl(cartId);
    target = svar?.checkoutUrl || "";
    if (!target) throw new Error("kassan gav ingen adress");
    try {
      const u = new URL(target);
      if (!u.searchParams.has("origin")) u.searchParams.set("origin", thankYouUrl);
      target = u.toString();
    } catch { /* oparsbar adress → navigera ändå */ }
  }

  // hideLoginLogoutBar döljer inloggningsraden på den Wix-hostade kassan så
  // kunden alltid checkar ut som GÄST. Wix-supportens egen headless-
  // workaround (ärende juni 2026); utan den gav login/logout-bytet en bugg.
  // headlessClientId säger vilken headless-klient kassan öppnas för — v1
  // hade den alltid med. Båda sätts bara om de saknas.
  //
  // Fail-safe: går adressen inte att parsa navigerar vi oförändrat.
  try {
    const u = new URL(target);
    u.searchParams.set("hideLoginLogoutBar", "true");
    if (!u.searchParams.has("headlessClientId")) {
      u.searchParams.set("headlessClientId", HEADLESS_CLIENT_ID);
    }
    target = u.toString();
  } catch { /* oparsbar adress → navigera ändå */ }

  return { target, vag };
}

/**
 * Kunden skickas till Wix kassa (checkout.fyndplats.se) i stället för vår egen:
 * servern får en rad utan något om kunden eller korgen. ☠️ Vår kassa är på för
 * alla sedan 2026-11-06, så hit kommer en kund bara när växeln inte gick att
 * läsa eller är avstängd. Utan raden syntes det ingenstans (Leonards fråga
 * 2026-11-25: "så vi inte har en bugg att folk hamnar på gamla checkout").
 * Raden får aldrig stoppa kunden: kassan öppnas vad som än händer här.
 */
function sagWixKassa(): void {
  try {
    navigator.sendBeacon?.("/api/kassa/lage");
  } catch {
    /* raden är inte värd ett fel */
  }
}

/** Ska "Till kassan" gå till vår egen kassa? Ett fel betyder nej (Wix kassa). */
async function fragaEgenKassa(): Promise<boolean> {
  try {
    const r = await fetch("/api/kassa/lage", { cache: "no-store" });
    if (!r.ok) return false;
    return (await r.json())?.egen === true;
  } catch {
    return false;
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [cart, setCart] = useState<any>(null);
  const [open, setOpen] = useState(false);
  // Hur många gånger kunden stängt lådan. add() läser den: en låda som kunden
  // stängde medan varan lades i ska inte öppnas igen när Wix svarar.
  const stangningar = useRef(0);
  const [busy, setBusy] = useState(false);
  const [vantande, setVantande] = useState<Vantande[]>([]);
  const [fel, setFel] = useState<string | null>(null);
  // Förskottsordern (E3): ordern är lagd och varukorgen borttagen. Lådan visar
  // kvittensen i stället för "tom" tills nästa vara läggs i.
  const [forskottLagd, setForskottLagd] = useState<ForskottLagd | null>(null);
  // Sant från trycket på "Till kassan" tills kassan har tagit över sidan.
  // Wix kassa tar 2–9 s innan den syns, och under den tiden ska knappen säga
  // att den är på väg, inte bli "Till kassan" igen.
  const [tillKassan, setTillKassan] = useState(false);
  // Bakåt från kassan visar sidan ur webbläsarens minne (bfcache), med
  // knappen kvar i "Öppnar kassan". Då återställs den.
  useEffect(() => {
    const tillbaka = (e: PageTransitionEvent) => { if (e.persisted) setTillKassan(false); };
    window.addEventListener("pageshow", tillbaka);
    return () => window.removeEventListener("pageshow", tillbaka);
  }, []);
  // Står sidan kvar efter 20 s (laddningen avbröts) blir knappen tryckbar igen.
  useEffect(() => {
    if (!tillKassan) return;
    const t = window.setTimeout(() => setTillKassan(false), 20_000);
    return () => window.clearTimeout(t);
  }, [tillKassan]);

  // GA4 view_cart — fires varje gång drawern går från stängd till öppen.
  // Cart-state läses via ref (inte i deps) så vi inte spam:ar view_cart vid
  // quantity-ändringar i öppen drawer, men ändå ser senaste cart efter `add()`
  // som triggar setOpen(true) direkt efter setCart.
  const cartRef = useRef<any>(null);
  useEffect(() => { cartRef.current = cart; }, [cart]);
  useEffect(() => {
    if (open) trackViewCart(cartRef.current);
  }, [open]);

  // Vagnen från Wix in i lådan. Kakan fp_cart följer med: den säger att det
  // finns varor att hämta vid nästa sidladdning, så en tom vagn tar bort den
  // och nästa sida slipper ladda kassans kod.
  const visaVagn = useCallback((svar: unknown) => {
    const k = normaliseraKundvagn(svar);
    setCart(k);
    if (k && k.lineItems.length > 0) Cookies.set("fp_cart", "1", { expires: 30 });
    else Cookies.remove("fp_cart");
  }, []);

  // Förskottsordern (E3): servern har lagt ordern och tagit bort varukorgen.
  // Lådan visar kvittensen tills nästa vara läggs i (`add` nollar den).
  const forskottKlar = useCallback((lagd: ForskottLagd) => {
    setForskottLagd(lagd);
    visaVagn(null);
  }, [visaVagn]);

  useEffect(() => {
    // Returvisitor med befintlig kundvagn → ladda SDK och hämta cart.
    // Nya besökare betalar 0 SDK-bytes tills de klickar "Lägg i kundvagn".
    // generateVisitorTokens flyttat till första add() — annars skulle vi
    // tvinga SDK-load även för rena katalogbesök.
    if (!Cookies.get("fp_cart")) return;
    let aktiv = true;
    getClient()
      .then(({ client }) => client.currentCart.getCurrentCart())
      .then((svar) => { if (aktiv) visaVagn(svar); })
      .catch((e) => {
        if (!aktiv) return;
        // Bara när Wix säger att vagnen inte finns tas kakan bort
        // (vagnenArBorta). Ett tillfälligt fel lämnar den, så att nästa sida
        // försöker igen i stället för att visa en tom varukorg.
        if (vagnenArBorta(e)) Cookies.remove("fp_cart");
      });
    return () => { aktiv = false; };
  }, [visaVagn]);

  // Raden Wix skapar för en väntande vara får den väntande radens nyckel.
  // React behåller då samma element: bilden laddas inte om och raden står
  // still när Wix svarat (mätt 2026-11-07: förut 112 → 140 px och 132 px hopp).
  const radnycklar = useRef(new Map<string, string>());
  const radNyckel = useCallback((li: any) => radnycklar.current.get(li?._id) ?? String(li?._id ?? ""), []);

  const add = useCallback(async (id: string, variantId?: string, quantity: number = 1, forhand?: Forhandsrad) => {
    const antal = Math.max(1, Math.floor(quantity));
    const nyckel = Date.now() + Math.random();
    const fore = new Set<string>((cartRef.current?.lineItems || []).map((li: any) => li?._id).filter(Boolean));
    setBusy(true);
    setFel(null);
    setForskottLagd(null);
    // Lådan öppnas i samma bild som trycket, med varan som väntande rad.
    // Wix svar gör samma rad bekräftad i en och samma rendering (React
    // batchar setCart och borttagningen nedan, och raden behåller sin nyckel).
    if (forhand) { setVantande((v) => [...v, { ...forhand, id, variantId, nyckel, antal }]); setOpen(true); }
    // ☠️ Lådan öppnades redan vid trycket. Stängde kunden den medan Wix svarade
    // öppnades den förut igen av sig själv en sekund senare (ett klipp från en
    // iPhone 2026-12-06: öppen, stängd, öppen, stängd). Ett fel visas ändå.
    const stangdaFore = stangningar.current;
    try {
      const { client } = await getClient();
      await sakraBesokare(client);
      const ref: any = { appId: STORES_APP_ID, catalogItemId: id };
      if (variantId) ref.options = { variantId };
      // v2: fältet heter catalogItems (v1 kallade det lineItems).
      const res: any = await client.currentCart.addLineItemsToCurrentCart({
        catalogItems: [{ catalogReference: ref, quantity: antal }],
      });
      if (forhand) {
        const ny = nyRadEfterTillagg(fore, normaliseraKundvagn(res)?.lineItems ?? [], id, variantId);
        if (ny) radnycklar.current.set(ny, vantandeNyckel(nyckel));
      }
      visaVagn(res); persistTokens(client);
      if (!forhand || stangningar.current === stangdaFore) setOpen(true);
      return true;
    } catch {
      // Förut kastades felet vidare utan att kunden såg något. Nu står det i
      // lådan, och den väntande raden försvinner.
      setFel("Varan kunde inte läggas i varukorgen. Försök igen.");
      setOpen(true);
      return false;
    } finally {
      setVantande((v) => v.filter((x) => x.nyckel !== nyckel));
      setBusy(false);
    }
  }, [visaVagn]);

  // "Köp igen" (Mina sidor): orderns varor i ETT anrop, så att varukorgen
  // aldrig får hälften om nätet går mitt i. Felet står i lådan som för add().
  const addMany = useCallback(async (rader: { id: string; variantId?: string; antal: number }[]) => {
    if (rader.length === 0) return false;
    setBusy(true);
    setFel(null);
    setForskottLagd(null);
    try {
      const { client } = await getClient();
      await sakraBesokare(client);
      const res: any = await client.currentCart.addLineItemsToCurrentCart({
        catalogItems: rader.map((r) => {
          const ref: any = { appId: STORES_APP_ID, catalogItemId: r.id };
          if (r.variantId) ref.options = { variantId: r.variantId };
          return { catalogReference: ref, quantity: Math.max(1, Math.floor(r.antal)) };
        }),
      });
      visaVagn(res); persistTokens(client); setOpen(true);
      return true;
    } catch {
      setFel("Varorna kunde inte läggas i varukorgen. Försök igen.");
      setOpen(true);
      return false;
    } finally {
      setBusy(false);
    }
  }, [visaVagn]);

  // Ett fel står i lådan, som när en vara inte gick att lägga i. Förut
  // försvann det i konsolen och knappen såg ut att inte göra någonting.
  const remove = useCallback(async (lineId: string) => {
    setBusy(true);
    setFel(null);
    try {
      const { client } = await getClient();
      const res: any = await client.currentCart.removeLineItemsFromCurrentCart([lineId]);
      visaVagn(res);
    } catch {
      setFel("Varan kunde inte tas bort. Försök igen.");
    } finally { setBusy(false); }
  }, [visaVagn]);

  const updateQty = useCallback(async (lineId: string, quantity: number) => {
    if (quantity < 1) { await remove(lineId); return; }
    setBusy(true);
    setFel(null);
    try {
      const { client } = await getClient();
      // v2: lineItemId (inte _id), och antalet ligger i { newQuantity }.
      const res: any = await client.currentCart.updateLineItemsInCurrentCart({
        lineItems: [{ lineItemId: lineId, quantity: { newQuantity: quantity } }],
      });
      visaVagn(res);
    } catch {
      setFel("Antalet kunde inte ändras. Försök igen.");
    } finally { setBusy(false); }
  }, [remove, visaVagn]);

  // Vår kassa eller Wix: frågas en gång per sida, när lådan öppnas med varor
  // (eller vid trycket, om svaret inte hunnit komma). Ett fel betyder Wix kassa.
  const [egenKassa, setEgenKassa] = useState<boolean | null>(null);
  const egenKassaFraga = useRef<Promise<boolean> | null>(null);
  const fragaKassan = useCallback(() => (egenKassaFraga.current ??= fragaEgenKassa()), []);

  const checkout = useCallback(async () => {
    if (tillKassan) return;
    setTillKassan(true);
    setFel(null);
    try {
      // Stasha cart-snapshot + fyra GA4 begin_checkout INNAN redirect. Wix
      // routar tillbaka till /tack utan items — purchase-eventet behöver det.
      trackBeginCheckout(cart);
      stashPurchaseSnapshot(cart);
      const kassaId: string = cart?._id || "";
      // ☠️ Medlemmar FÖRST, före valet av kassa: servern bygger en korg med
      // låsta medlemspriser (E2) och svarar med kassans adress, "/kassa" med
      // kakan fp_kassa_korg när vår kassa gäller (lib/kassa/lastkorg.ts).
      // Gick vår kassa först betalade en medlem fullt pris i den. Utan
      // medlemstecknet görs inget anrop. Ger servern ingen adress (medlemspris
      // gäller inte, eller något föll) används den vanliga kassan nedan.
      // Hel sidladdning: /kassa läser kakan på servern.
      const medlem = kassaId ? await medlemskassa(kassaId) : null;
      if (medlem) {
        console.info("[kassa] adress via medlemskassan");
        // "/kassa" när vår kassa gäller; en hel adress är Wix kassa.
        if (!medlem.startsWith("/")) sagWixKassa();
        window.location.href = medlem;
        return;
      }
      // Vår egen kassa (/kassa) när växeln säger det (lib/kassa/lage.ts).
      // Svaret hämtas när lådan öppnas; finns det inte än frågas det nu, och
      // ett fel ger Wix kassa som förut.
      const egen = egenKassa ?? (await fragaKassan());
      if (egen) {
        // Utan omladdning: varukorgen finns redan här och syns direkt i kassan.
        setOpen(false);
        setTillKassan(false);
        router.push("/kassa");
        return;
      }
      // Adressen förbereds när lådan öppnas (lib/kassalank.ts). Finns en för
      // just den här vagnen används den, annars byggs den nu, som förut.
      const forberedd = kassaId ? kassalankMinne.hamta(kassaId) : null;
      let lank: Kassalank | null = forberedd ? await forberedd.catch(() => null) : null;
      if (lank) {
        lank = { ...lank, vag: `${lank.vag}, förberedd` };
      } else {
        const { client } = await getClient();
        lank = await byggKassalank(client);
      }

      // Vilken väg som användes går annars bara att se genom att slutföra ett
      // köp. Raden gör det synligt i konsolen utan att någon betalar något.
      console.info(`[kassa] adress via ${lank.vag}`);

      // Knappen står kvar i "Öppnar kassan" tills sidan byts. Den återställs
      // bara vid fel och när kunden kommer tillbaka (pageshow ovan).
      sagWixKassa();
      window.location.href = lank.target;
    } catch (e: any) {
      console.warn("[kassa] kunde inte öppnas:", e?.message || e);
      setFel("Kassan kunde inte öppnas. Försök igen om en stund.");
      setTillKassan(false);
    }
  }, [cart, tillKassan, router, egenKassa, fragaKassan]);

  const kassaId: string = cart?._id || "";
  const harVaror = (cart?.lineItems?.length ?? 0) > 0;
  useEffect(() => {
    if (!open || !harVaror || egenKassa !== null) return;
    void fragaKassan().then(setEgenKassa);
  }, [open, harVaror, egenKassa, fragaKassan]);
  // Med vår kassa hämtas hela kassasidan i förväg, inte bara vägen dit: då
  // ritas kassan direkt efter trycket i stället för efter en serverrunda och
  // sidans kod (mätt 2026-11-07, mobil: 78 i stället för 428 ms, betalfältet
  // 0,5 s tidigare). Sidan visar varukorgen ur minnet, så inget i den kan bli
  // gammalt. Varje gång lådan öppnas: en förhämtning som fortfarande gäller
  // hämtas inte igen. Inte för en inloggad medlem: servern läser medlemskorgen
  // (fp_kassa_korg) när sidan byggs, och den ska läsas vid trycket.
  useEffect(() => {
    if (!open || !harVaror || egenKassa !== true) return;
    try {
      router.prefetch("/kassa", harMedlemstecken() ? undefined : { kind: PrefetchKind.FULL });
    } catch { /* bara en förhämtning */ }
  }, [open, harVaror, egenKassa, router]);
  // Wix kassans adress förbereds bara när Wix kassa gäller, så fort lådan
  // visar en vagn med varor. Faller det bygger trycket själv, så ett fel här
  // märks aldrig av kunden. Med vår kassa användes adressen aldrig, men den
  // kostade två Wix-anrop per öppnad låda, ett av dem samtidigt med tillägget.
  useEffect(() => {
    if (egenKassa !== false || !open || !kassaId || !harVaror) return;
    kassalankMinne
      .forbered(kassaId, () => getClient().then(({ client }) => byggKassalank(client, kassaId)))
      .then((l) => forbindTill(l.target))
      .catch(() => {});
  }, [egenKassa, open, kassaId, harVaror]);

  const count = (cart?.lineItems || []).reduce((n: number, li: any) => n + (li.quantity || 0), 0)
    + vantande.reduce((n, v) => n + v.antal, 0);

  // Ett fel står kvar tills lådan stängs, inte till nästa gång den öppnas.
  const oppna = useCallback((b: boolean) => {
    if (!b) stangningar.current++;
    setOpen(b);
    if (!b) setFel(null);
  }, []);

  return <CartCtx.Provider value={{ cart, count, open, setOpen: oppna, add, addMany, vantande, radNyckel, fel, remove, updateQty, checkout, busy, tillKassan, forskottLagd, forskottKlar }}>{children}</CartCtx.Provider>;
}

export function CartButton() {
  const { count, setOpen } = useCart();
  return (
    <button className="cartbtn" onClick={() => setOpen(true)} aria-label={count > 0 ? `Öppna varukorg, ${count} varor` : "Öppna varukorg"}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="9" cy="21" r="1" />
        <circle cx="20" cy="21" r="1" />
        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
      </svg>
      {count > 0 && <span className="cartcount">{count}</span>}
    </button>
  );
}

// Varukorgens förslag hämtas här, inte i layouten: förslag med pris i varje
// sidas data gjorde alla sidor "nya" så fort ett pris ändrades
// (app/api/kundvagn-forslag). De utgår från varorna i varukorgen och hämtas
// därför per varukorg: när webbläsaren är ledig efter en ändring, eller direkt
// när varukorgen öppnas. Svaret sparas per varukorg så länge sidan är öppen.
// Ett misslyckat anrop sparas inte, så nästa gång varukorgen öppnas försöker
// den igen.
// `lankar` är produktsidans slug för varorna i varukorgen (id → slug), som
// reserv när Wix inte skickat någon adress på raden (lib/kundvagn-lank.ts).
type Forslagssvar = { lista: RecoProduct[]; lankar: Record<string, string> };
const forslagLoften = new Map<string, Promise<Forslagssvar>>();
function hamtaForslag(nyckel: string): Promise<Forslagssvar> {
  let lofte = forslagLoften.get(nyckel);
  if (!lofte) {
    lofte = fetch(`/api/kundvagn-forslag?ids=${encodeURIComponent(nyckel)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((b: { forslag?: RecoProduct[]; lankar?: Record<string, string> }) => ({
        lista: Array.isArray(b.forslag) ? b.forslag : [],
        lankar: b.lankar && typeof b.lankar === "object" ? b.lankar : {},
      }))
      .catch(() => {
        forslagLoften.delete(nyckel);
        return { lista: [], lankar: {} };
      });
    forslagLoften.set(nyckel, lofte);
  }
  return lofte;
}

// Radens bild. En ny adress visas först när bilden har laddats, så att rutan
// aldrig blir tom: den väntande raden visar galleriets bild ur webbläsarens
// cache, och Wix bild i 160 px tar ett ögonblick att hämta. Ingen lat
// laddning: lådan ligger utanför skärmen tills den öppnas, och då skulle
// bilden börja hämtas först när lådan glider in.
// Favoriternas rader (components/favoriter-rader.tsx) visar sin bild på samma
// sätt, med egen klass och storlek.
export function RadBild({ src, alt, klass = "li-img", kant = 56 }: { src?: string; alt: string; klass?: string; kant?: number }) {
  // Adressen som senast laddats klart. Den visas tills den nya är klar.
  const [laddad, setLaddad] = useState(src);
  useEffect(() => {
    if (!src || !laddad || src === laddad) return;
    let aktiv = true;
    const ny = new Image();
    ny.src = src;
    const byt = () => { if (aktiv) setLaddad(src); };
    ny.decode().then(byt, byt);
    return () => { aktiv = false; };
  }, [src, laddad]);
  const visad = laddad || src;
  // eslint-disable-next-line @next/next/no-img-element
  return visad ? <img className={klass} src={visad} alt={alt} width={kant} height={kant} decoding="async" /> : <div className={klass} />;
}

type KorgRadProps = {
  vantar: boolean;
  bild?: string;
  namn: string;
  val: string;
  pris: string;
  antal: number;
  lank?: string;
  tillProdukt?: (e: ReactMouseEvent<HTMLAnchorElement>) => void;
  /** Knapparna är låsta (en ändring pågår eller kassan öppnas). */
  lasta: boolean;
  minska?: () => void;
  oka?: () => void;
  taBort?: () => void;
};

// En rad i lådan. En väntande och en bekräftad rad är samma element med samma
// mått: bara knapparnas läge och opaciteten skiljer (.li-vantar i globals.css).
// Länken är alltid ett a-element, med href först när adressen är känd, så att
// bilden inte flyttas till ett nytt element när länken kommer.
function KorgRad({ vantar, bild, namn, val, pris, antal, lank, tillProdukt, lasta, minska, oka, taBort }: KorgRadProps) {
  const last = lasta || vantar;
  const klick = lank ? tillProdukt : undefined;
  return (
    <div className={vantar ? "li li-vantar" : "li"} aria-busy={vantar || undefined}>
      <a className="li-lank" href={lank} onClick={klick} tabIndex={-1} aria-hidden="true"><RadBild src={bild} alt={namn} /></a>
      <div className="li-info">
        <a className="li-name li-lank" href={lank} onClick={klick}><NamnText text={namn} /></a>
        {val ? <div className="li-val">{val}</div> : null}
        <div className="li-meta">{pris}</div>
        <div className="li-qty">
          <button className="qbtn" onClick={minska} disabled={last} aria-label="Minska antal">−</button>
          <span className="qnum">{antal}</span>
          <button className="qbtn" onClick={oka} disabled={last} aria-label="Öka antal">+</button>
        </div>
      </div>
      <button className="li-x" onClick={taBort} disabled={last} aria-label="Ta bort">Ta bort</button>
    </div>
  );
}

export function CartDrawer() {
  const { cart, open, setOpen, remove, updateQty, checkout, busy, count, vantande, radNyckel, fel, tillKassan, forskottLagd, forskottKlar } = useCart();
  const panelRef = useRef<HTMLDivElement>(null);
  // En ny vara läggs sist. Rulla bara så långt att raden syns, inte till
  // botten: rullat till botten flyttade förslagen under raderna allt ovanför
  // när de byttes (mätt 2026-11-07: 132 px).
  const kroppRef = useRef<HTMLDivElement>(null);
  const antalVantande = vantande.length;
  useEffect(() => {
    const k = kroppRef.current;
    if (!antalVantande || !k) return;
    const rader = k.querySelectorAll<HTMLElement>(".li[aria-busy]");
    const rad = rader[rader.length - 1];
    if (!rad) return;
    const r = rad.getBoundingClientRect();
    const kr = k.getBoundingClientRect();
    if (r.bottom > kr.bottom) k.scrollTop += r.bottom - kr.bottom + 8;
    else if (r.top < kr.top) k.scrollTop -= kr.top - r.top + 8;
  }, [antalVantande]);
  usePanelFokus(open, panelRef, () => setOpen(false));
  // Samma datum som produktsidan (lib/leveransdatum.ts), räknat när lådan
  // är öppen och aldrig på servern: lådan är stängd när sidan renderas där,
  // och då visas "3–6 arbetsdagar".
  const levIntervall = open ? leveransIntervall(new Date(), DELIVERY_MIN_DAYS, DELIVERY_MAX_DAYS, "short") : DELIVERY_TIME;
  const items: any[] = cart?.lineItems || [];
  const cartIds = new Set<string>(items.map((li) => li?.catalogReference?.catalogItemId).filter(Boolean));
  // Samma varor ger samma nyckel, i vilken ordning de än lades i.
  const forslagNyckel = [...cartIds].sort().join(",");
  const [forslag, setForslag] = useState<Forslagssvar>({ lista: [], lankar: {} });
  useEffect(() => {
    if (!forslagNyckel) return;
    let aktiv = true;
    const hamta = () => hamtaForslag(forslagNyckel).then((svar) => { if (aktiv) setForslag(svar); });
    // Öppen varukorg: hämta direkt. Annars när webbläsaren är ledig; äldre
    // Safari saknar requestIdleCallback.
    if (open) {
      hamta();
      return () => { aktiv = false; };
    }
    const ledig = "requestIdleCallback" in window;
    const id = ledig ? window.requestIdleCallback(hamta) : window.setTimeout(hamta, 1500);
    return () => {
      aktiv = false;
      if (ledig) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
    };
  }, [forslagNyckel, open]);
  // Högst tre förslag och aldrig något som redan ligger i varukorgen (matchas
  // på Wix-katalog-id). Förra förslagen står kvar tills de nya har kommit:
  // förut försvann listan när en vara lades i och kom tillbaka en stund senare.
  const recos = forslag.lista.filter((r) => !cartIds.has(r.id)).slice(0, 3);
  // De väntande varorna: på en befintlig rad (samma vara igen) eller som egen
  // rad sist, där Wix lägger den nya raden.
  const { paRad, egna } = fordelaVantande(items, vantande);
  const subtotal = cart?.subtotal?.formattedAmount || cart?.priceSummary?.subtotal?.formattedAmount || "";
  const FREE_SHIP = FREE_SHIPPING_FROM_KR;
  // OBS INFÖR FLERA VALUTOR. Tröskeln är 500 KRONOR, så mätaren måste jämföra
  // mot butikens valuta — därför `amount` och inte det formaterade beloppet,
  // som visar KUNDENS valuta (v2 skiljer på de två; v1 gjorde det inte).
  // Så länge butiken bara säljer i SEK är de identiska. Slås flera valutor på
  // för merchen blir raden "Du är 200 kr från fri frakt" stående under en
  // summa i euro. Då ska tröskeln räknas om, inte beloppet bytas ut.
  // De väntande raderna räknas med, så att fri frakt-mätaren och delsumman
  // stämmer redan innan Wix svarat.
  const vantandeSumma = vantande.reduce((n, v) => n + (v.prisNum ?? 0) * v.antal, 0);
  const harRader = items.length > 0 || vantande.length > 0;
  const subNum = (parseFloat(cart?.priceSummary?.subtotal?.amount ?? cart?.subtotal?.amount ?? "0") || 0) + vantandeSumma;
  const remaining = Math.max(0, FREE_SHIP - subNum);
  const shipPct = Math.min(100, Math.round((subNum / FREE_SHIP) * 100));
  // Frakten är butikens enda regel (fraktKr, samma gräns som Wix-kassan), så
  // den och totalen kan stå här i stället för "beräknas i kassan". Rabattkoder
  // anges i kassan och dras där. Samma valutaförbehåll som mätaren ovan.
  const frakt = fraktKr(subNum);
  const totalt = subNum + frakt;
  // Medlemspriset (E2): summorna räknade på servern med samma funktion som
  // kassan, bara när Wix har alla rader. Listpriset står aldrig bredvid [P8];
  // summorna byts, och nivån står under totalen. Frakten följer listpriset,
  // och fraktskyddet håller medlemmen över gränsen när listpriset är det.
  const radnyckel = items.map((li) => `${li._id ?? li.id ?? ""}:${li.quantity ?? 0}`).join("|");
  const medlem = useMedlemskorg(cart?._id || "", radnyckel, open && items.length > 0 && vantande.length === 0);
  return (
    <>
      <div className={`drawer-ov ${open ? "show" : ""}`} onClick={() => setOpen(false)} />
      <div ref={panelRef} className={`drawer ${open ? "show" : ""}`} role="dialog" aria-modal="true" aria-label="Varukorg" aria-hidden={!open} inert={!open}>
        <div className="drawer-head">
          <strong className="panel-rubrik">Varukorg {count > 0 ? <span className="panel-antal" aria-label={`${count} st`}>{count}</span> : null}</strong>
          <button className="panel-kryss" onClick={() => setOpen(false)} aria-label="Stäng"><Kryss /></button>
        </div>
        {fel && <p className="drawer-fel" role="alert">{fel}</p>}
        {harRader && (
          <div className="freeship">
            {remaining > 0 ? (
              <p>Du är <b>{Math.round(remaining)} kr</b> från fri frakt!</p>
            ) : (
              <p className="reached">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                Du har fri frakt!
              </p>
            )}
            <div className={`fsbar ${remaining === 0 ? "done" : ""}`}><span style={{ width: `${shipPct}%` }} /></div>
          </div>
        )}
        <div className="drawer-body" ref={kroppRef}>
          {!harRader ? (
            // Samma tomma läge som favoritlådan (.lada-tom i globals.css).
            <div className="lada-tom">
              <span className="lada-tom-ikon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                </svg>
              </span>
              {forskottLagd && !harRader ? (
                <>
                  <strong className="lada-tom-rubrik">Tack! Order {forskottLagd.nummer} är lagd</strong>
                  <p role="status">
                    Förskottsfakturan på {kronorText(forskottLagd.totalOre)} kommer med e-post inom några minuter. Vi
                    skickar varorna när betalningen har kommit in.
                  </p>
                </>
              ) : (
                <>
                  <strong className="lada-tom-rubrik">Din varukorg är tom</strong>
                  {/* Favoriterna har en egen låda sedan 2026-11-14 (hjärtat i
                      sidhuvudet). "Här samlar du dina favoritfynd" pekade på fel
                      låda. */}
                  <p>Det du lägger i varukorgen hamnar här.</p>
                </>
              )}
              <a className="lada-tom-knapp" href="/butik" onClick={() => setOpen(false)}>Upptäck sortimentet <span aria-hidden="true">→</span></a>
            </div>
          ) : (
            // EN lista: React parar bara ihop nycklar bland syskon i samma lista.
            // Med väntande rader i en egen lista byggdes raden om när Wix svarade
            // fast nyckeln var densamma (mätt på förhandsbygget 2026-11-07).
            [
              ...items.map((li) => {
                const img = liImageUrl(li.image);
                const name = li.productName?.original || li.productName || "Produkt";
                // Namnet och bilden leder till produktsidan. Utan känd adress
                // visas de som förut, utan länk.
                // En slug hör till sitt produkt-id, så en äldre karta är ofarlig.
                const lank = produktLankForRad(li, forslag.lankar);
                // Står kunden redan på sidan och alternativet räcker det att
                // stänga lådan. Annars laddas samma sida om och inget syns hända.
                const tillProdukt = (e: ReactMouseEvent<HTMLAnchorElement>) => {
                  const valtPaSidan = document.querySelector(".pdp[data-vald-variant]")?.getAttribute("data-vald-variant");
                  if (lank && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0 && arSammaSida(lank, window.location, valtPaSidan)) {
                    e.preventDefault();
                  }
                  setOpen(false);
                };
                // Valt alternativ med samma namn som på produktsidan
                // (visaValnamn): "Svart · 177 cm".
                const val = valdaAlternativ(li).map((v) => visaValnamn(v.varde)).filter(Boolean).join(" · ");
                // E3: företaget ser radens styckpris exkl. moms, märkt (E3-4).
                const fRad = medlem?.foretag?.rader.find((x) => x.id === li._id);
                // Varan fanns redan och läggs i igen: raden väntar med det nya
                // antalet i stället för att få en rad till.
                const extra = paRad.get(li._id) ?? 0;
                return (
                  <KorgRad
                    key={radNyckel(li)}
                    vantar={extra > 0}
                    bild={img ? tightFillUrl(img, 160, 160) : undefined}
                    namn={name}
                    val={val}
                    pris={fRad ? `${kronorText(fRad.pOreExMoms)} exkl. moms` : li.price?.formattedAmount || ""}
                    antal={(li.quantity || 0) + extra}
                    lank={lank ?? undefined}
                    tillProdukt={tillProdukt}
                    lasta={busy || tillKassan}
                    minska={() => updateQty(li._id, li.quantity - 1)}
                    oka={() => updateQty(li._id, li.quantity + 1)}
                    taBort={() => remove(li._id)}
                  />
                );
              }),
              // Varor som inte fanns i lådan, tills Wix svarat. Samma rad som
              // den bekräftade och samma nyckel som raden Wix skapar, så att
              // ingenting byts ut när svaret kommer.
              ...egna.map((v) => (
                <KorgRad
                  key={vantandeNyckel(v.nyckel)}
                  vantar
                  bild={v.bild}
                  namn={v.namn}
                  val={v.val || ""}
                  pris={v.prisNum ? formatPrice(v.prisNum) : ""}
                  antal={v.totalt}
                  lasta
                />
              )),
            ]
          )}
          <p className="sr-only" role="status">{antalVantande ? "Läggs i varukorgen …" : ""}</p>
          {harRader && recos.length > 0 && (
            <div className="cart-recos">
              <div className="cart-recos-head">Komplettera ditt köp</div>
              {recos.map((r) => (
                <a className="cart-reco" key={r.slug} href={`/produkt/${r.slug}`} onClick={() => setOpen(false)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {r.img ? <img className="cart-reco-img" src={tightFillUrl(r.img, 160, 160)} alt={r.name} width={48} height={48} decoding="async" /> : <span className="cart-reco-img" />}
                  <span className="cart-reco-info">
                    <span className="cart-reco-name"><NamnText text={r.name} /></span>
                    <span className="cart-reco-price">{r.price}</span>
                  </span>
                  <span className="cart-reco-arr" aria-hidden="true">→</span>
                </a>
              ))}
            </div>
          )}
        </div>
        {harRader && (
          <div className="drawer-foot">
            {/* Som premiumbutikernas kassor (granskningen 2026-10-09): frakten och
                det kunden betalar står före knappen. Delsumman visas bara när
                den skiljer sig från totalen. */}
            {medlem?.foretag ? (
              (() => {
                // E3: företagets summor exkl. moms, momsen och totalen som
                // kassan visar; ordertrappan och nästa steg (E3-7).
                const f = medlem.foretag;
                const fraktOre = Math.round(frakt * 100);
                const fraktEx = exklMoms(fraktOre, 25);
                const moms = medlem.summaPOre + fraktOre - (f.summaPOreExMoms + fraktEx);
                return (
                  <>
                    <dl className="drawer-sum">
                      <div><dt>Varor <small>exkl. moms</small></dt><dd>{kronorText(f.summaPOreExMoms)}</dd></div>
                      <div><dt>Frakt {frakt > 0 && <small>exkl. moms</small>}</dt><dd className={frakt === 0 ? "fri" : undefined}>{frakt === 0 ? "Fri frakt" : kronorText(fraktEx)}</dd></div>
                      <div><dt>Moms 25 %</dt><dd>{kronorText(moms)}</dd></div>
                      <div className="tot"><dt>Totalt <small>inkl. moms</small></dt><dd>{kronorText(medlem.summaPOre + fraktOre)}</dd></div>
                      <div className="drawer-medlem">
                        <dt>{f.namn}</dt>
                        <dd>
                          <span className="medlemspris-chip" data-niva={nivaNyckel(medlem.niva)}>
                            {f.kalla === "trappa" ? `Ordertrappan · ${medlem.procent} %` : f.kalla === "niva" ? `${medlem.niva} · ${medlem.procent} %` : "Företag"}
                          </span>
                        </dd>
                      </div>
                    </dl>
                    {f.nastaSteg && (
                      <p className="drawer-trappa">
                        Lägg till <b>{kronorText(f.nastaSteg.kvarOreExMoms)}</b> exkl. moms för {f.nastaSteg.procent} % på hela ordern.
                      </p>
                    )}
                    <p className="drawer-moms">Kassan visar priserna inklusive moms.</p>
                    {f.offert && cart?._id ? <OffertForfragan cartId={cart._id} /> : null}
                    {cart?._id ? (
                      <ForskottKnapp cartId={cart._id} onLagd={forskottKlar} />
                    ) : null}
                  </>
                );
              })()
            ) : (
            <dl className="drawer-sum">
              {frakt > 0 && (
                <div><dt>Delsumma</dt><dd>{medlem ? kronorText(medlem.summaPOre) : vantande.length || !subtotal ? formatPrice(subNum) : subtotal}</dd></div>
              )}
              <div><dt>Frakt</dt><dd className={frakt === 0 ? "fri" : undefined}>{frakt === 0 ? "Fri frakt" : formatPrice(frakt)}</dd></div>
              <div className="tot"><dt>Totalt <small>inkl. moms</small></dt><dd>{medlem ? kronorText(medlem.summaPOre + Math.round(frakt * 100)) : formatPrice(totalt)}</dd></div>
              {medlem && (
                <div className="drawer-medlem">
                  <dt>Ditt medlemspris</dt>
                  <dd><span className="medlemspris-chip" data-niva={nivaNyckel(medlem.niva)}>{medlem.niva} · {medlem.procent} %</span></dd>
                </div>
              )}
            </dl>
            )}
            <button className="buy" disabled={busy || tillKassan} aria-busy={tillKassan} onClick={checkout}>{tillKassan ? "Öppnar kassan …" : busy ? "Uppdaterar …" : "Till kassan →"}</button>
            <ul className="drawer-trygg">
              <li>
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M3 7h11v8H3zM14 10h4l3 3v2h-7z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                  <circle cx="7" cy="17" r="1.7" stroke="currentColor" strokeWidth="1.7" />
                  <circle cx="17.5" cy="17" r="1.7" stroke="currentColor" strokeWidth="1.7" />
                </svg>
                <span>Beräknad leverans <b>{levIntervall}</b></span>
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M9 14 4 9l5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>30 dagars öppet köp</span>
              </li>
            </ul>
            <PaymentMarks />
            {/* Sista mikro-trygghet före extern Wix-kassa: ingen ny EU-importtull
                (1 juli 2026) eftersom allt skickas inom EU. Text = single source
                of truth (lib/shipping.ts); länkar till garanti-sidan. */}
            <p className="drawer-eu">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 7.8 12 3.4 4 7.8v8.4l8 4.4 8-4.4V7.8zM4 7.8l8 4.4 8-4.4M12 12.2v8.4" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></svg>
              <a href="/eu-lager-garanti">{EU_STOCK_NOTE_SHORT}</a>
            </p>
          </div>
        )}
      </div>
    </>
  );
}
