// Kopplingarna för "Giv mig besked". Bara på servern.
import { allaRader, spara, taBort } from "../wix-lager";
import type { Beskeddeps, Beskedvare, Venter } from "./besked";
import { hamtaKatalog } from "./data";
import { variantPris } from "./katalog";
import { sendPaaLager } from "./mejl";
import { K_DK } from "./samlingar";

export function beskeddeps(): Beskeddeps {
  const butik = hamtaKatalog();
  return {
    nu: () => new Date(),
    vare: async (v, t): Promise<Beskedvare | null> => {
      const { varor, priser } = await butik;
      const vara = varor.get(v);
      const variant = vara?.varianter.find((x) => x.id === t) ?? (vara?.varianter.length === 1 ? vara.varianter[0] : undefined);
      return vara && variant ? { navn: vara.namn, adresse: vara.adress, valg: variant.val.filter(Boolean).join(", "), lager: variantPris(priser.get(v), variant.id).lager } : null;
    },
    gem: async (r) => spara(K_DK.ventende, r._id, { ...r }),
    alle: async () => (await allaRader(K_DK.ventende)) as unknown as Venter[],
    slet: async (id) => void (await taBort(K_DK.ventende, id)),
    send: (r, vare) => sendPaaLager(r.mejl, vare, r._id),
    logg: (r) => console.error(r),
  };
}
