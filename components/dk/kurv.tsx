"use client";
// Den danska kundvagnen. Webbläsaren sparar bara vara, variant och antal. Priset,
// lagret och summan kommer från servern (/api/kurv) varje gång korgen visas.

import Image from "next/image";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { bildAdress } from "../../lib/dk/billede";
import { HOGST_PER_RAD, type Korgrad, type Raknad, type Raknadrad } from "../../lib/dk/katalog";
import { kr } from "../../lib/dk/pris";
import { maal } from "../../lib/dk/maaling";
import { lasSidan } from "../../lib/las-sidan";
import { usePanelFokus } from "../use-panel-fokus";
import { Kurvtryghed, type Tryghed } from "./kurvtryghed";
import { Passer } from "./passer";
import { Kryss } from "../kryss";
import { NamnText } from "../namn-text";

const NYCKEL = "fp-kurv";
const TOM: Korgrad[] = [];

function lasSparat(rad: string | null): Korgrad[] {
  try {
    const x: unknown = JSON.parse(rad ?? "[]");
    if (!Array.isArray(x)) return TOM;
    return x.filter((r): r is Korgrad => !!r && typeof r.v === "string" && (r.t === null || typeof r.t === "string") && Number.isInteger(r.n) && r.n > 0);
  } catch {
    return TOM;
  }
}

// Sparad i localStorage och delad mellan flikar. useSyncExternalStore: servern ritar
// alltid en tom korg, och webbläsaren byter till den riktiga utan att varna.
let rad: string | null = null;
let rader: Korgrad[] = TOM;
const lyssnare = new Set<() => void>();
const hamta = (): Korgrad[] => {
  let nu: string | null = null;
  try {
    nu = localStorage.getItem(NYCKEL);
  } catch {
    // Privat läge utan lagring: korgen lever så länge sidan är öppen.
    return rader;
  }
  if (nu !== rad) [rad, rader] = [nu, lasSparat(nu)];
  return rader;
};
const spara = (nya: Korgrad[]) => {
  rader = nya;
  rad = JSON.stringify(nya);
  try {
    localStorage.setItem(NYCKEL, rad);
  } catch {
    // Se ovan.
  }
  lyssnare.forEach((f) => f());
};
const lyssna = (f: () => void) => {
  lyssnare.add(f);
  addEventListener("storage", f);
  return () => {
    lyssnare.delete(f);
    removeEventListener("storage", f);
  };
};

export const tomKorgen = () => spara(TOM);

interface Kurv {
  rader: Korgrad[];
  antal: number;
  aaben: boolean;
  /** Får kunden köpa i butikens nuvarande läge? */
  kop: boolean;
  raknad: Raknad | null;
  henter: boolean;
  fejl: string;
  laeg(v: string, t: string | null, n: number): void;
  saet(v: string, t: string | null, n: number): void;
  setAaben(a: boolean): void;
  /** Räknar om på servern. Kastar aldrig. */
  opdater(): Promise<Raknad | null>;
}
const Sammanhang = createContext<Kurv | null>(null);

export function useKurv(): Kurv {
  const k = useContext(Sammanhang);
  if (!k) throw new Error("useKurv utan KurvProvider");
  return k;
}

