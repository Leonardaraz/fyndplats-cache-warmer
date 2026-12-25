// Den danska kassans kopplingar: Stripe, Wix, orderraderna och mejlen. Bara på servern.
// Logiken står i flow.ts och är provad där.

import { K_DK } from "../samlingar";
import { betalsaetNavn, RESERVATION_DAGE } from "../betalsaet";
import { farskaInstallningar, farskRakning, fornyFund } from "../data";
import { minRabat } from "../konto-deps";
import { tillatelser } from "../lage";
import { sendLarm, sendOrdremejl } from "../mejl";
import { markeraAvsikt, stripeAnrop, StripeFel } from "../../kassa/stripe";
import { wixFetch, WixApiError } from "../../wix-client";
import { allaRader, andringar, hamta, infoga, patcha, taBort } from "../../wix-lager";
import { KILDE, WixAfvist, type Kassedeps, type Ordre, type Reservation } from "./flow";
import { betalkonfig } from "./stripe-felt";
import { laesWixOrdre, wixOrdreKrop, type RaaForsendelse } from "./wix-ordre";

// ─── Stripe ─────────────────────────────────────────────

interface Avsikt {
  id: string;
  status: string;
  amount: number;
  currency: string;
  client_secret: string;
  created: number;
  metadata: Record<string, string>;
  latest_charge:
    | null
    | string
    | { id: string; created: number; payment_method_details?: { type?: string; card?: { wallet?: { type?: string } | null; capture_before?: number | null } } };
}
const UDVID = { expand: ["latest_charge"] };
const pi = (id: string) => `/payment_intents/${encodeURIComponent(id)}`;

function reservation(a: Avsikt): Reservation {
  const c = a.latest_charge && typeof a.latest_charge === "object" ? a.latest_charge : null;
  const typ = c?.payment_method_details?.type;
  const frist = c?.payment_method_details?.card?.capture_before ?? (c && typ ? c.created + (RESERVATION_DAGE[typ] ?? 7) * 86_400 : null);
  return {
    id: a.id,
    status: a.status,
    beloebOre: a.amount,
    valuta: a.currency,
    kilde: a.metadata.kalla ?? null,
    ordre: a.metadata.ordre ?? null,
    clientSecret: a.client_secret,
    laddning: c?.id ?? (typeof a.latest_charge === "string" ? a.latest_charge : null),
    metode: betalsaetNavn(typ, c?.payment_method_details?.card?.wallet?.type),
    senestTraek: frist ? new Date(frist * 1000).toISOString() : null,
  };
}

async function hentBetaling(id: string): Promise<Reservation | null> {
  if (!/^pi_[A-Za-z0-9]+$/.test(id)) return null;
  try {
    return reservation(await stripeAnrop<Avsikt>("GET", pi(id), UDVID));
  } catch (e) {
    if (e instanceof StripeFel && e.status === 404) return null;
    throw e;
  }
}

// ─── Wix ────────────────────────────────────────────────

const ordresti = (id: string) => `/ecom/v1/orders/${encodeURIComponent(id)}`;

async function wixHent(id: string) {
  try {
    const { order } = await wixFetch<{ order?: Parameters<typeof laesWixOrdre>[0] }>({ path: ordresti(id) });
    const f = await wixFetch<{ orderWithFulfillments?: { fulfillments?: RaaForsendelse[] } }>({ path: `/ecom/v1/fulfillments/orders/${encodeURIComponent(id)}` });
    return laesWixOrdre(order, f?.orderWithFulfillments?.fulfillments ?? []);
  } catch (e) {
    if (e instanceof WixApiError && e.status === 404) return null;
    throw e;
  }
}

async function wixOpret(o: Ordre): Promise<{ id: string; nummer: string }> {
  try {
    const { order } = await wixFetch<{ order?: { id?: string; number?: string | number } }>({ method: "POST", path: "/ecom/v1/orders", body: wixOrdreKrop(o) });
    if (!order?.id) throw new Error("Wix gav ingen order");
    return { id: order.id, nummer: String(order.number ?? "") };
  } catch (e) {
    // 4xx: ordern skapades inte. 5xx och nätfel säger ingenting om det.
    if (e instanceof WixApiError && e.status >= 400 && e.status < 500) throw new WixAfvist(e.status, e.bodyText.slice(0, 300));
    throw e;
  }
}

/** Letar bland de senaste ordrarna: Wix går inte att fråga på vårt eget ordernummer. */
async function wixFind(ordre: string): Promise<{ id: string; nummer: string } | null> {
  const { orders } = await wixFetch<{ orders?: { id: string; number?: string | number; channelInfo?: { externalOrderId?: string } }[] }>({
    method: "POST",
    path: "/ecom/v1/orders/search",
    body: { search: { sort: [{ fieldName: "createdDate", order: "DESC" }], cursorPaging: { limit: 100 } } },
  });
  const o = (orders ?? []).find((x) => x.channelInfo?.externalOrderId === ordre);
  return o ? { id: o.id, nummer: String(o.number ?? "") } : null;
}

