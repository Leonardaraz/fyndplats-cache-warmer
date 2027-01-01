"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CategoryNode } from "../lib/category-groups";
import { aktivGruppId, scrollTillAktiv } from "../lib/kategori-scroll";
import { tusental } from "../lib/rating";
import { lasSidan } from "../lib/las-sidan";
import { giltigtAntal } from "../lib/lista-antal";
import { grupperaUnderkategorier } from "../lib/meny-grupper";
import { useHamtatListaAntal } from "./lista-antal";
import { hamtaMenyBilder, MenyBild, useMenyBilder } from "./use-meny-bilder";
import { Kryss } from "./kryss";

// Premium "Kategorier ▾"-dropdown:
//   • Stängd: en enda knapp som visar aktiv kategori eller "Alla kategorier" + antal.
//   • Öppen: en panel under knappen med 2-nivå-träd – huvudkategorier som rubriker,
//     subkategorier indragna med count-badges. Aktiv kategori markeras i orange.
//     Samma bilder och samma ordning som i menyn: sorterna står direkt under sin
//     samling (lib/meny-grupper.ts), med samma rad. Till 2026-12-31 var ordningen
//     Wix, och då låg de nya sorterna sist, långt från samlingen de hör till.
//   • Mobil: panel slår om till en bottom-sheet (full-bredd, slide-up + backdrop).
//   • Stänger på Escape, klick utanför eller efter navigering.
//   • Öppnas vid den aktiva kategorins grupp, så att dess underkategorier syns
//     direkt (lib/kategori-scroll.ts).
//
// Länkar går till /kategori/[slug] (eller /alla-produkter för "Alla") – samma URL-
// struktur som tidigare CatNav, så SEO och bakåt-länkar bevaras.
export function CategoryDropdownClient({ tree, totalProducts, activeSlug, sidansAntal }: {
  tree: CategoryNode[];
  totalProducts: number;
  activeSlug?: string;
  /** Längden på sidans egen lista: det tal verktygsraden under visar. */
  sidansAntal?: number;
}) {
  const [open, setOpen] = useState(false);
  const bilder = useMenyBilder();
  // Sidans antal gäller för den aktiva raden, och byts mot hela listans längd
  // när ShopBrowser har hämtat den (lib/lista-antal.ts).
  const hamtatAntal = useHamtatListaAntal();
  const aktivtAntal = hamtatAntal ?? giltigtAntal(sidansAntal);
  const wrapRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const gruppId = aktivGruppId(tree, activeSlug);

  // Hitta vad knappen ska visa när stängd
  let activeLabel = "Alla kategorier";
  let activeCount: number | null = totalProducts;
  // En säsongskategori där allt är slutsålt står inte i trädet. Då säger knappen
  // "Alla kategorier" med hela sortimentets antal, inte sidans nolla.
  let iTradet = !activeSlug;
  if (activeSlug) {
    for (const root of tree) {
      if (root.slug === activeSlug) { activeLabel = root.name; activeCount = root.count; iTradet = true; break; }
      const sub = root.subs.find((s) => s.slug === activeSlug);
      if (sub) { activeLabel = sub.name; activeCount = sub.count; iTradet = true; break; }
    }
  }
  if (iTradet && aktivtAntal !== null) activeCount = aktivtAntal;
  // Samma tal på den aktiva raden i panelen som på knappen.
  const antalFor = (slug: string, count: number) => (slug === activeSlug && aktivtAntal !== null ? aktivtAntal : count);

  // Stäng vid klick utanför + Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const el = wrapRef.current;
      if (el && !el.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    // Sidan bakom står still på mobil medan bottom-sheet är öppen (lib/las-sidan.ts).
    const slapp = window.innerWidth <= 760 ? lasSidan() : null;
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
      slapp?.();
    };
  }, [open]);

  // Lägg den aktiva kategorins grupp överst i listan när den öppnas. Före
  // målningen, så att listan aldrig syns överst först. Panelen monteras vid
  // varje öppning, så scrollTop är 0 här.
  useLayoutEffect(() => {
    if (!open || !gruppId) return;
    const kropp = bodyRef.current;
    const grupp = kropp?.querySelector<HTMLElement>('[data-aktiv-grupp="ja"]');
    const aktiv = grupp?.querySelector<HTMLElement>("a.active") ?? grupp;
    if (!kropp || !grupp || !aktiv) return;
    const k = kropp.getBoundingClientRect();
    const g = grupp.getBoundingClientRect();
    const a = aktiv.getBoundingClientRect();
    kropp.scrollTop = scrollTillAktiv({
      scrollTop: kropp.scrollTop,
      kroppTopp: k.top,
      hojd: kropp.clientHeight,
      gruppTopp: g.top,
      aktivTopp: a.top,
      aktivBotten: a.bottom,
    });
  }, [open, gruppId]);

  const isActive = (slug?: string) => !!slug && slug === activeSlug;

  return (
    <div className={`catdrop ${open ? "open" : ""}`} ref={wrapRef}>
      <button
        type="button"
        className="catdrop-btn"
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls="catdrop-panel"
        onPointerDown={() => void hamtaMenyBilder()}
        onClick={() => { void hamtaMenyBilder(); setOpen((o) => !o); }}
      >
        <span className="catdrop-btn-lbl">
          <span className="catdrop-btn-pre">Kategori:</span>
          <span className="catdrop-btn-name">{activeLabel}</span>
        </span>
        {activeCount !== null && <span className="catdrop-btn-count">{tusental(activeCount)}</span>}
        <span className="catdrop-btn-caret" aria-hidden="true">⌄</span>
      </button>

      {open && (
        <>
          <div className="catdrop-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="catdrop-panel" id="catdrop-panel" role="dialog" aria-label="Kategorier">
            <div className="catdrop-panel-head">
              <span>Alla kategorier</span>
              <button type="button" className="panel-kryss" aria-label="Stäng kategorier" onClick={() => setOpen(false)}><Kryss /></button>
            </div>
            <div className="catdrop-panel-body" ref={bodyRef}>
              <a
                className={`catdrop-all ${!activeSlug ? "active" : ""}`}
                href="/alla-produkter"
                onClick={() => setOpen(false)}
              >
                <span>Alla produkter</span>
                <span className="catdrop-count">{tusental(!activeSlug && aktivtAntal !== null ? aktivtAntal : totalProducts)}</span>
              </a>

              <div className="catdrop-tree">
                {tree.map((root) => (
                  <div
                    className="catdrop-group"
                    key={root.id}
                    data-aktiv-grupp={root.id === gruppId ? "ja" : undefined}
                  >
                    <a
                      className={`catdrop-main ${isActive(root.slug) ? "active" : ""}`}
                      href={`/kategori/${root.slug}`}
                      onClick={() => setOpen(false)}
                    >
                      <MenyBild src={bilder?.bilder[root.slug]} />
                      <span className="catdrop-main-name">{root.name}</span>
                      <span className="catdrop-count">{tusental(antalFor(root.slug, root.count))}</span>
                    </a>
                    {root.subs.length > 0 && (
                      <ul className="catdrop-subs">
                        {grupperaUnderkategorier(root.slug, root.subs).flatMap((g) =>
                          g.subs.map((s) => (
                            <li key={s.id}>
                              <a
                                className={`catdrop-sub ${isActive(s.slug) ? "active" : ""}`}
                                href={`/kategori/${s.slug}`}
                                onClick={() => setOpen(false)}
                              >
                                <MenyBild src={bilder?.bilder[s.slug]} />
                                <span className="catdrop-sub-name">{s.name}</span>
                                <span className="catdrop-count">{tusental(antalFor(s.slug, s.count))}</span>
                              </a>
                            </li>
                          )),
                        )}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
