// app/api/cron/avier/route.ts
// Vercel Cron entry: GET /api/cron/avier
// Schedule: "9,24,39,54 * * * *" (var 15:e minut, på minuter som ingen annan cron
// har; kassans nät går 7, 22, 37 och 52). Se vercel.json.
//
// VARFÖR. VEVOR och Aosom har info@fyndplats.com på sändningen, så
// transportörens avi ("kan hämtas", hämtkod, sista dag) hamnar hos oss när
// kundens telefonnummer saknas eller är fel. Leonard vidarebefordrade dem för
// hand. Transportörens mejl visar ofta leverantören som avsändare, så det
// skickas aldrig vidare. I stället lägger Claudes schemalagda körning en rad i
// FyndplatsAvier, och den här cronen skickar VÅR avi: samma mall
// (emails/delivery-notification), samma maskning av transportören och samma
// dedup-tabell som de andra leveransmejlen. SMS-vägen (app/api/sms-inbound)
// finns i koden men används inte (Leonard 2026-12-01), så avikön är den enda
// som skickar "kan hämtas".
//
// ☠️ Mottagaren kommer bara ur vår egen spårningstabell (FyndplatsSparning),
// aldrig ur raden, och radens ordernummer måste höra till spårningsnumret.
// Raden granskas i lib/avi-ko.ts. Ligger samma avi två gånger i kön vinner den
// första raden dedup-anspråket, och den andra avslutas som "redan skickad".
//
// ☠️ Ingen avi försvinner tyst. En rad som en körning tog men aldrig blev klar
// med (funktionen dog) tas tillbaka efter tio minuter och räknas som ett
// försök. Varje avi som inte når kunden (nekad, eller fel efter tre försök)
// larmas till Leonard, ett mejl per körning, så att han kan skicka den för
// hand som förut.
//
// Behörighet: Vercel Cron skickar "Authorization: Bearer $CRON_SECRET". Saknas
// hemligheten stänger rutten i produktionen (aviBehorig, samma regel som
// kassans nät). Bara produktionen skickar: ett förhandsbygge delar Wix med
// produktionen och har ingen CRON_SECRET, så där läses kön torrt (aviSkarp).

import { NextResponse } from "next/server";
import { Resend } from "resend";
import { render } from "@react-email/render";
import { avier, leveransnotiser, sparning, WixDataFel, type Rad } from "@/lib/wix-lager";
import {
  AVI_MAX_FORSOK,
  AVI_MAX_PER_KORNING,
  aviBehorig,
  aviEtikett,
  aviKanal,
  aviLarm,
  aviSkarp,
  granskaAvi,
  ordernummerStammer,
  radLage,
} from "@/lib/avi-ko";
import { claimDeliveryNotification, releaseDeliveryNotification } from "@/lib/delivery-dedup";
import { maskCarrierOrUndefined, transportorText } from "@/lib/carrier-mask";
import { skickaOpsMejl } from "@/lib/kassa/ops-larm";
import { reviewFormUrl } from "@/lib/review-token";
import { fetchWixOrder, buildOrderConfirmationProps } from "@/app/api/wix-webhook/route";
import DeliveryNotificationEmail, { deliverySubject } from "@/emails/delivery-notification";
import { jobbstopp } from "@/lib/jobb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FROM = "Fyndplats <orders@fyndplats.se>";
const REPLY_TO = "info@fyndplats.com";
const LOGG = "[avier]";

/**
 * Ingen ny rad påbörjas efter så här lång tid. En rad kan ta en stund (ordern
 * får ta 8 sekunder, Wix försöker om), och larmet ska hinna ut före
 * maxDuration. Det som inte hinns med tar nästa körning.
 */
const TIDSBUDGET_MS = 40_000;

const fel = (err: unknown) => (err instanceof Error ? err.message : String(err));

function firstName(fullName: string | null): string {
  if (!fullName) return "kund";
  return fullName.trim().split(/\s+/)[0] || "kund";
}

type Utfall = { order?: string; sparning?: string; resultat: string };

/** Raden är klar: utfallet skrivs, och det loggas med radens ordernummer. */
async function avslutat(id: string, rad: Rad, resultat: string, resendId?: string): Promise<Utfall> {
  try {
    await avier.avsluta(id, { result: resultat, resendId });
  } catch (err) {
    console.error(`${LOGG} kunde inte avsluta raden ${id}`, fel(err));
  }
  const e = aviEtikett(rad);
  console.log(`${LOGG} ${e.order ? `order ${e.order}: ` : ""}${resultat}`);
  return { ...e, resultat };
}

