// Adminsidans översikt (/admin, 2026-12-15): orderuppgifterna delade i de
// listor sidan visar, och leveransadressens läge. Reglerna stod förut inline i
// sidan. Här står de på ett ställe och har prov.

import { provinceFromSwedishPostalCode } from "../orders/tasks";
import type { FulfillmentTask, ShippingAddress, TaskStatus } from "../orders/types";

export const TASK_STATUSAR: readonly TaskStatus[] = ["pending", "pending_payment", "ordered", "shipped", "cancelled"];

export interface OrderOversikt {
  /**
   * En annullering eller återbetalning kom in kring orderläggningen, eller
   * orderutfallet är osäkert. De skeppas inte automatiskt, och de lyfts UT ur
   * de andra listorna så att de aldrig är osynliga och aldrig räknas två gånger.
   */
  granskning: FulfillmentTask[];
  /** Väntar på att Leonard lägger ordern. */
  attBestalla: FulfillmentTask[];
  /** Lagd men obetald hos AliExpress. */
  vantarBetalning: FulfillmentTask[];
  /**
   * Lagd men utan AliExpress-ordernummer: markerad som lagd för hand, eller ett
   * felaktigt nummer rensat. Utan egen lista ligger de varken bland de som ska
   * beställas (fel status) eller bland de som väntar på spårning (kräver numret),
   * och spårningscronen kan aldrig hämta dem.
   */
  saknarAeNummer: FulfillmentTask[];
  /** Lagd med AliExpress-ordernummer. Cronen hämtar spårningsnumret. */
  vantarSparning: FulfillmentTask[];
  /** Per status, utan de flaggade: en flaggad task räknas en gång, i granskningen. */
  antal: Record<TaskStatus, number>;
  totalt: number;
}

export function arFlaggad(t: FulfillmentTask): boolean {
  return Boolean(t.refundFlagged || t.cancelMidOrder || t.orderUncertain) && t.status !== "cancelled" && t.status !== "shipped";
}

/** Äldst först: den som väntat längst står överst. */
function aldstForst(a: FulfillmentTask, b: FulfillmentTask): number {
  return (a.createdAt ?? "").localeCompare(b.createdAt ?? "") || a.taskId.localeCompare(b.taskId);
}

export function delaUppTasks(tasks: readonly FulfillmentTask[]): OrderOversikt {
  const granskning = tasks.filter(arFlaggad).sort(aldstForst);
  const flaggade = new Set(granskning.map((t) => t.taskId));
  const ovriga = tasks.filter((t) => !flaggade.has(t.taskId));
  const antal = Object.fromEntries(TASK_STATUSAR.map((s) => [s, 0])) as Record<TaskStatus, number>;
  for (const t of ovriga) if (Object.hasOwn(antal, t.status)) antal[t.status]++;
  const med = (villkor: (t: FulfillmentTask) => boolean) => ovriga.filter(villkor).sort(aldstForst);
  return {
    granskning,
    attBestalla: med((t) => t.status === "pending"),
    vantarBetalning: med((t) => t.status === "pending_payment"),
    saknarAeNummer: med((t) => t.status === "ordered" && !t.aliexpressOrderId),
    vantarSparning: med((t) => t.status === "ordered" && Boolean(t.aliexpressOrderId) && !t.sku?.startsWith("shipped")),
    antal,
    totalt: tasks.length,
  };
}

/** Hur länge ordern har väntat. Från två dygn markeras den. */
export function vantetid(createdAt: string | undefined, nu: Date): { text: string; gammal: boolean } {
  const t = Date.parse(createdAt ?? "");
  if (!Number.isFinite(t)) return { text: "", gammal: false };
  const minuter = Math.max(0, Math.floor((nu.getTime() - t) / 60_000));
  if (minuter < 60) return { text: `väntat ${minuter} min`, gammal: false };
  const timmar = Math.floor(minuter / 60);
  if (timmar < 24) return { text: `väntat ${timmar} tim`, gammal: false };
  const dygn = Math.floor(timmar / 24);
  return { text: `väntat ${dygn} dygn`, gammal: dygn >= 2 };
}

const SVENSK_TID = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Stockholm",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** Svensk tid, som "15 dec. 22:04". Servern går på UTC. */
export function svenskTid(iso: string | undefined): string {
  const t = Date.parse(iso ?? "");
  return Number.isFinite(t) ? SVENSK_TID.format(new Date(t)) : (iso ?? "");
}

export interface AdressLage {
  /** Gatan, postnumret, orten och länet finns. Annars nekar AliExpress ordern. */
  komplett: boolean;
  /** Länet: adressens eget, eller härlett ur ett svenskt postnummer. */
  lan?: string;
  /** Länet kom ur postnumret. Orderläggningen härleder det på samma sätt. */
  lanHarlett: boolean;
  /** Adressens delar i ordning, utan tomma. */
  delar: string[];
}

export function adressLage(a: ShippingAddress | undefined): AdressLage {
  const svensk = !a?.country || /^se$/i.test(a.country.trim());
  const lan = a?.province ?? (svensk ? provinceFromSwedishPostalCode(a?.postalCode) : undefined);
  const komplett = Boolean(a?.addressLine1 && a.city && a.postalCode && lan);
  const delar = [
    a?.fullName,
    a?.addressLine1,
    a?.addressLine2,
    [a?.postalCode, a?.city].filter(Boolean).join(" "),
    lan,
    a?.country,
  ].filter((d): d is string => Boolean(d && d.trim()));
  return { komplett, lan, lanHarlett: Boolean(lan && !a?.province), delar };
}
