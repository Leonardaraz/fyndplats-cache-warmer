// Jobbet som håller ihop danska betalningar, ordrar och återbetalningar. Bara på servern.

import { ordrarMedStripeAterbetalning, speglaAterbetalningar, type AterbetalningDeps, type Speglingslarm } from "../../kassa/flode";
import { aterbetalaDel, hamtaLaddning, listaAterbetalningar, listaTvister, stripeAnrop } from "../../kassa/stripe";
import { aterbetaldaOrdrar, orderTransaktioner } from "../../kassa/wix-kassa";
import { fraga } from "../../wix-lager";
import { sendManglendeKvitteringer } from "../fortrydelse-deps";
import { sendLarm, sendTilbagebetaling } from "../mejl";
import { K_DK } from "../samlingar";
import { kassedeps } from "./deps";
import { natet, type Ordre } from "./flow";
import { rydLogin } from "../konto-deps";
import { DANSK_KASSE, forsigtigt, kroner, STOPPAS_DAGE, tilbagebetalingslarm } from "./spejl";

const DYGN = 86_400;

async function larmEngang(noegle: string, emne: string, tekst: string): Promise<void> {
  if (!(await kassedeps.krav(`larm-${noegle}`))) return;
  try {
    await sendLarm(emne, tekst, noegle);
  } catch (e) {
    await kassedeps.slipKrav(`larm-${noegle}`);
    console.error("[dk-kasse] larmet gick inte iväg:", e instanceof Error ? e.message.slice(0, 200) : e);
  }
}

const ATER: Record<Speglingslarm["skal"], string> = {
  stripe_fore_wix: "Mer är återbetalt i Stripe än i Wix. Bokför återbetalningen i Wix, och gör aldrig återbetalningar i Stripe.",
  fel: "Stripe nekade återbetalningen. Jobbet försöker igen.",
  tvist: "Kunden har bestridit betalningen, så Stripe tar ingen återbetalning. Svara på tvisten i Stripe.",
  over_beloppet: "Mer är återbetalt i Wix än vad som drogs. Ingen återbetalning gjordes i Stripe.",
  olika_belopp: "Betalningen har olika belopp i Wix och i Stripe. Ingen återbetalning gjordes.",
  okant_belopp: "Beloppet i Wix går inte att läsa. Ingen återbetalning gjordes.",
  annan_order: "Betalningen hör till en annan order. Ingen återbetalning gjordes.",
  inte_kassans: "Betalningen kommer inte från den danska kassan. Ingen återbetalning gjordes.",
};

/** Återbetalat i Wix → samma belopp tillbaka i Stripe, en gång, och ett mejl till kunden. */
async function tilbagebetalinger(nuSek: number, fortsaet: () => boolean): Promise<number> {
  const [wix, stripe] = await Promise.all([aterbetaldaOrdrar(new Date((nuSek - 2 * DYGN) * 1000).toISOString(), 25), listaAterbetalningar(nuSek - 3 * DYGN)]);
  const ordrer = [...new Set([...wix.ids, ...ordrarMedStripeAterbetalning(stripe, DANSK_KASSE)])];
  let antal = 0;
  for (const id of ordrer) {
    if (!fortsaet()) break;
    const gjort: { ore: number; noegle: string }[] = [];
    const deps: AterbetalningDeps = {
      orderTransaktioner,
      hamtaLaddning,
      logg: (r) => console.info(r),
      aterbetalaDel: forsigtigt({
        tidligere: async (charge) => (await stripeAnrop<{ data: { id: string; status: string }[] }>("GET", "/refunds", { charge, limit: 100 })).data,
        betalTilbage: aterbetalaDel,
        gjort: (ore, noegle) => void gjort.push({ ore, noegle }),
      }),
    };
    const u = await speglaAterbetalningar(deps, id, DANSK_KASSE);
    antal += u.aterbetalda;
    if (gjort.length) {
      const [o] = (await fraga(K_DK.ordrer, { filter: { wixOrdre: id }, limit: 1 })) as unknown as Ordre[];
      if (o) await kassedeps.ret(o._id, { tilbagebetalt: [...(o.tilbagebetalt ?? []), ...gjort.map((g) => ({ tid: new Date().toISOString(), ore: g.ore }))] });
      if (o) for (const g of gjort) await sendTilbagebetaling(o, g.ore, g.noegle).catch((e) => console.error("[dk-kasse] mejlet om återbetalningen föll:", e instanceof Error ? e.message.slice(0, 200) : e));
    }
    for (const l of u.larm) {
      // En stoppad återbetalning har sitt eget larm (stoppede).
      if (l.kod === "failed") continue;
      // Leonard kan vara mitt i ett steg: vänta en halvtimme.
      if (l.skal === "stripe_fore_wix" && (l.senastAterbetaldSek === null || nuSek - l.senastAterbetaldSek < 1800)) continue;
      await larmEngang(`ater-${id}-${l.skal}-${l.wixOre}-${l.stripeOre}`, "en återbetalning att se över", `Order ${id}, Stripe ${l.laddning}: i Wix ${kroner(l.wixOre)}, i Stripe ${kroner(l.stripeOre)}. ${ATER[l.skal]}`);
    }
  }
  return antal;
}

/** Återbetalningarna som inte kom fram. En bank kan skicka tillbaka pengarna flera veckor senare. */
async function stoppede(nuSek: number): Promise<number> {
  const larm = tilbagebetalingslarm(await listaAterbetalningar(nuSek - STOPPAS_DAGE * DYGN, 5), nuSek);
  for (const l of larm) await larmEngang(l.noegle, l.emne, l.tekst);
  return larm.length;
}

async function tvister(nuSek: number): Promise<number> {
  const svar = (await listaTvister(nuSek - 3 * DYGN)).filter((t) => t.currency === DANSK_KASSE.valuta && /needs_response$/.test(t.status));
  for (const t of svar) {
    const senast = t.svaraSenastSek ? new Date(t.svaraSenastSek * 1000).toISOString().slice(0, 10) : "okänt datum";
    await larmEngang(`tvist-${t.id}`, "en bestridd betalning", `En dansk kund har bestridit ${kroner(t.amount)} (${t.id}, skäl ${t.reason}). Svara i Stripe senast ${senast}.`);
  }
  return svar.length;
}

export async function koerJobbet(tidMs: number): Promise<Record<string, unknown>> {
  const start = Date.now();
  const fortsaet = () => Date.now() - start < tidMs;
  const nuSek = Math.floor(start / 1000);
  const ud: Record<string, unknown> = {};
  let fejl = 0;
  for (const [navn, f] of [
    ["ordrer", () => natet(kassedeps, fortsaet)],
    ["tilbagebetalinger", () => tilbagebetalinger(nuSek, fortsaet)],
    ["stoppede", () => stoppede(nuSek)],
    ["tvister", () => tvister(nuSek)],
    ["fortrydelser", () => sendManglendeKvitteringer()],
    ["login", () => rydLogin()],
  ] as const) {
    if (!fortsaet()) break;
    try {
      ud[navn] = await f();
    } catch (e) {
      fejl++;
      console.error(`[dk-kasse] ${navn} föll:`, e instanceof Error ? e.message.slice(0, 300) : e);
    }
  }
  return { ok: fejl === 0, ...ud };
}
