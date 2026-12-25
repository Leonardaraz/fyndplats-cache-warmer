// Bilder, val och varianter ur den svenska produkten. Bilder med svensk text följer inte med.

import type { Filmpost } from "./video";

export interface Bild {
  id: string;
  b?: number;
  h?: number;
}

export interface Valvarde {
  namn: string;
  bilder?: number[];
}

export interface Val {
  namn: string;
  varden: Valvarde[];
}

export interface Variant {
  id: string;
  val: string[];
  bild?: number;
}

interface Wixbild {
  id?: string;
  width?: number;
  height?: number;
  altText?: string;
  filename?: string;
}

interface Wixmedia {
  id?: string;
  mediaType?: string;
  altText?: string;
  image?: Wixbild;
  video?: Filmpost["video"];
}

/** Det vi läser ur Wix-produkten. */
export interface Svenskvara {
  id: string;
  slug: string;
  plainDescription?: string;
  media?: {
    itemsInfo?: {
      items?: Wixmedia[];
    };
  };
  options?: {
    id: string;
    name: string;
    choicesSettings?: {
      choices?: {
        choiceId?: string;
        name: string;
        visible?: boolean;
        linkedMedia?: Wixmedia[];
      }[];
    };
  }[];
  variantsInfo?: {
    variants?: {
      id: string;
      visible?: boolean;
      media?: Wixmedia;
      choices?: {
        optionChoiceIds?: {
          optionId?: string;
          choiceId?: string;
        };
        optionChoiceNames?: {
          choiceName?: string;
        };
      }[];
    }[];
  };
}
const KORT_ALT = /(fakta|mått|info|specifikations|spec-?|storleks|jämförelse)kort|fyndplats[- ]kort|^kort\b|^ett kort\b|\bkort med\b|\brubrik\b|med texten|specifikationer|tabell (med|över)|text på svenska|svensk text/i;
const KORT_FIL = /(^|[-_ ])(spec|kort|faktakort|kortfix|infokort)([-_. ]|\d|$)|^k\d+[a-z]?\.(jpe?g|png)$|^fyndplats-/i;

export function snapshot(p: Svenskvara, kort: ReadonlySet<string> = new Set()): {
  bilder: Bild[];
  val: Val[];
  varianter: Variant[];
} {
  const poster = p.media?.itemsInfo?.items ?? [];
  // Heter varje bild något med "kort" är ordet varans eget (en väska för samlarkort), och då
  // avgör bara bildtexten. Annars skulle varan bli utan bild.
  const filer = poster.map((m) => m.image?.filename ?? "");
  const filenAvgor = !filer.every((f) => KORT_FIL.test(f));
  const arKort = (alt: string, fil: string) => KORT_ALT.test(alt) || (filenAvgor && KORT_FIL.test(fil));
  const bilder: Bild[] = [], plats = new Map<string, number>();
  for (const m of poster) {
    const i = m.image;
    if (!i || (m.mediaType && m.mediaType !== "IMAGE"))
      continue;
    const id = i.id || m.id;
    if (!id || plats.has(id) || kort.has(id.split("_")[1]?.slice(0, 6) ?? "") || (kort.has("*") && arKort(i.altText || m.altText || "", i.filename || "")))
      continue;
    plats.set(id, bilder.length);
    bilder.push({ id, b: i.width, h: i.height });
  }
  const val = (p.options ?? []).map((o) => ({
    namn: o.name,
    varden: (o.choicesSettings?.choices ?? []).filter((c) => c.visible !== false).map((c) => {
      const b = [...new Set((c.linkedMedia ?? []).map((m) => plats.get(m.image?.id || m.id || "")).filter((x) => x !== undefined))];
      return { namn: c.name, ...(b.length ? { bilder: b } : {}) };
    }),
  }));
  const namnPa = new Map((p.options ?? []).flatMap((o) => (o.choicesSettings?.choices ?? []).map((c) => [`${o.id}:${c.choiceId}`, c.name])));
  const varianter = (p.variantsInfo?.variants ?? []).filter((v) => v.visible !== false).map((v) => {
    const valda = (p.options ?? []).map((o) => {
      const c = (v.choices ?? []).find((x) => x.optionChoiceIds?.optionId === o.id);
      return c?.optionChoiceNames?.choiceName ?? namnPa.get(`${o.id}:${c?.optionChoiceIds?.choiceId}`) ?? "";
    });
    const m = v.media?.image?.id ?? v.media?.id ?? "";
    return { id: v.id, val: valda, ...(plats.has(m) ? { bild: plats.get(m)! } : {}) };
  });
  return { bilder, val, varianter };
}