/** Tillfälligt fel: raden lämnas tillbaka, och efter AVI_MAX_FORSOK ges den upp. */
async function provaIgen(id: string, rad: Rad, skal: string): Promise<Utfall> {
  const forsok = (typeof rad.attempts === "number" ? rad.attempts : 0) + 1;
  if (forsok >= AVI_MAX_FORSOK) return avslutat(id, rad, `fel efter ${forsok} försök: ${skal}`);
  try {
    await avier.slapp(id, forsok);
  } catch (err) {
    // Raden står kvar som tagen och tas tillbaka som övergiven om tio minuter.
    console.error(`${LOGG} kunde inte lämna tillbaka raden ${id}`, fel(err));
  }
  const e = aviEtikett(rad);
  console.warn(`${LOGG} ${e.order ? `order ${e.order}: ` : ""}${skal}, prövas igen (försök ${forsok})`);
  return { ...e, resultat: `prövas igen: ${skal}` };
}

async function skickaAvi(id: string, rad: Rad, resendKey: string): Promise<Utfall> {
  const g = granskaAvi(rad);
  if (!g.ok) return avslutat(id, rad, `nekad: ${g.skal}`);
  const { avi } = g;

  let mapping;
  try {
    mapping = await sparning.hamtaVersaler(avi.trackingNumber.toUpperCase());
  } catch (err) {
    return provaIgen(id, rad, `spårningen gick inte att läsa (${fel(err)})`);
  }
  if (!mapping) return avslutat(id, rad, "nekad: spårningsnumret finns inte hos oss");
  // Två kunder på samma nummer: vi vet inte vem avin gäller.
  if (mapping.status === "ambiguous") return avslutat(id, rad, "nekad: spårningsnumret delas av två kunder");
  if (!mapping.customer_email) return avslutat(id, rad, "nekad: spårningen saknar kundens mejl");
  if (!mapping.order_id) return avslutat(id, rad, "nekad: spårningsnumret saknar order");

  let order: Record<string, unknown> | null = null;
  try {
    order = await fetchWixOrder(mapping.order_id);
  } catch (err) {
    return provaIgen(id, rad, `ordern gick inte att hämta (${fel(err)})`);
  }
  if (!order) return provaIgen(id, rad, "ordern gick inte att hämta");
  if (!ordernummerStammer(avi.orderNumber, order)) {
    return avslutat(id, rad, "nekad: ordernumret hör inte till spårningsnumret");
  }

  const nummer = mapping.tracking_number;
  const won = await claimDeliveryNotification(nummer, avi.status, aviKanal(id), mapping.customer_email);
  if (!won) {
    // ☠️ Är anspråket radens eget blev ett tidigare försök med raden aldrig
    // klart: körningen dog efter anspråket, eller anspråket gick inte att släppa
    // efter ett fel. Avin kan ha gått iväg eller inte, och det går inte att veta,
    // så Leonard får avgöra i stället för att raden tyst blir "redan skickad".
    // Ett läsfel räknas som radens eget: hellre ett larm för mycket än en avi
    // som aldrig kom. Äger en annan rad anspråket (samma avi lagd två gånger)
    // har kunden fått avin.
    let kanal: string | null;
    try {
      kanal = await leveransnotiser.kanal(nummer, avi.status);
    } catch {
      kanal = aviKanal(id);
    }
    if (kanal === aviKanal(id)) {
      return avslutat(id, rad, "fel: ett tidigare försök blev aldrig klart, oklart om avin gick iväg (se Resend)");
    }
    return avslutat(id, rad, "redan skickad");
  }

  const byggd = buildOrderConfirmationProps(order);
  const props = {
    orderNumber: byggd?.orderNumber,
    items: byggd?.items,
    reviewUrl: reviewFormUrl(mapping.order_id, "https://www.fyndplats.se", process.env.REVIEW_TOKEN_SECRET) ?? undefined,
    firstName: firstName(mapping.customer_name),
    status: avi.status,
    pickupLocation: avi.pickupLocation,
    pickupCode: avi.pickupCode,
    pickupUrl: avi.pickupUrl,
    pickupDeadline: avi.sistaHamtdag,
    trackingNumber: nummer,
    // Maskas som i de andra leveransmejlen: bara allowlistade bud, aldrig leverantören.
    carrier: transportorText(nummer, maskCarrierOrUndefined(avi.carrier)),
  };

  try {
    const html = await render(DeliveryNotificationEmail(props));
    const sent = await new Resend(resendKey).emails.send({
      from: FROM,
      to: mapping.customer_email,
      replyTo: REPLY_TO,
      subject: deliverySubject(props),
      html,
    });
    if (sent.error) {
      await releaseDeliveryNotification(nummer, avi.status);
      return provaIgen(id, rad, `Resend svarade fel (${String(sent.error.message ?? sent.error)})`);
    }
    // Spårningsradens status lämnas orörd: står den kvar i luften fortsätter
    // AliExpress-pollen fråga efter paketet, och kunden får sitt levererat-mejl
    // (med omdömesknappen) även när 17TRACK inte känner igen budet.
    // Ett datum som inte gick att läsa stoppade inte avin, men utfallet säger det.
    const utanDatum = avi.sistaHamtdagUtelamnad ? `; utan sista hämtdag: ${avi.sistaHamtdagUtelamnad}` : "";
    return avslutat(id, rad, `skickad (${nummer}, resendId=${sent.data?.id ?? "?"})${utanDatum}`, sent.data?.id);
  } catch (err) {
    await releaseDeliveryNotification(nummer, avi.status);
    return provaIgen(id, rad, `oväntat fel (${fel(err)})`);
  }
}