export function KurvProvider({ kop, children }: { kop: boolean; children: React.ReactNode }) {
  const lagrade = useSyncExternalStore(lyssna, hamta, () => TOM);
  const raderna = kop ? lagrade : TOM;
  const [aaben, setAaben] = useState(false);
  const [raknad, setRaknad] = useState<Raknad | null>(null);
  const [henter, setHenter] = useState(false);
  const [fejl, setFejl] = useState("");
  const senaste = useRef(0);

  const opdater = useCallback(async (): Promise<Raknad | null> => {
    const nu = ++senaste.current;
    const begaran = hamta();
    if (begaran.length === 0) {
      setRaknad(null);
      return null;
    }
    setHenter(true);
    try {
      const svar = await fetch("/api/kurv", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rader: begaran }) });
      if (!svar.ok) throw new Error(String(svar.status));
      const r = (await svar.json()) as Raknad;
      if (nu !== senaste.current) return null;
      setRaknad(r);
      setFejl("");
      return r;
    } catch {
      if (nu === senaste.current) setFejl("Vi kunne ikke hente priserne. Prøv igen om lidt.");
      return null;
    } finally {
      if (nu === senaste.current) setHenter(false);
    }
  }, []);

  const saet = useCallback((v: string, t: string | null, n: number) => {
    const andra = hamta().filter((r) => !(r.v === v && r.t === t));
    const forut = hamta();
    spara(n > 0 ? forut.some((r) => r.v === v && r.t === t) ? forut.map((r) => (r.v === v && r.t === t ? { ...r, n: Math.min(n, HOGST_PER_RAD) } : r)) : [...forut, { v, t, n: Math.min(n, HOGST_PER_RAD) }] : andra);
  }, []);
  const laeg = useCallback(
    (v: string, t: string | null, n: number) => {
      const finns = hamta().find((r) => r.v === v && r.t === t)?.n ?? 0;
      saet(v, t, finns + n);
      setAaben(true);
      maal("laeg_i_kurv");
    },
    [saet],
  );

  useEffect(() => {
    if (aaben) queueMicrotask(() => void opdater());
  }, [aaben, raderna, opdater]);

  const varde = useMemo<Kurv>(
    () => ({ rader: raderna, antal: raderna.reduce((s, r) => s + r.n, 0), aaben, kop, raknad, henter, fejl, laeg, saet, setAaben, opdater }),
    [raderna, aaben, kop, raknad, henter, fejl, laeg, saet, opdater],
  );
  return <Sammanhang.Provider value={varde}>{children}</Sammanhang.Provider>;
}

export const Kurvikon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="9" cy="20" r="1.4" />
    <circle cx="18" cy="20" r="1.4" />
    <path d="M2.5 3h2.6l2.5 12.2a1.6 1.6 0 0 0 1.6 1.3h8.4a1.6 1.6 0 0 0 1.6-1.2L21 7.2H6" />
  </svg>
);

export function KurvKnap() {
  const { antal, setAaben } = useKurv();
  return (
    <button type="button" className="cartbtn" onClick={() => setAaben(true)} aria-label={antal ? `Åbn kurven, ${antal} ${antal === 1 ? "vare" : "varer"}` : "Åbn kurven"}>
      <Kurvikon />
      {antal > 0 && <span className="cartcount">{antal}</span>}
    </button>
  );
}

const STATUS: Record<Raknadrad["status"], (r: Raknadrad) => string> = {
  ok: () => "",
  faerre: (r) => `Der er kun ${r.hogst} tilbage`,
  udsolgt: () => "Udsolgt",
  vaek: () => "Varen sælges ikke længere",
};

