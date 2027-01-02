"use client";
// Alla inlägg på /blogg: det senaste stort, ämnesknappar och resten som kort.
//
// Sidan var 27 000 px hög på telefonen: 47 kort i en rad utan ordning. Nu
// syns tolv, och "Visa alla" fäller ut resten. ☠️ Korten som inte syns finns
// ändå i sidan (.bk-dold), för listan är den enda länken till många inlägg.
//
// Valet står i adressen som ett ankare (/blogg#husdjur, /blogg#alla), så att
// bakåt från ett inlägg landar i samma urval. Varför ett ankare och inte en
// parameter står i lib/blogg-amnen.ts.
//
// Knapparna är länkar till sina ankare. Med <button> hände ingenting när någon
// tryckte innan sidans kod hade laddats (mätt på förhandsvisningen 2026-12-26).
// Nu sätter webbläsaren ankaret själv, och las() läser det när koden är här.
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { BloggKort, type BloggKortData } from "./blogg-kort";
import { hittaAmne, type AmneMedAntal } from "../lib/blogg-amnen";

/** Så många kort syns under det senaste inlägget innan någon ber om fler. */
const FORST = 12;

const SIZES_STOR = "(max-width:600px) calc(100vw - 32px), (max-width:980px) calc(100vw - 52px), 636px";
const SIZES_KORT = "(max-width:600px) calc(100vw - 32px), (max-width:980px) calc(50vw - 36px), 358px";

/** Orden på knapparna. Ett annat lands butik skickar sina egna (lib/dk/blog.ts). */
const ORD = { alla: "Alla", valj: "Välj ämne", visa: "Visa alla {n} inlägg", las: "Läs inlägget" };

export function BloggLista({ kort, amnen, ord = ORD }: { kort: BloggKortData[]; amnen: AmneMedAntal[]; ord?: typeof ORD }) {
  const allaAnkare = ord.alla.toLowerCase();
  const [amne, setAmne] = useState("");
  const [alla, setAlla] = useState(false);
  const rad = useRef<HTMLUListElement>(null);

  // Adressens ämne, vid laddning och när någon trycker bakåt. I en effekt:
  // servern vet inte vad som står efter #, och båda ska rita samma sida först.
  const las = useCallback(() => {
    setAmne(hittaAmne(window.location.hash, amnen));
    if (window.location.hash === `#${allaAnkare}`) setAlla(true);
  }, [amnen, allaAnkare]);
  useEffect(() => {
    const forsta = requestAnimationFrame(las);
    window.addEventListener("hashchange", las);
    return () => { cancelAnimationFrame(forsta); window.removeEventListener("hashchange", las); };
  }, [las]);

  // På telefonen är knapparna en rad i sidled: den valda ska synas, också när
  // ämnet kom ur adressen. Bara raden rullas, aldrig sidan.
  useEffect(() => {
    const vald = rad.current?.querySelector<HTMLElement>("[aria-current]");
    if (vald && rad.current) rad.current.scrollLeft = vald.offsetLeft - rad.current.offsetLeft - (rad.current.clientWidth - vald.offsetWidth) / 2;
  }, [amne]);

  const skriv = (ankare: string) => window.history.replaceState(window.history.state, "", ankare ? `#${ankare}` : window.location.pathname);
  const valj = (e: MouseEvent, id: string) => { e.preventDefault(); setAmne(id); skriv(id || (alla ? allaAnkare : "")); };
  const visaAlla = (e: MouseEvent) => { e.preventDefault(); setAlla(true); skriv(allaAnkare); };

  // "Alla": det senaste stort och resten under. Ett ämne: bara kort, och alla.
  const [senast, ...resten] = kort;
  const visar = amne ? kort.filter((k) => k.amne === amne) : resten;
  const synliga = amne || alla ? visar.length : FORST;
  return (
    <>
      <ul className="bl-amnen" aria-label={ord.valj} ref={rad}>
        <li><a className="bl-amne" href="#senaste" aria-current={amne ? undefined : "true"} onClick={(e) => valj(e, "")}>{ord.alla} <span>{kort.length}</span></a></li>
        {amnen.map((a) => (
          <li key={a.id}><a className="bl-amne" href={`#${a.id}`} aria-current={amne === a.id ? "true" : undefined} onClick={(e) => valj(e, a.id)}>{a.namn} <span>{a.antal}</span></a></li>
        ))}
      </ul>
      {!amne && senast && <BloggKort kort={senast} stor prio sizes={SIZES_STOR} las={ord.las} />}
      <div className="bl-kort">
        {visar.map((k, i) => <BloggKort key={k.url} kort={k} sizes={SIZES_KORT} dold={i >= synliga} />)}
      </div>
      {visar.length > synliga && (
        <p className="bl-fler"><a href={`#${allaAnkare}`} onClick={visaAlla}>{ord.visa.replace("{n}", String(kort.length))}</a></p>
      )}
    </>
  );
}
