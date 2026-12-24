// Bara Wix får skicka ordermeddelanden.
//
// Avsändaren bevisas på ett av två sätt: Wix signatur, eller att ordern finns i
// Wix under sitt långa id. Proven skickar både äkta och obekräftade meddelanden
// till den riktiga rutten och räknar varje anrop ut: till Wix, mejltjänsten och
// motorn.
// Run: node --test --experimental-strip-types lib/wix-webhook.test.ts
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import "./prov-tsx.mjs";
import { DELIVERY_TIME } from "./shipping.ts";

const wixNyckel = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const framling = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });

Object.assign(process.env, {
  WIX_WEBHOOK_PUBLIC_KEY: wixNyckel.publicKey.export({ type: "spki", format: "pem" }),
  // Den gamla strömbrytaren (borta 2026-12-23) ska inte ha någon verkan.
  WIX_WEBHOOK_ALLOW_UNVERIFIED: "true",
  RESEND_API_KEY: "re_prov",
  WIX_API_KEY: "prov",
  WIX_SITE_ID: "prov",
});

const RIKTIG = "11111111-2222-4333-8444-555555555555";
const PAHITTAD = "99999999-2222-4333-8444-555555555555";
const DANSK = "22222222-2222-4333-8444-555555555555";
const ORDERNUMMER = "10000";
const order = (id: string, email: string) => ({
  id,
  number: ORDERNUMMER,
  createdDate: "2026-12-23T10:00:00Z",
  buyerInfo: { email },
  billingInfo: { contactDetails: { firstName: "Test" } },
  lineItems: [{ productName: { original: "Provvara" }, quantity: 1, price: { amount: "100" }, totalPriceAfterTax: { amount: "100" } }],
  priceSummary: { subtotal: { amount: "100" }, shipping: { amount: "0" }, total: { amount: "100" } },
});

let ut: { url: string; body: string }[] = [];
globalThis.fetch = (async (in_: string | URL | Request, init?: RequestInit) => {
  const url = String(in_ instanceof Request ? in_.url : in_);
  ut.push({ url, body: String(init?.body ?? "") });
  if (url.endsWith("/ecom/v1/orders/search")) return Response.json({ orders: [{ id: RIKTIG }] });
  if (url.includes("/ecom/v1/orders/")) {
    if (url.endsWith(DANSK)) return Response.json({ order: { ...order(DANSK, "kunde@example.com"), currency: "DKK" } });
    return url.endsWith(RIKTIG) ? Response.json({ order: order(RIKTIG, "kund@example.com") }) : new Response("{}", { status: 404 });
  }
  return Response.json(url.includes("api.resend.com") ? { id: "mejl" } : {});
}) as typeof fetch;

const { GET, POST } = await import("../app/api/wix-webhook/route.ts");

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
function jwt(innehall: unknown, nyckel: crypto.KeyObject): string {
  const data = `${b64({ alg: "RS256" })}.${b64(innehall)}`;
  return `${data}.${crypto.sign("RSA-SHA256", Buffer.from(data), nyckel).toString("base64url")}`;
}
const skicka = (body: string) =>
  POST(new Request("https://www.fyndplats.se/api/wix-webhook", { method: "POST", body }) as Parameters<typeof POST>[0]);

const nyOrder = (id: string, email: string) => ({
  id: "handelse-1", entityFqdn: "wix.ecom.v1.order", slug: "approved", entityId: id,
  actionEvent: { body: { order: order(id, email) } },
});
const overgiven = {
  entityFqdn: "wix.ecom.v1.abandoned_checkout", slug: "created", entityId: PAHITTAD,
  createdEvent: { entity: { id: PAHITTAD, buyerInfo: { email: "offer@example.com" }, checkoutUrl: "https://example.com/lura", lineItems: [] } },
};

beforeEach(() => { ut = []; });

describe("☠️ ett meddelande som inte kommer från Wix", () => {
  it("utan signatur: nekas, och ingenting skickas någonstans", async () => {
    const svar = await skicka(JSON.stringify(nyOrder(PAHITTAD, "offer@example.com")));
    assert.equal(svar.status, 401);
    assert.deepEqual(ut, []);
  });

  it("med påhittad signatur och ett ordernummer som inte finns: frågan går till Wix, inget mer", async () => {
    const svar = await skicka(jwt(nyOrder(PAHITTAD, "offer@example.com"), framling.privateKey));
    assert.equal(svar.status, 401);
    assert.deepEqual(ut.map((u) => u.url), [`https://www.wixapis.com/ecom/v1/orders/${PAHITTAD}`]);
  });

  it("om en övergiven varukorg eller något okänt: kvitteras men sparas inte, så inget mejl går ut", async () => {
    for (const m of [overgiven, { entityFqdn: "wix.nagot", slug: "nytt", entityId: PAHITTAD }]) {
      const svar = await skicka(jwt(m, framling.privateKey));
      // 200 och inte 401: annars skickar Wix om sina egna meddelanden i dygn.
      // De riktiga korgarna hämtar /api/cron/abandoned-checkout-poller från Wix.
      assert.equal(svar.status, 200);
      assert.deepEqual(await svar.json(), { received: true, handled: false });
      assert.deepEqual(ut, []);
    }
  });

  it("med det läsbara ordernumret: nekas, för numren kommer i följd", async () => {
    const gissat = [
      { entityFqdn: "wix.ecom.v1.order", slug: "canceled", entityId: ORDERNUMMER, actionEvent: { body: { order: {} } } },
      { entityFqdn: "wix.ecom.v1.fulfillments", slug: "updated", entityId: PAHITTAD, updatedEvent: { currentEntity: { orderId: ORDERNUMMER, fulfillments: [] } } },
      { entityFqdn: "wix.ecom.v1.order_transactions", slug: "refund_completed", entityId: PAHITTAD, updatedEvent: { currentEntity: { orderId: ORDERNUMMER, refund: {} } } },
    ];
    for (const m of gissat) {
      const svar = await skicka(jwt(m, framling.privateKey));
      assert.equal(svar.status, 401, m.entityFqdn);
      assert.deepEqual(ut, [], m.entityFqdn);
    }
  });

  it("får inte veta hur meddelanden godkänns", async () => {
    const svar = await (await GET()).json();
    assert.equal(svar.status, "ok");
    assert.equal("allowUnverified" in svar, false);
  });
});