/** Korgens rader, i lådan, på korgsidan och i kassans sammanställning. */
export function Kurvrader({ raknad, laast = false }: { raknad: Raknad; laast?: boolean }) {
  const { saet, setAaben, rader } = useKurv();
  return (
    <ul className="dk-kurvrader">
      {raknad.rader.map((r) => {
        const onskat = rader.find((x) => x.v === r.v && x.t === r.t)?.n ?? r.antal;
        const besked = STATUS[r.status](r);
        const navn = r.namn || "Vare";
        return (
          <li className="li" key={`${r.v} ${r.t}`}>
            {r.bild ? <Image className="li-img" src={bildAdress(r.bild)} alt="" width={56} height={56} sizes="56px" /> : <span className="li-img" />}
            <div className="li-info">
              {r.adress && !laast ? (
                <Link className="li-name li-lank" href={`/produkt/${r.adress}`} onClick={() => setAaben(false)}>
                  <NamnText text={navn} />
                </Link>
              ) : (
                <span className="li-name"><NamnText text={navn} /></span>
              )}
              {r.val.length > 0 && <div className="li-val">{r.val.join(", ")}</div>}
              {r.prisOre > 0 && (
                <div className="li-meta">
                  {laast ? `${r.antal} × ` : ""}
                  {kr(r.prisOre / 100)}
                  {r.foerOre && <span className="dk-medlemsmaerke">Medlemspris, ellers {kr(r.foerOre / 100)}</span>}
                </div>
              )}
              {besked && (
                <div className="dk-kurvbesked" role="status">
                  {besked}
                </div>
              )}
              {!laast && r.hogst > 0 && (
                <div className="li-qty">
                  <button type="button" className="qbtn" onClick={() => saet(r.v, r.t, Math.min(onskat, r.hogst) - 1)} aria-label={`Én færre af ${navn}`}>
                    −
                  </button>
                  <span className="qnum" aria-live="polite">
                    {Math.min(onskat, r.hogst)}
                  </span>
                  <button type="button" className="qbtn" disabled={onskat >= r.hogst} onClick={() => saet(r.v, r.t, onskat + 1)} aria-label={`Én mere af ${navn}`}>
                    +
                  </button>
                </div>
              )}
            </div>
            {!laast && (
              <button type="button" className="li-x" onClick={() => saet(r.v, r.t, 0)} aria-label={`Fjern ${navn}`}>
                Fjern
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Kurvsum({ raknad }: { raknad: Raknad }) {
  return (
    <dl className="drawer-sum">
      <div>
        <dt>Varer</dt>
        <dd>{kr(raknad.sumOre / 100)}</dd>
      </div>
      <div>
        <dt>Levering</dt>
        <dd className="fri">Gratis</dd>
      </div>
      <div className="tot">
        <dt>
          I alt<small>inkl. moms</small>
        </dt>
        <dd>{kr(raknad.sumOre / 100)}</dd>
      </div>
    </dl>
  );
}

export function KurvSkuffe(tryghed: Tryghed) {
  const { aaben, setAaben, raknad, rader, henter, fejl } = useKurv();
  const skuffe = useRef<HTMLDivElement>(null);
  usePanelFokus(aaben, skuffe, () => setAaben(false));
  useEffect(() => (aaben ? lasSidan() : undefined), [aaben]);
  const tom = rader.length === 0;
  return (
    <>
      <div className={`drawer-ov${aaben ? " show" : ""}`} onClick={() => setAaben(false)} />
      <div ref={skuffe} className={`drawer${aaben ? " show" : ""}`} role="dialog" aria-modal="true" aria-label="Kurv" inert={!aaben}>
        <div className="drawer-head">
          <strong className="panel-rubrik">
            Din kurv {raknad && raknad.antal > 0 && <span className="panel-antal" aria-label={`${raknad.antal} stk.`}>{raknad.antal}</span>}
          </strong>
          <button type="button" className="panel-kryss" onClick={() => setAaben(false)} aria-label="Luk kurven">
            <Kryss />
          </button>
        </div>
        {fejl && (
          <p className="drawer-fel" role="alert">
            {fejl}
          </p>
        )}
        <div className="drawer-body" aria-busy={henter}>
          {tom ? (
            <div className="lada-tom">
              <span className="lada-tom-ikon" aria-hidden="true">
                <Kurvikon />
              </span>
              <strong className="lada-tom-rubrik">Din kurv er tom</strong>
              <p>Det, du lægger i kurven, ligger her.</p>
              <Link className="lada-tom-knapp" href="/kategorier" onClick={() => setAaben(false)}>
                Find varer
              </Link>
            </div>
          ) : raknad ? (
            <>
              <Kurvrader raknad={raknad} />
              <Passer raknad={raknad} />
            </>
          ) : (
            !fejl && <p className="empty">Henter kurven …</p>
          )}
        </div>
        {!tom && raknad && raknad.antal > 0 && (
          <div className="drawer-foot">
            <Kurvsum raknad={raknad} />
            <Link className="buy" href="/kasse" onClick={() => setAaben(false)}>
              Til kassen
            </Link>
            <Kurvtryghed {...tryghed} />
          </div>
        )}
      </div>
    </>
  );
}
