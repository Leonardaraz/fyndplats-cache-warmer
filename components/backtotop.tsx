"use client";
import { useEffect, useRef, useState } from "react";
import { knappensRuta } from "../lib/upp-knapp";

// Flytande "till toppen"-knapp. Dyker upp först när man scrollat en bit ner
// (så den inte stör överst på sidan) och tar dig mjukt tillbaka till toppen.
//
// VID SIDFOTEN GÖMS DEN PÅ MOBILEN (`.backtotop.vid-fot` i globals.css). Där är
// sidfoten lika bred som skärmen, och knappen låg ovanpå den högra länkspalten
// och sista radens länkar. Sidfoten har en egen "Till toppen" i stället
// (components/till-toppen-lank.tsx). På dator står knappen utanför spalterna
// och får vara kvar.
//
// ÖVER EN FÄLLBAR RAD GÖMS DEN OCKSÅ (`.backtotop.over-rad`, Leonard 2026-12-07).
// Raderna (produktsidans Tekniska specifikationer och Vanliga frågor,
// frågesidornas frågor) har sitt plus längst till höger, där knappen står, och
// på telefonen låg knappen ovanpå plustecknet. Knappen göms medan en rad
// (<summary>) passerar under den och kommer tillbaka när raden har passerat.
// Bevakningens ruta är knappens egen ruta (lib/upp-knapp.ts): på en bred skärm
// når raderna aldrig dit, och då händer ingenting.
export function BackToTop({ etikett = "Till toppen av sidan" }: { etikett?: string }) {
  const [show, setShow] = useState(false);
  const [vidFot, setVidFot] = useState(false);
  const [overRad, setOverRad] = useState(false);
  const knapp = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    const fot = document.querySelector("body > footer, footer");
    if (!fot || typeof IntersectionObserver === "undefined") return;
    // Nedre marginalen är knappens plats på mobilen (84 px upp): sidfoten
    // räknas som framme när dess överkant når knappens underkant.
    const io = new IntersectionObserver(([e]) => setVidFot(e.isIntersecting), { rootMargin: "0px 0px -84px 0px" });
    io.observe(fot);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const el = knapp.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // Levande lista: den följer med när ett sidbyte byter sidans rader, medan
    // knappen står kvar i layouten.
    const rader = document.getElementsByTagName("summary");
    const under = new Set<Element>();
    let io: IntersectionObserver | null = null;
    let sedda: Element[] = [];
    const bygg = () => {
      io?.disconnect();
      io = null;
      under.clear();
      setOverRad(false);
      sedda = Array.from(rader);
      // 0 när knappen inte visas alls (display:none i kassan).
      const bredd = el.offsetWidth;
      const hojd = el.offsetHeight;
      if (!bredd || !hojd || !sedda.length) return;
      const stil = getComputedStyle(el);
      const vy = document.documentElement;
      const ruta = knappensRuta(parseFloat(stil.right) || 0, parseFloat(stil.bottom) || 0, bredd, hojd, vy.clientWidth, vy.clientHeight);
      io = new IntersectionObserver(
        (poster) => {
          for (const p of poster) {
            if (p.isIntersecting) under.add(p.target);
            else under.delete(p.target);
          }
          setOverRad(under.size > 0);
        },
        { rootMargin: ruta },
      );
      for (const rad of sedda) io.observe(rad);
    };
    // Har sidans rader bytts ut sedan förra gången byggs bevakningen om. Knappen
    // syns först efter 600 px rullning, så rullningen räcker som signal.
    const folj = () => {
      if (rader.length !== sedda.length || sedda.some((rad, i) => rad !== rader[i])) bygg();
    };
    bygg();
    window.addEventListener("scroll", folj, { passive: true });
    window.addEventListener("resize", bygg);
    return () => {
      io?.disconnect();
      window.removeEventListener("scroll", folj);
      window.removeEventListener("resize", bygg);
    };
  }, []);
  return (
    <button
      ref={knapp}
      type="button"
      className={`backtotop${show ? " show" : ""}${vidFot ? " vid-fot" : ""}${overRad ? " over-rad" : ""}`}
      aria-label={etikett}
      tabIndex={show ? 0 : -1}
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    >
      <span aria-hidden="true">↑</span>
    </button>
  );
}
