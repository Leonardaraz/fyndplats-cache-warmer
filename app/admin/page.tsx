// /admin: översikten. Omgjord 2026-12-15 (Leonard: inte snygg, inte
// strukturerad och väldigt långsam).
//
// ☠️ LÄS INTE ALLA MAPPNINGAR HÄR. Sidan läste förut alla ~20 500 rader i
// FyndplatsMappings vid varje visning, för en lönsamhetstabell och köns antal:
// 42 anrop i rad, 28,6 MB och 19,3 sekunder (mätt 2026-12-15). Tabellen är
// borttagen (Leonard 2026-12-15), och kön räknas av Wix på 0,26 sekunder.
//
// Tre läsningar, parallellt: orderuppgifterna (en sida, ~470 rader, 0,4 s), de
// senaste händelserna och köns antal. Går en av dem inte att läsa visas resten
// ändå, med ett besked där den saknas.

import { getStore } from "@/lib/store/factory";
import type { AuditEntry } from "@/lib/store";
import type { FulfillmentTask, TaskStatus } from "@/lib/orders/types";
import { adressLage, delaUppTasks, svenskTid, vantetid, type OrderOversikt } from "@/lib/admin/oversikt";
import { markTaskOrderedAction } from "./actions";
import { SupplierOverrideClient } from "./supplier-override-client";
import { PlaceOrderButton } from "./place-order-button";
import { EditAddressClient } from "./edit-address-client";
import { TaskRecoveryClient } from "./task-recovery-client";
import { TaskCloseClient } from "./task-close-client";
import { PriceCheckClient } from "./price-check-client";
import { FreightCheckClient } from "./freight-check-client";
import { LinkAeOrderClient } from "./link-ae-order-client";

export const dynamic = "force-dynamic";

/** Variablernas NAMN och om de finns, aldrig deras värden. */
const INSTALLNINGAR = [
  { key: "WIX_API_TOKEN", label: "Wix-token" },
  { key: "WIX_SITE_ID", label: "Wix site-ID" },
  { key: "EXTENSION_API_TOKEN", label: "Tilläggets token" },
  { key: "ANTHROPIC_API_KEY", label: "Claude" },
] as const;

const STATUS_TEXT: Record<TaskStatus, string> = {
  pending: "väntar",
  pending_payment: "väntar på betalning",
  ordered: "beställd",
  shipped: "skickad",
  cancelled: "avbruten",
};

type Verktyg = { href: string; titel: string; text: string; antal?: number | null };

function verktygsgrupper(koAntal: number | null): { titel: string; verktyg: Verktyg[] }[] {
  return [
    {
      titel: "Produkter",
      verktyg: [
        { href: "/admin/queue", titel: "Granskningskö", text: "Nyimporterade utkast att granska och publicera.", antal: koAntal },
        { href: "/admin/discover", titel: "Upptäck", text: "Sök och importera varor från AliExpress EU-lager." },
        { href: "/admin/bulk-import", titel: "Bulk-import (CSV)", text: "Många AliExpress-varor på en gång. De landar i kön som dolda utkast." },
        { href: "/admin/mappings", titel: "AliExpress-mappning", text: "Koppla befintliga Wix-produkter till sin AliExpress-källa." },
        { href: "/admin/source-lookup", titel: "Hitta leverantörskällan", text: "Wix-id, slug eller produktadress ger leverantör, artikelnummer och länk inför en handlagd order." },
        { href: "/admin/variant-translations", titel: "Variantöversättningar", text: "Stickprov på de AI-översatta variantnamnen." },
      ],
    },
    {
      titel: "Priser",
      verktyg: [
        { href: "/admin/pricing", titel: "Prissättningsregler", text: "Påslag, intervall och avrundning vid import, med förhandsgranskning." },
        { href: "/admin/margins", titel: "Marginaler", text: "Katalogens marginal i band, och var mest pengar ligger." },
        { href: "/admin/profitability", titel: "Lönsamhet för sålda varor", text: "Intäkt, inköp och marginal per vara de senaste 90 dagarna, med CSV." },
      ],
    },
    {
      titel: "Kunder",
      verktyg: [
        { href: "/admin/medlemmar", titel: "Medlemmar", text: "Sök på e-post eller ordernummer, se nivå och orderliggare." },
        { href: "/admin/restock-list", titel: "Restock-bevakare", text: "Kunder som väntar på ett mejl när en vara är tillbaka." },
        { href: "/admin/reviews", titel: "Recensioner", text: "Visa eller dölj de importerade recensionerna." },
      ],
    },
    {
      titel: "Drift",
      verktyg: [
        { href: "/admin/sync-alerts", titel: "Sync-larm", text: "Prishöjningar och ändringar att besluta om, lagerläget och historiken." },
        { href: "/admin/llm-usage", titel: "AI-användning", text: "Anrop, kostnad och budget för Claude och Gemini." },
        { href: "/admin/seo", titel: "SEO-migration", text: "Omdirigeringar, sitemap och SEO-granskning." },
      ],
    },
  ];
}