/** Som en offlinebetalning med Stripes id: då går en återbetalning att göra i Wix (lib/kassa/wix-kassa.ts). */
async function wixBetalt(id: string, o: Ordre, ore: number, laddning: string): Promise<void> {
  // Betalningen får orderns Wix-id: speglingen av återbetalningar känner igen den (job.ts).
  if (o.betaling) await markeraAvsikt(o.betaling, id);
  const sti = `/ecom/v1/payments/orders/${encodeURIComponent(id)}`;
  const { orderTransactions } = await wixFetch<{ orderTransactions?: { payments?: { regularPaymentDetails?: { providerTransactionId?: string } }[] } }>({ path: sti });
  if ((orderTransactions?.payments ?? []).some((p) => p.regularPaymentDetails?.providerTransactionId === laddning)) return;
  const navn = o.metode ?? "Stripe";
  await wixFetch({
    method: "POST",
    path: `${sti}/add-payment`,
    body: {
      payments: [
        {
          createdDate: new Date().toISOString(),
          amount: { amount: (ore / 100).toFixed(2) },
          status: "APPROVED",
          refundDisabled: false,
          regularPaymentDetails: { providerTransactionId: laddning, offlinePayment: true, paymentMethodName: { buyerLanguageName: navn, siteLanguageName: navn } },
        },
      ],
    },
  });
}

// ─── Orderraderna och kraven ────────────────────────────

/** Orderraden som JSON-fält i lagret: Wix sparar objekt och listor som de är. */
const somOrdre = (rad: Record<string, unknown> | null): Ordre | null => (rad ? (rad as unknown as Ordre) : null);

export const kassedeps: Kassedeps = {
  nu: () => new Date(),
  kop: async () => {
    const i = await farskaInstallningar();
    return { kop: tillatelser(i.lage).kop, leveranstid: i.leveranstid, returdage: i.returdage };
  },
  raekning: async (rader) => farskRakning(rader, await minRabat()),

  opret: async (o) => (await infoga(K_DK.ordrer, o._id, { ...o })) === "skapad",
  hent: async (id) => (/^DK[2-9A-Z]{6}$/.test(id) ? somOrdre(await hamta(K_DK.ordrer, id)) : null),
  skift: async (id, fra, felter) => (await patcha(K_DK.ordrer, id, andringar({ ...felter }), { status: fra })).utfall === "applied",
  ret: async (id, felter) => void (await patcha(K_DK.ordrer, id, andringar({ ...felter }))),
  krav: async (n) => (await infoga(K_DK.krav, n, { tid: new Date().toISOString() })) === "skapad",
  kravAlder: async (n) => {
    const r = await hamta(K_DK.krav, n);
    return r ? Date.now() - Date.parse(String(r.tid)) : null;
  },
  slipKrav: async (n) => void (await taBort(K_DK.krav, n)),
  aabne: async () => (await allaRader(K_DK.ordrer, { filter: { status: { $in: ["paabegyndt", "reserveret"] } }, sort: [{ fieldName: "oprettet", order: "ASC" }] })) as unknown as Ordre[],

  // ☠️ Aldrig `shipping` här: sätts den med den hemliga nyckeln kan webbläsaren inte
  // bekräfta betalningen (lib/kassa/flode.ts, avsiktParametrar).
  skabBetaling: async (o) => {
    const konfig = betalkonfig(process.env.STRIPE_PMC);
    return reservation(
      await stripeAnrop<Avsikt>(
        "POST",
        "/payment_intents",
        {
          amount: o.sumOre,
          currency: "dkk",
          capture_method: "manual",
          automatic_payment_methods: { enabled: true },
          ...(konfig ? { payment_method_configuration: konfig } : {}),
          description: `Fyndplats, ordre ${o._id}`,
          metadata: { kalla: KILDE, ordre: o._id },
          ...UDVID,
        },
        `fp-dk-${o._id}`,
      ),
    );
  },
  retBetaling: async (id, o) => reservation(await stripeAnrop<Avsikt>("POST", pi(id), { amount: o.sumOre, ...UDVID })),
  hentBetaling,
  traek: async (id, ore) => reservation(await stripeAnrop<Avsikt>("POST", `${pi(id)}/capture`, { amount_to_capture: ore, ...UDVID }, `fp-dk-traek-${id}`)),
  ophaev: async (id) => {
    try {
      await stripeAnrop("POST", `${pi(id)}/cancel`, {}, `fp-dk-ophaev-${id}`);
    } catch (e) {
      // Redan släppt, eller redan dragen: nästa läsning ser vilket.
      if (!(e instanceof StripeFel && e.kod === "payment_intent_unexpected_state")) throw e;
    }
  },

  wixOpret,
  wixFind,
  wixHent,
  wixBetalt,
  mejl: sendOrdremejl,
  fundSolgt: async (linjer) => {
    const solgt = new Date().toISOString();
    // Den første, der købte, gælder: et fund, der allerede er solgt, røres ikke.
    for (const l of linjer) await patcha(K_DK.fund, l.fund!, andringar({ solgt, solgtTrin: l.fundTrin ?? 0 }), { solgt: { $exists: false } });
    fornyFund(linjer.map((l) => l.adresse));
  },
  larm: async (noegle, tekst) => sendLarm(LARM[noegle.split(":")[0]] ?? "en order behöver ses över", tekst, noegle),
  logg: (rad) => console.warn(rad),
};

const LARM: Record<string, string> = {
  beloeb: "fel belopp hos Stripe",
  vaek: "en order saknas",
  udloebet: "en reservation har gått ut",
  hoejere: "ordern är högre än reservationen",
  traek: "pengarna kunde inte dras",
  ikke_i_wix: "en order ligger inte i Wix",
  dag5: "en order har inte skickats på fem dagar",
  dag6: "en reservation går snart ut",
};