describe("ett riktigt meddelande från Wix fungerar som förut", () => {
  const mejl = () => ut.filter((u) => u.url.includes("api.resend.com")).map((u) => JSON.parse(u.body));

  it("ordern finns i Wix: bekräftelsen går till adressen i Wix, med villkoren och blanketten", async () => {
    const svar = await skicka(jwt(nyOrder(RIKTIG, "framling@example.com"), framling.privateKey));
    assert.equal(svar.status, 200);
    const [m, ...fler] = mejl();
    assert.equal(fler.length, 0);
    assert.equal(m.to, "kund@example.com");
    assert.deepEqual(m.attachments.map((a: { filename: string }) => a.filename), ["Kopvillkor-Fyndplats.pdf", "Angerblankett-Fyndplats.pdf"]);
    for (const a of m.attachments) assert.equal(Buffer.from(a.content, "base64").subarray(0, 5).toString(), "%PDF-");
    assert.match(m.html, /Köpvillkoren och ångerblanketten ligger som pdf i det här mejlet/);
  });

  it("mejlet säger samma leveranstid som resten av butiken", async () => {
    await skicka(jwt(nyOrder(RIKTIG, "kund@example.com"), framling.privateKey));
    const text = mejl()[0].html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    assert.ok(text.includes(`Beräknad leverans ${DELIVERY_TIME}`), "leveranstiden saknas i mejlet");
  });

  it("☠️ motorn får ordern ur Wix, inte raderna i meddelandet", async () => {
    const m = nyOrder(RIKTIG, "kund@example.com");
    m.actionEvent.body.order.lineItems.push({ ...m.actionEvent.body.order.lineItems[0], productName: { original: "Rad som inte finns i Wix" } });
    await skicka(jwt(m, framling.privateKey));
    const [till] = ut.filter((u) => u.url.endsWith("/api/wix-order")).map((u) => JSON.parse(u.body));
    assert.deepEqual(till, {
      id: "handelse-1", entityFqdn: "wix.ecom.v1.order", slug: "approved", entityId: RIKTIG,
      actionEvent: { body: { order: order(RIKTIG, "kund@example.com") } },
    });
  });

  it("rätt signatur: meddelandet tas emot utan fråga till Wix", async () => {
    const svar = await skicka(jwt(overgiven, wixNyckel.privateKey));
    assert.equal(svar.status, 200);
    assert.ok((await svar.json()).abandonedCart);
    assert.ok(!ut.some((u) => u.url.includes("/ecom/v1/orders/")));
  });
});

// Ordrar från alla butiker ligger i samma Wix-sajt, och Wix skickar alla hit. Motorn
// ska ha dem, för varan ska beställas. Mejlen, notiserna, statistiken och
// återbetalningarna här är svenska och får inte röra en dansk kunds order.
describe("☠️ en order från ett annat land", () => {
  const dansk = { ...order(DANSK, "kunde@example.com"), currency: "DKK" };
  const orderhandelse = (slug: string) => ({
    id: `handelse-${slug}`, entityFqdn: "wix.ecom.v1.order", slug, entityId: DANSK, actionEvent: { body: { order: dansk } },
  });
  const handelser = {
    ny: orderhandelse("approved"),
    avbruten: orderhandelse("canceled"),
    skickad: orderhandelse("fulfilled"),
    sandning: {
      id: "handelse-sandning", entityFqdn: "wix.ecom.v1.fulfillments", slug: "updated", entityId: DANSK,
      updatedEvent: { currentEntity: { orderId: DANSK, fulfillments: [{ id: "f1", trackingInfo: { trackingNumber: "PROV0000000001", shippingProvider: "GLS" } }] } },
    },
    aterbetalning: {
      id: "handelse-aterbetalning", entityFqdn: "wix.ecom.v1.order_transactions", slug: "refund_completed", entityId: DANSK,
      updatedEvent: { currentEntity: { orderId: DANSK, refund: { id: "r1", summary: { refunded: { amount: "100" } } } } },
    },
  };

  for (const [namn, handelse] of Object.entries(handelser)) {
    for (const [satt, nyckel] of [["orderuppslaget", framling], ["signaturen", wixNyckel]] as const) {
      it(`${namn}, bekräftad med ${satt}: inget mejl och ingen skrivning, men motorn får den`, async () => {
        const svar = await skicka(jwt(handelse, nyckel.privateKey));
        assert.equal(svar.status, 200);
        await new Promise((r) => setTimeout(r, 5));
        const motorn = ut.filter((u) => u.url.endsWith("/api/wix-order"));
        const ovrigt = ut.filter((u) => !u.url.endsWith("/api/wix-order") && u.url !== `https://www.wixapis.com/ecom/v1/orders/${DANSK}`);
        assert.deepEqual(ovrigt, []);
        // Sändningarna skapar motorn själv, så dem får den aldrig tillbaka.
        assert.equal(motorn.length, namn === "sandning" ? 0 : 1);
        assert.equal((await svar.json()).handled, false);
      });
    }
  }
});