function tal(n: number | null | undefined): string {
  return typeof n === "number" ? n.toLocaleString("sv-SE") : "–";
}

function antalOrd(n: number, ett: string, flera: string): string {
  return `${tal(n)} ${n === 1 ? ett : flera}`;
}

export default async function AdminPage() {
  const nu = new Date();
  const store = getStore();
  const [tasksRes, handelserRes, koRes] = await Promise.allSettled([
    store.listTasks(),
    store.listAudit(15),
    store.countPendingReview(),
  ]);
  for (const [namn, r] of [["tasks", tasksRes], ["händelser", handelserRes], ["kön", koRes]] as const) {
    if (r.status === "rejected") {
      console.error(`[admin] ${namn} gick inte att läsa:`, r.reason instanceof Error ? r.reason.message : r.reason);
    }
  }
  const oversikt = tasksRes.status === "fulfilled" ? delaUppTasks(tasksRes.value) : null;
  const handelser = handelserRes.status === "fulfilled" ? handelserRes.value : null;
  const koAntal = koRes.status === "fulfilled" ? koRes.value : null;
  const saknas = INSTALLNINGAR.filter((i) => !process.env[i.key]);
  const dryRun = process.env.DRY_RUN === "1";

  return (
    <main className="adm-page">
      <div className="adm-head">
        <div>
          <h1>Översikt</h1>
          <p className="adm-sub">Ordrar som väntar på dig, och vägen till verktygen.</p>
        </div>
        <div className="adm-chips">
          {dryRun ? <span className="adm-chip adm-chip--warn">Testläge: inga skrivningar mot Wix</span> : null}
          {saknas.length > 0 ? (
            <span className="adm-chip adm-chip--bad">Saknas: {saknas.map((s) => s.label).join(", ")}</span>
          ) : (
            <span className="adm-chip adm-chip--ok">Inställningarna finns</span>
          )}
        </div>
      </div>

      {oversikt === null ? (
        <div className="adm-alert" role="alert">
          Orderuppgifterna gick inte att läsa från Wix just nu. Ladda om sidan om en stund.
        </div>
      ) : null}

      <Siffror oversikt={oversikt} koAntal={koAntal} />

      {oversikt ? <Ordrar oversikt={oversikt} nu={nu} /> : null}

      <section id="verktyg" className="adm-section">
        <div className="adm-section__head">
          <h2>Verktyg</h2>
        </div>
        <div className="adm-groups">
          {verktygsgrupper(koAntal).map((g) => (
            <div key={g.titel} className="adm-group">
              <h3>{g.titel}</h3>
              <ul>
                {g.verktyg.map((v) => (
                  <li key={v.href}>
                    <a className="adm-tool" href={v.href}>
                      <span className="adm-tool__t">
                        {v.titel}
                        {typeof v.antal === "number" && v.antal > 0 ? <span className="adm-tool__badge">{tal(v.antal)}</span> : null}
                      </span>
                      <span className="adm-tool__d">{v.text}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <Handelser handelser={handelser} />

      <p className="adm-foot">Hämtad {svenskTid(nu.toISOString())}. Ladda om sidan för att se det senaste.</p>
    </main>
  );
}

function Siffror({ oversikt: o, koAntal }: { oversikt: OrderOversikt | null; koAntal: number | null }) {
  const kort: { id: string; href: string; text: string; n: number | null; ton: "bad" | "act" | "lugn" }[] = [
    { id: "granskning", href: "#granskning", text: "Kräver granskning", n: o?.granskning.length ?? null, ton: "bad" },
    { id: "bestalla", href: "#bestalla", text: "Att beställa", n: o?.attBestalla.length ?? null, ton: "act" },
    { id: "betalning", href: "#betalning", text: "Väntar på betalning", n: o?.vantarBetalning.length ?? null, ton: "act" },
    { id: "ae-nummer", href: "#ae-nummer", text: "Saknar AliExpress-nummer", n: o?.saknarAeNummer.length ?? null, ton: "act" },
    { id: "sparning", href: "#sparning", text: "Väntar på spårning", n: o?.vantarSparning.length ?? null, ton: "lugn" },
    { id: "ko", href: "/admin/queue", text: "Utkast i granskningskön", n: koAntal, ton: "lugn" },
  ];
  return (
    <>
      <section className="adm-stats" aria-label="Läget just nu">
        {kort.map((k) => {
          const klass = [
            "adm-stat",
            k.n === 0 ? "adm-stat--zero" : "",
            k.n && k.ton === "bad" ? "adm-stat--bad" : "",
            k.n && k.ton === "act" ? "adm-stat--act" : "",
          ]
            .filter(Boolean)
            .join(" ");
          const inne = (
            <>
              <span className="adm-stat__n">{tal(k.n)}</span>
              <span className="adm-stat__l">{k.text}</span>
            </>
          );
          // En nolla leder ingenstans: avsnittet ritas bara när det har något.
          return k.n ? (
            <a key={k.id} className={klass} href={k.href}>
              {inne}
            </a>
          ) : (
            <div key={k.id} className={klass}>
              {inne}
            </div>
          );
        })}
      </section>
      {o ? (
        <p className="adm-total">
          Totalt {antalOrd(o.totalt, "orderrad", "orderrader")}, varav {antalOrd(o.antal.shipped, "skickad", "skickade")} och{" "}
          {antalOrd(o.antal.cancelled, "avbruten", "avbrutna")}.
        </p>
      ) : null}
    </>
  );
}

function OrderHuvud({ t, nu }: { t: FulfillmentTask; nu: Date }) {
  const v = vantetid(t.createdAt, nu);
  return (
    <div className="adm-order__head">
      <span className="adm-order__nr">#{t.orderNumber}</span>
      <span className="adm-order__name">{t.productName}</span>
      <span className="adm-order__qty">× {t.quantity}</span>
      {v.text ? (
        <span className={v.gammal ? "adm-order__age adm-order__age--old" : "adm-order__age"} title={svenskTid(t.createdAt)}>
          {v.text}
        </span>
      ) : null}
    </div>
  );
}

function Rad({ etikett, children }: { etikett: string; children: React.ReactNode }) {
  return (
    <div className="adm-row">
      <span className="adm-row__label">{etikett}</span>
      <div>{children}</div>
    </div>
  );
}

function Avsnitt({
  id,
  titel,
  antal,
  not,
  ton,
  children,
}: {
  id: string;
  titel: string;
  antal: number;
  not?: React.ReactNode;
  ton?: "bad";
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={ton === "bad" ? "adm-section adm-section--bad" : "adm-section"}>
      <div className="adm-section__head">
        <h2>{titel}</h2>
        <span className="adm-count">{tal(antal)}</span>
      </div>
      {not ? <p className="adm-note">{not}</p> : null}
      {children}
    </section>
  );
}

function Leverans({ t }: { t: FulfillmentTask }) {
  const a = adressLage(t.shippingAddress);
  return (
    <>
      {a.komplett ? (
        <div className="adm-addr">
          {a.delar.join(", ")}
          {a.lanHarlett ? <small> (länet härlett ur postnumret)</small> : null}
        </div>
      ) : (
        <div className="adm-addr adm-addr--warn">
          ⚠️ Ofullständig adress{a.delar.length > 0 ? `: ${a.delar.join(", ")}` : ""}.
          {t.shippingAddress && !a.lan ? " Län eller region saknas, och AliExpress kräver det." : ""} Komplettera med{" "}
          <b>Ändra adress</b> innan du lägger ordern.
        </div>
      )}
      <EditAddressClient taskId={t.taskId} address={t.shippingAddress} />
    </>
  );
}

function Ordrar({ oversikt: o, nu }: { oversikt: OrderOversikt; nu: Date }) {
  return (
    <>
      {o.granskning.length > 0 ? (
        <Avsnitt
          id="granskning"
          titel="Kräver granskning"
          antal={o.granskning.length}
          ton="bad"
          not="En annullering eller återbetalning kom in kring orderläggningen, eller så är orderutfallet osäkert. De här skickas inte automatiskt. Finns ett AliExpress-ordernummer: avbeställ ordern på AliExpress och återbetala kunden. Annars kan uppgiften avbrytas."
        >
          <ul className="adm-orders">
            {o.granskning.map((t) => (
              <li key={t.taskId} className="adm-order">
                <OrderHuvud t={t} nu={nu} />
                <div className="adm-order__flags">
                  <span className="adm-tag">Status: {STATUS_TEXT[t.status] ?? t.status}</span>
                  {t.refundFlagged ? <span className="adm-tag adm-tag--bad">Återbetalning registrerad</span> : null}
                  {t.cancelMidOrder ? <span className="adm-tag adm-tag--bad">Annullerad under orderläggningen</span> : null}
                  {t.orderUncertain ? <span className="adm-tag adm-tag--bad">Osäkert orderutfall</span> : null}
                  {t.aliexpressOrderId ? (
                    <span className="adm-tag">
                      AliExpress-order <code>{t.aliexpressOrderId}</code>: avbeställ för hand
                    </span>
                  ) : null}
                </div>
                <Rad etikett="Åtgärd">
                  <div className="adm-tools">
                    <TaskRecoveryClient taskId={t.taskId} hasAeOrder={Boolean(t.aliexpressOrderId)} />
                    <TaskCloseClient taskId={t.taskId} hasAeOrder={Boolean(t.aliexpressOrderId)} />
                  </div>
                </Rad>
              </li>
            ))}
          </ul>
        </Avsnitt>
      ) : null}

      <Avsnitt
        id="bestalla"
        titel="Att beställa"
        antal={o.attBestalla.length}
        not={
          o.attBestalla.length > 0
            ? "Jämför priset innan du lägger ordern. API:t får aldrig kampanjpriser eller kuponger: är produktsidan billigare, beställ där och koppla ordernumret."
            : undefined
        }
      >
        {o.attBestalla.length > 0 ? (
          <ul className="adm-orders">
            {o.attBestalla.map((t) => (
              <li key={t.taskId} className="adm-order">
                <OrderHuvud t={t} nu={nu} />
                {Object.keys(t.variantChoices ?? {}).length > 0 || t.sku ? (
                  <div className="adm-tags">
                    {Object.entries(t.variantChoices ?? {}).map(([k, v]) => (
                      <span key={k} className="adm-tag">
                        {k}: {v}
                      </span>
                    ))}
                    {t.sku ? (
                      <span className="adm-tag">
                        SKU <code>{t.sku}</code>
                      </span>
                    ) : null}
                  </div>
                ) : null}
                <Rad etikett="Leverans">
                  <Leverans t={t} />
                </Rad>
                <Rad etikett="Kontrollera">
                  <div className="adm-tools">
                    <PriceCheckClient taskId={t.taskId} />
                    <FreightCheckClient taskId={t.taskId} />
                  </div>
                </Rad>
                <Rad etikett="Beställ">
                  <div className="adm-tools">
                    <PlaceOrderButton taskId={t.taskId} />
                    <SupplierOverrideClient
                      taskId={t.taskId}
                      variantChoices={t.variantChoices}
                      override={
                        t.overriddenSupplierProductId
                          ? {
                              productId: t.overriddenSupplierProductId,
                              skuId: t.overriddenSupplierVariantId,
                              label: t.overriddenSupplierLabel,
                            }
                          : undefined
                      }
                    />
                    <LinkAeOrderClient taskId={t.taskId} />
                    <TaskCloseClient taskId={t.taskId} />
                  </div>
                </Rad>
              </li>
            ))}
          </ul>
        ) : (
          <p className="adm-empty">Inga ordrar att beställa just nu.</p>
        )}
      </Avsnitt>

      {o.vantarBetalning.length > 0 ? (
        <Avsnitt
          id="betalning"
          titel="Väntar på betalning hos AliExpress"
          antal={o.vantarBetalning.length}
          not="Ordern är lagd men inte betald. Betala på AliExpress och tryck sedan Markera som lagd. Då hämtar cronen spårningsnumret själv. Annars fastnar ordern, och kunden får aldrig sitt paket."
        >
          <ul className="adm-orders">
            {o.vantarBetalning.map((t) => (
              <li key={t.taskId} className="adm-order">
                <OrderHuvud t={t} nu={nu} />
                {t.aliexpressOrderId ? (
                  <div className="adm-tags">
                    <span className="adm-tag">
                      AliExpress-order <code>{t.aliexpressOrderId}</code>
                    </span>
                  </div>
                ) : null}
                <Rad etikett="Åtgärd">
                  <div className="adm-tools">
                    {t.paymentUrl?.startsWith("https://") ? (
                      <a className="adm-link-ext" href={t.paymentUrl} target="_blank" rel="noopener noreferrer">
                        Betala på AliExpress ↗
                      </a>
                    ) : null}
                    <form action={markTaskOrderedAction.bind(null, t.taskId)}>
                      <button type="submit" className="adm-btn adm-btn--ok">
                        Markera som lagd
                      </button>
                    </form>
                  </div>
                </Rad>
              </li>
            ))}
          </ul>
        </Avsnitt>
      ) : null}

      {o.saknarAeNummer.length > 0 ? (
        <Avsnitt
          id="ae-nummer"
          titel="Lagd, men AliExpress-numret saknas"
          antal={o.saknarAeNummer.length}
          not="Beställningen är gjord, men systemet vet inte vilket AliExpress-ordernummer den har. Därför kan spårning och kundmejl inte hämtas. Klistra in numret (Ref. Number i din orderlista på AliExpress), så tar automatiken över."
        >
          <ul className="adm-orders">
            {o.saknarAeNummer.map((t) => (
              <li key={t.taskId} className="adm-order">
                <OrderHuvud t={t} nu={nu} />
                {t.shippingAddress?.fullName ? (
                  <Rad etikett="Kund">
                    {[t.shippingAddress.fullName, t.shippingAddress.city].filter(Boolean).join(", ")}
                  </Rad>
                ) : null}
                <Rad etikett="Åtgärd">
                  <div className="adm-tools">
                    <LinkAeOrderClient taskId={t.taskId} />
                    <TaskCloseClient taskId={t.taskId} />
                  </div>
                </Rad>
              </li>
            ))}
          </ul>
        </Avsnitt>
      ) : null}

      {o.vantarSparning.length > 0 ? (
        <Avsnitt
          id="sparning"
          titel="Väntar på spårningsnummer"
          antal={o.vantarSparning.length}
          not="Cronen hämtar spårningsnumren från AliExpress varje timme och lägger dem i Wix. Då går På väg-mejlet ut av sig självt."
        >
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Vara</th>
                  <th scope="col">AliExpress-order</th>
                  <th scope="col">Väntat</th>
                </tr>
              </thead>
              <tbody>
                {o.vantarSparning.map((t) => (
                  <tr key={t.taskId}>
                    <td>
                      <b>#{t.orderNumber}</b>
                    </td>
                    <td className="adm-table__wrap">
                      {t.productName} × {t.quantity}
                    </td>
                    <td data-etikett="AliExpress-order">
                      <code>{t.aliexpressOrderId}</code>
                    </td>
                    <td data-etikett="Väntat">{vantetid(t.createdAt, nu).text.replace(/^väntat /, "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Avsnitt>
      ) : null}
    </>
  );
}

function Handelser({ handelser }: { handelser: AuditEntry[] | null }) {
  return (
    <section className="adm-section" aria-labelledby="handelser-rubrik">
      <div className="adm-section__head">
        <h2 id="handelser-rubrik">Senaste händelser</h2>
      </div>
      {handelser === null ? (
        <p className="adm-empty">Händelserna gick inte att läsa just nu.</p>
      ) : handelser.length === 0 ? (
        <p className="adm-empty">Inga händelser loggade än.</p>
      ) : (
        <ul className="adm-events">
          {handelser.map((e, i) => (
            <li key={`${e.at}-${i}`} className="adm-event">
              <time dateTime={e.at}>{svenskTid(e.at)}</time>
              <span className="adm-event__kind" title={e.kind}>
                {e.kind}
              </span>
              <span className="adm-event__text">
                {e.ref ? <span className="adm-event__ref">{e.ref}</span> : null}
                {e.ref && e.detail ? " · " : null}
                {e.detail}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
