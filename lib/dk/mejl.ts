// Skickar den danska butikens mejl och larmen till Leonard. Bara på servern.
//
// `noegle` är Resends idempotensnyckel: samma mejl två gånger inom ett dygn går en gång,
// också när ett svar försvann på vägen.

import { Resend } from "resend";
import type { ReactElement } from "react";
import { Afmeldt, Annulleret, Bekraeft, Fortrydelseskvittering, Kurvpaamindelse, Leveret, Ordrebekraeftelse, PaaLager, Sendt, Tilbagebetaling, type Fortrydelse, Loginkode } from "../../emails/dk/mejl";
import { ordrebilag, type Bilag } from "./bilag";
import type { Beskedvare } from "./besked";
import { absolut, bolag, DK } from "./butik";
import type { Forsendelse, Mejlslag, Ordre, Ordrelinje } from "./kasse/flow";
import type { Tilmelding } from "./nyhedsbrev";

// Domänen måste vara verifierad hos Resend. Tills den danska är det sätts RESEND_FROM.
const FRA = process.env.RESEND_FROM || `Fyndplats <ordre@${DK.doman.replace(/^www\./, "")}>`;

const dato = (iso: string | Date) => new Date(iso).toLocaleDateString("da-DK", { timeZone: "Europe/Copenhagen", day: "numeric", month: "long", year: "numeric" });

async function send(m: { til: string; svarTil?: string; emne: string; react?: ReactElement; tekst?: string; bilag?: Bilag[]; hoveder?: Record<string, string>; noegle: string }): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY saknas");
  const svar = await new Resend(key).emails.send(
    { from: FRA, to: m.til, replyTo: m.svarTil ?? bolag().mejl, subject: m.emne, ...(m.react ? { react: m.react } : { text: m.tekst ?? "" }), ...(m.bilag ? { attachments: m.bilag } : {}), ...(m.hoveder ? { headers: m.hoveder } : {}) },
    { idempotencyKey: m.noegle },
  );
  if (svar.error) throw new Error(`Resend: ${svar.error.message}`);
}

export async function sendOrdremejl(slag: Mejlslag, o: Ordre, f?: Forsendelse): Promise<void> {
  const til = o.kunde.mejl;
  if (slag === "bekraeftelse") {
    return send({
      til,
      emne: `Tak for din ordre ${o._id}`,
      react: Ordrebekraeftelse({ o, dato: dato(o.reserveret ?? o.oprettet) }),
      bilag: await ordrebilag(o),
      noegle: `dk-bekraeft-${o._id}`,
    });
  }
  if (slag === "sendt" && f) return send({ til, emne: `Din ordre ${o._id} er på vej`, react: Sendt({ o, f, dato: dato(new Date()) }), noegle: `dk-sendt-${o._id}-${f.nummer}` });
  if (slag === "annulleret") return send({ til, emne: `Din ordre ${o._id} er annulleret`, react: Annulleret({ o }), noegle: `dk-annulleret-${o._id}` });
  throw new Error(`okänt mejl: ${slag}`);
}

export const sendLeveret = (o: Ordre): Promise<void> => send({ til: o.kunde.mejl, emne: `Din ordre ${o._id} er leveret`, react: Leveret({ o }), noegle: `dk-leveret-${o._id}` });

export const sendTilbagebetaling = (o: Ordre, ore: number, noegle: string): Promise<void> =>
  send({ til: o.kunde.mejl, emne: `Vi har betalt penge tilbage for ordre ${o._id}`, react: Tilbagebetaling({ o, ore }), noegle: `dk-tilbage-${noegle}` });

export const sendFortrydelse = (f: Fortrydelse): Promise<void> => send({ til: f.mejl, emne: `Kvittering for din fortrydelse, ordre ${f.ordre}`, react: Fortrydelseskvittering({ f }), noegle: `dk-fortryd-${f.nummer}` });

export const sendPaaLager = (til: string, v: Beskedvare, noegle: string): Promise<void> => send({ til, emne: `${v.navn} er på lager igen`, react: PaaLager({ v }), noegle: `dk-lager-${noegle}` });

/** Koden og linket til "Min konto". Nøglen er linkets: samme mail sendes aldrig to gange. */
export const sendLoginkode = (til: string, kode: string, token: string): Promise<void> =>
  send({ til, emne: `${kode} er din kode til Fyndplats`, react: Loginkode({ kode, token }), noegle: `dk-login-${token.slice(0, 24)}` });

export const sendBekraeft = (t: Tilmelding): Promise<void> => send({ til: t.mejl, emne: "Bekræft din tilmelding til nyhedsbrevet", react: Bekraeft({ t }), noegle: `dk-nyhed-${t._id}` });

export const sendAfmeldt = (t: Tilmelding): Promise<void> => send({ til: t.mejl, emne: "Du er afmeldt nyhedsbrevet", react: Afmeldt(), noegle: `dk-afmeldt-${t._id}` });

/** Reklame: kun med et bekræftet samtykke (kurvhusk.ts). Mailprogrammets egen afmeldingsknap virker også (RFC 8058). */
export const sendKurvpaamindelse = (til: string, linjer: Ordrelinje[], link: string, samtykkeId: string, noegle: string): Promise<void> =>
  send({
    til,
    emne: "Du har varer i kurven hos Fyndplats",
    react: Kurvpaamindelse({ linjer, link, samtykkeId }),
    hoveder: { "List-Unsubscribe": `<${absolut(`/api/nyhedsbrev?afmeld=${samtykkeId}`)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    noegle: `dk-kurv-${noegle}`,
  });

/** Kundens spørgsmål til kundeservice. Svaret går til kunden. */
export const sendSpoergsmaal = (svarTil: string, emne: string, tekst: string, noegle: string): Promise<void> => send({ til: bolag().mejl, svarTil, emne, tekst, noegle });

/** Till Leonard, på svenska. */
export const sendTilOs = (emne: string, tekst: string, noegle: string): Promise<void> => send({ til: process.env.OPS_ALERT_EMAIL || bolag().mejl, emne, tekst, noegle });
export const sendLarm = (emne: string, tekst: string, noegle: string): Promise<void> => sendTilOs(`☠️ Danmark: ${emne}`, tekst, `dk-larm-${noegle}`);