export async function GET(request: Request) {
  const stopp = jobbstopp("avier");
  if (stopp) return stopp;
  if (!aviBehorig(request.headers.get("authorization"), process.env)) {
    return NextResponse.json({ ok: false, error: "unauthorised" }, { status: 401 });
  }

  let rader: Rad[];
  try {
    rader = await avier.vantande(AVI_MAX_PER_KORNING);
  } catch (err) {
    // Kollektionen skapas när Leonard sagt ja till att slå på avikön. Före
    // det är en saknad kollektion inget fel, bara en tom kö.
    if (err instanceof WixDataFel && err.kod === "WDE0025") {
      console.warn(`${LOGG} kollektionen FyndplatsAvier finns inte än, inget att skicka`);
      return NextResponse.json({ ok: true, vantande: 0, kollektionSaknas: true });
    }
    console.error(`${LOGG} kunde inte läsa kön`, fel(err));
    return NextResponse.json({ ok: false, error: "ko_read_failed" }, { status: 500 });
  }

  // Utanför produktionen: läs och granska, men ta, skriv och skicka ingenting.
  if (!aviSkarp(process.env)) {
    const godkanda = rader.filter((r) => granskaAvi(r).ok).length;
    return NextResponse.json({ ok: true, torr: true, vantande: rader.length, godkanda, nekade: rader.length - godkanda });
  }

  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    console.error(`${LOGG} RESEND_API_KEY saknas, kan inte mejla`);
    return NextResponse.json({ ok: false, error: "resend_not_configured" }, { status: 500 });
  }

  const start = Date.now();
  const utfall: Utfall[] = [];
  let avbrutenAvTid = false;
  for (const rad of rader) {
    if (Date.now() - start > TIDSBUDGET_MS) {
      avbrutenAvTid = true;
      break;
    }
    const id = typeof rad._id === "string" ? rad._id : "";
    if (!id) continue;
    const lage = radLage(rad, Date.now());
    if (lage === "pagar") continue; // en annan körning håller på med raden
    let tagen: Rad | null;
    try {
      tagen = await avier.ta(id, rad, lage);
    } catch (err) {
      console.error(`${LOGG} kunde inte ta raden ${id}`, fel(err));
      continue;
    }
    if (!tagen) {
      // En annan körning hann före, eller så står handledAt som null: raden ska
      // aldrig skrivas med det fältet, för `$exists: false` matchar inte null.
      console.warn(`${LOGG} raden ${id} gick inte att ta`);
      continue;
    }
    if (lage === "overgiven") {
      const forsok = typeof tagen.attempts === "number" ? tagen.attempts : 1;
      if (forsok >= AVI_MAX_FORSOK) {
        utfall.push(await avslutat(id, tagen, `fel efter ${forsok} försök: körningen avbröts med raden tagen`));
        continue;
      }
      console.warn(`${LOGG} raden ${id} togs av en körning som aldrig blev klar, prövas igen (försök ${forsok})`);
    }
    utfall.push(await skickaAvi(id, tagen, resendKey));
  }

  // Varje avi som inte nådde kunden går till Leonard, i ett mejl per körning.
  const larm = aviLarm(utfall);
  let larmat: boolean | undefined;
  if (larm) {
    larmat = await skickaOpsMejl(larm.amne, larm.text);
    if (!larmat) console.error(`${LOGG} larmet till Leonard gick inte iväg: ${larm.amne}`);
  }

  return NextResponse.json({ ok: true, vantande: rader.length, utfall, avbrutenAvTid, ...(larm ? { larmat } : {}) });
}
