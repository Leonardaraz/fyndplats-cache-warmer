// Den danska butikens egen mätning: tre steg i köpet, i Vercels besöksmätning. Den
// sätter inga kakor och sparar inget hos kunden, så ingen ruta om samtycke behövs.
// Vercel kopplar stegen till var besöket kom ifrån (Google, ChatGPT, GoWish …).
//
// ☠️ Aldrig namn, adress, ordernummer eller varor här: bara steget och beloppet.

import { track } from "@vercel/analytics";

export function maal(steg: "laeg_i_kurv" | "kasse" | "koeb", data?: { kroner: number }): void {
  try {
    track(steg, data);
  } catch {
    // Mätningen får aldrig stoppa ett köp.
  }
}
