// Kopplingarna för nyhetsbrevet och påminnelsen om en kvarlämnad varukorg. Bara på servern.
import { randomBytes } from "node:crypto";
import { allaRader, andringar, fraga, hamta, infoga, patcha, spara, taBort, taBortManga } from "../wix-lager";
import { absolut, bolag } from "./butik";
import { farskRakning } from "./data";
import { mineOrdrer } from "./konto-deps";
import { kurvlink } from "./kurvlink";
import type { Huskedeps, Husket } from "./kurvhusk";
import { sendAfmeldt, sendBekraeft, sendKurvpaamindelse } from "./mejl";
import { samtykke, samtykketekst, type Nyhedsdeps, type Tilmelding } from "./nyhedsbrev";
import { K_DK } from "./samlingar";

const logg = (r: string) => console.error(r);
/** Texten vid kryssrutan. Samma funktion på sidan och i beviset. */
export const vorTekst = () => samtykketekst(bolag().namn);

export const nyhedsdeps: Nyhedsdeps = {
  nu: () => new Date(),
  nytId: () => randomBytes(16).toString("hex"),
  tekst: vorTekst,
  forMejl: async (mejl) => (await fraga(K_DK.nyhedsbrev, { filter: { mejl }, limit: 100 })) as unknown as Tilmelding[],
  hent: async (id) => (await hamta(K_DK.nyhedsbrev, id)) as unknown as Tilmelding | null,
  opret: async (t) => void (await infoga(K_DK.nyhedsbrev, t._id, { ...t })),
  ret: async (id, felter) => void (await patcha(K_DK.nyhedsbrev, id, andringar({ ...felter }))),
  slet: async (idn) => void (await taBortManga(K_DK.nyhedsbrev, idn)),
  gamle: async (tilmeldtFoer, afmeldtFoer) =>
    (
      (await fraga(K_DK.nyhedsbrev, {
        filter: { $or: [{ status: "venter", tilmeldt: { $lt: tilmeldtFoer } }, { status: "afmeldt", afmeldt: { $lt: afmeldtFoer } }] },
        limit: 500,
      })) as { _id?: unknown }[]
    ).map((r) => String(r._id)),
  sendBekraeft,
  sendAfmeldt,
  logg,
};

export const huskedeps: Huskedeps = {
  nu: () => new Date(),
  samtykke: (mejl) => samtykke(nyhedsdeps, mejl),
  gem: async (h) => spara(K_DK.kurve, h._id, { ...h }),
  alle: async () => (await allaRader(K_DK.kurve)) as unknown as Husket[],
  slet: async (id) => void (await taBort(K_DK.kurve, id)),
  senesteKoeb: async (mejl) =>
    (await mineOrdrer(mejl))
      .map((o) => o.reserveret ?? o.oprettet)
      .sort()
      .at(-1) ?? null,
  raekning: (linjer) => farskRakning(linjer),
  send: (h, varer, samtykkeId) =>
    sendKurvpaamindelse(
      h.mejl,
      varer.map((v) => ({ v: v.v, t: v.t ?? "", navn: v.namn, adresse: v.adress ?? "", val: v.val, ...(v.bild ? { billede: v.bild.id } : {}), prisOre: v.prisOre, antal: v.antal })),
      absolut(kurvlink(varer.map((v) => ({ v: v.v, t: v.t, n: v.antal })))),
      samtykkeId,
      `${h._id}-${Date.parse(h.tid)}`,
    ),
  brugt: (id, tid) => nyhedsdeps.ret(id, { brugt: tid }),
  logg,
};
