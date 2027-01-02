"use client";
// Kassan. Kunden fyller i sina uppgifter, betalar i Stripes fält och hamnar på
// /kasse/faerdig, som bekräftar ordern.
//
// ☠️ Beloppet räknas av servern i samma stund som kunden betalar (/api/kasse/betal).
// Skiljer det sig från summan på sidan dras ingenting, och kunden ser den nya summan.

import type { Stripe, StripeElements } from "@stripe/stripe-js";
import { loadStripe } from "@stripe/stripe-js/pure";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import s from "../../app/kassa/kassa.module.css";
import { bildAdress } from "../../lib/dk/billede";
import type { Raknad } from "../../lib/dk/katalog";
import { mejlForslag, provKunde, spaerretBesked, spaerretOmraade, type Fejl, type Felt, type Kunde } from "../../lib/dk/kasse/felter";
import { gemForsoeg, gemOplysninger, laesForsoeg, laesOplysninger, lager, TOM, type Forsoeg } from "../../lib/dk/kasse/minde";
import { BETALINGSFELT, elementer, fakturering } from "../../lib/dk/kasse/stripe-felt";
import { kr } from "../../lib/dk/pris";
import { returfragtIKassen } from "../../lib/dk/returfragt";
import { maal } from "../../lib/dk/maaling";
import { Mark } from "../mark";
import { Betalingsmaerker } from "./betalingsmaerker";
import { Kassetryghed, Laas } from "./kassetryghed";
import { useKurv } from "./kurv";
import { RetligGaranti } from "./retlig-garanti";
import { NamnText } from "../namn-text";

const NY_FANE = { target: "_blank", rel: "noopener" } as const;
const faerdigSti = (f: Pick<Forsoeg, "ordre" | "noegle">) => `/kasse/faerdig?o=${encodeURIComponent(f.ordre)}&k=${encodeURIComponent(f.noegle)}`;

export function Kassehoved({ trin = false }: { trin?: boolean }) {
  return (
    <div className={s.huvud} data-kassa-sida="">
      <div className={s.huvudRad}>
        <Link className={s.logga} href="/" prefetch={false} aria-label="Fyndplats, til forsiden">
          <Mark size={26} idPrefix="fpkasse" />
          <span>Fyndplats</span>
        </Link>
        {trin && (
          <ol className={s.stegRad} aria-label="Trin i købet">
            <li data-steg="klar">
              <Link href="/kurv" className="dk-trin">
                <span className={s.stegRadPrick}>✓</span>
                Kurv
              </Link>
            </li>
            <li data-steg="nu" aria-current="step">
              <span className={s.stegRadPrick}>2</span>
              Oplysninger og betaling
            </li>
            <li data-steg="sen">
              <span className={s.stegRadPrick}>3</span>
              Bekræftelse
            </li>
          </ol>
        )}
        <span className={s.huvudSaker}>
          <Laas />
          Sikker betaling
        </span>
      </div>
    </div>
  );
}

export function Kassefod({ mejl, telefon, navn }: { mejl: string; telefon: string; navn: string }) {
  return (
    <div className={s.fot}>
      <nav className={s.fotLankar} aria-label="Betingelser og hjælp">
        <a href="/handelsbetingelser" {...NY_FANE}>
          Handelsbetingelser
        </a>
        <a href="/returnering" {...NY_FANE}>
          Fortrydelse og returnering
        </a>
        <a href="/privatlivspolitik" {...NY_FANE}>
          Privatlivspolitik
        </a>
        <a href="/kundeservice" {...NY_FANE}>
          Kundeservice
        </a>
      </nav>
      <p className={s.fotKontakt}>
        Spørgsmål til dit køb? <a href={`mailto:${mejl}`}>{mejl}</a> · <a href={`tel:${telefon.replace(/ /g, "")}`}>{telefon}</a>
      </p>
      <p className={s.fotRatt}>© {navn}</p>
    </div>
  );
}

function Oversigt({ raknad, leveranstid }: { raknad: Raknad; leveranstid: string }) {
  const returfragt = returfragtIKassen(raknad.rader.filter((r) => r.antal > 0));
  return (
    <>
      <div className={s.sidRubrikRad}>
        <h2 className={s.sidRubrik}>Din ordre</h2>
        <Link className={s.andra} href="/kurv">
          Ret
        </Link>
      </div>
      <ul className={s.rader}>
        {raknad.rader.map((r) => (
          <li key={`${r.v} ${r.t}`} className={s.rad}>
            <div className={s.bild}>
              {r.bild && <Image src={bildAdress(r.bild)} alt="" width={64} height={64} sizes="64px" />}
              <span className={s.antal}>{r.antal}</span>
            </div>
            <div className={s.radText}>
              <span className={s.radNamn}><NamnText text={r.namn || "Vare"} /></span>
              {r.val.length > 0 && <span className={s.radVariant}>{r.val.join(", ")}</span>}
              {r.foerOre && <span className="dk-medlemsmaerke">Medlemspris, ellers {kr(r.foerOre / 100)}</span>}
              {r.status === "udsolgt" && <span className="dk-kurvbesked">Udsolgt</span>}
              {r.status === "vaek" && <span className="dk-kurvbesked">Sælges ikke længere</span>}
              {r.status === "faerre" && <span className="dk-kurvbesked">Der er kun {r.hogst} tilbage</span>}
            </div>
            <span className={s.radPris}>{kr((r.prisOre * r.antal) / 100)}</span>
          </li>
        ))}
      </ul>
      <dl className={s.summor}>
        <div>
          <dt>Varer</dt>
          <dd>{kr(raknad.sumOre / 100)}</dd>
        </div>
        <div>
          <dt>Levering, {leveranstid}</dt>
          <dd className={s.gratis}>Gratis</dd>
        </div>
        <div className={s.total}>
          <dt>
            I alt <span className={s.moms}>inkl. 25 % moms</span>
          </dt>
          <dd>{kr(raknad.sumOre / 100)}</dd>
        </div>
      </dl>
      {returfragt && <p className="dk-returfragt">{returfragt}</p>}
    </>
  );
}

const FELTER: { navn: Felt; etiket: string; auto: string; type?: string; mode?: "numeric" | "tel" | "email"; valgfri?: boolean }[] = [
  { navn: "mejl", etiket: "E-mail", auto: "email", type: "email", mode: "email" },
  { navn: "telefon", etiket: "Telefon", auto: "tel", type: "tel", mode: "tel" },
  { navn: "fornavn", etiket: "Fornavn", auto: "given-name" },
  { navn: "efternavn", etiket: "Efternavn", auto: "family-name" },
  { navn: "adresse", etiket: "Vej, husnummer og etage", auto: "address-line1" },
  { navn: "adresse2", etiket: "c/o eller firma (valgfrit)", auto: "address-line2", valgfri: true },
  { navn: "postnr", etiket: "Postnummer", auto: "postal-code", mode: "numeric" },
  { navn: "by", etiket: "By", auto: "address-level2" },
];

let stripeLoefte: Promise<Stripe | null> | null = null;
const hentStripe = (noegle: string) => {
  stripeLoefte ??= loadStripe(noegle).catch(() => {
    stripeLoefte = null;
    return null;
  });
  return stripeLoefte;
};

/** `kontoMejl`: den inloggade kundens adress. Köpet ska räknas på kontot, så den går före en sparad. */
export function Kasse({ stripeNoegle, stripeKonfig, leveranstid, returdage, kontoMejl }: { stripeNoegle: string | null; stripeKonfig: string | null; leveranstid: string; returdage: number; kontoMejl: string | null }) {
  const { rader, raknad, fejl: kurvfejl, opdater } = useKurv();
  const [kunde, setKunde] = useState<Kunde>(TOM);
  const [fejl, setFejl] = useState<Fejl>({});
  const [besked, setBesked] = useState("");
  const [arbejder, setArbejder] = useState(false);
  const [gemMig, setGemMig] = useState(false);
  const [felt, setFelt] = useState<"laddar" | "redo" | "fel">(stripeNoegle ? "laddar" : "fel");
  const plads = useRef<HTMLDivElement>(null);
  const stripe = useRef<Stripe | null>(null);
  const elements = useRef<StripeElements | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const forudfyldt = useRef(false);
  const sum = raknad?.sumOre ?? 0;
  const harSum = sum > 0;

  useEffect(() => {
    void opdater();
  }, [rader, opdater]);
  useEffect(() => maal("kasse"), []);

  // Kunden kommer tillbaka: från MobilePay eller Klarna utan att ha betalat, eller med
  // bakåtknappen. Det hen skrev står kvar, knappen släpper, och är ordern redan betald går
  // hen till den i stället för att betala igen.
  useEffect(() => {
    const forsoeg = laesForsoeg(lager("fane"));
    const gemt = laesOplysninger(lager("browser"));
    const start = forsoeg?.kunde ?? gemt;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- finns bara i webbläsaren; servern och första renderingen måste vara lika
    if (start || kontoMejl) setKunde((k) => ({ ...(start ?? k), ...(kontoMejl ? { mejl: kontoMejl } : {}) }));
    forudfyldt.current = Boolean(kontoMejl ?? start?.mejl);
    if (gemt) setGemMig(true);
    const tjek = () => {
      const f = laesForsoeg(lager("fane"));
      if (!f) return;
      void fetch("/api/kasse/status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ordre: f.ordre, noegle: f.noegle }) })
        .then((r) => (r.ok ? (r.json() as Promise<{ status?: string }>) : null))
        .then((j) => j?.status === "ok" && location.assign(faerdigSti(f)))
        .catch(() => undefined);
    };
    tjek();
    const igen = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setArbejder(false);
      tjek();
    };
    window.addEventListener("pageshow", igen);
    return () => window.removeEventListener("pageshow", igen);
  }, [kontoMejl]);

  // Betalfältet monteras en gång. Ändras summan får det bara det nya beloppet.
  const startsum = useRef(0);
  useEffect(() => {
    if (sum) startsum.current = sum;
    if (sum && elements.current) elements.current.update({ amount: sum });
  }, [sum]);
  useEffect(() => {
    if (!stripeNoegle || !harSum) return;
    let slut = false;
    let betalfelt: ReturnType<StripeElements["create"]> | null = null;
    void hentStripe(stripeNoegle).then((st) => {
      if (slut || !plads.current) return;
      if (!st) return setFelt("fel");
      stripe.current = st;
      elements.current = st.elements(elementer(startsum.current, location.origin, stripeKonfig));
      const f = elements.current.create("payment", BETALINGSFELT);
      betalfelt = f as unknown as ReturnType<StripeElements["create"]>;
      f.on("ready", () => setFelt("redo"));
      f.on("loaderror", () => setFelt("fel"));
      f.mount(plads.current);
    });
    return () => {
      slut = true;
      betalfelt?.destroy();
      elements.current = null;
    };
  }, [stripeNoegle, stripeKonfig, harSum]);

  const ret = useCallback((navn: Felt, v: string) => {
    setKunde((k) => ({ ...k, [navn]: v }));
    setFejl((f) => ({ ...f, [navn]: undefined }));
  }, []);

  // Orten fylls i av postnumret, och kunden får veta direkt om vi inte levererar dit.
  useEffect(() => {
    const nr = kunde.postnr.trim();
    if (!/^\d{4}$/.test(nr)) return;
    const stop = new AbortController();
    fetch(`/api/postnummer?nr=${nr}`, { signal: stop.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ by: string | null }>) : { by: null }))
      .then(({ by }) => by && setKunde((k) => (k.postnr.trim() === nr ? { ...k, by } : k)))
      .catch(() => undefined);
    return () => stop.abort();
  }, [kunde.postnr]);
  const omraade = useMemo(() => spaerretOmraade(kunde.postnr, kunde.by), [kunde.postnr, kunde.by]);
  const forslag = useMemo(() => mejlForslag(kunde.mejl), [kunde.mejl]);

  // Er kunden tilmeldt nyhedsbrevet, husker serveren kurven (lib/dk/kurvhusk.ts). Ellers gemmer den intet.
  const huskKurven = useRef("");
  const gemKurven = () => {
    const p = provKunde(kunde);
    const krop = JSON.stringify({ mejl: kunde.mejl, rader });
    if (!kunde.mejl.trim() || (!p.ok && p.fejl.mejl) || krop === huskKurven.current) return;
    huskKurven.current = krop;
    void fetch("/api/kasse/husk", { method: "POST", headers: { "Content-Type": "application/json" }, body: krop, keepalive: true }).catch(() => undefined);
  };
  // En ifylld adress lämnar aldrig fältet: korgen sparas när den är känd.
  useEffect(() => {
    if (!forudfyldt.current || !raknad || !kunde.mejl) return;
    forudfyldt.current = false;
    gemKurven();
  });

  const vis = (navn: Felt) => fejl[navn] ?? (navn === "postnr" && omraade ? spaerretBesked(omraade) : undefined);
  const proevFelt = (navn: Felt) => {
    if (!kunde[navn].trim()) return;
    const p = provKunde(kunde);
    if (!p.ok && p.fejl[navn]) setFejl((f) => ({ ...f, [navn]: p.fejl[navn] }));
  };
  const gaaTilFejl = (f: Fejl) => {
    setFejl(f);
    const foerste = FELTER.find((x) => f[x.navn]);
    if (foerste) form.current?.querySelector<HTMLInputElement>(`[name="${foerste.navn}"]`)?.focus();
  };

  async function betal(e: React.FormEvent) {
    e.preventDefault();
    if (arbejder || !raknad) return;
    setBesked("");
    const p = provKunde(kunde);
    if (!p.ok) return gaaTilFejl(p.fejl);
    const st = stripe.current;
    const el = elements.current;
    if (!st || !el) return setBesked("Betalingsfeltet er ikke klar endnu. Vent et øjeblik, og prøv igen.");
    setArbejder(true);
    try {
      const { error: feltfejl } = await el.submit();
      if (feltfejl) return setBesked(feltfejl.message ?? "Se betalingsoplysningerne efter.");
      const foer = laesForsoeg(lager("fane"));
      const svar = await fetch("/api/kasse/betal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rader, kunde: p.kunde, ventetOre: raknad.sumOre, ordre: foer?.ordre, noegle: foer?.noegle }),
      });
      const j = (await svar.json().catch(() => null)) as null | { ok?: boolean; kode?: string; ordre?: string; noegle?: string; clientSecret?: string; fejl?: Fejl };
      if (j?.kode === "allerede" && j.ordre && j.noegle) return location.assign(faerdigSti({ ordre: j.ordre, noegle: j.noegle }));
      if (j?.kode === "felter" && j.fejl) return gaaTilFejl(j.fejl);
      if (j?.kode === "aendret") {
        await opdater();
        return setBesked("Prisen eller lageret er ændret, siden du åbnede kassen. Der er ikke trukket penge. Se din ordre igennem, og tryk på knappen igen.");
      }
      if (!j?.ok || !j.clientSecret || !j.ordre || !j.noegle) {
        return setBesked(j?.kode === "lukket" ? "Butikken er ikke åben endnu." : "Vi kunne ikke starte betalingen. Der er ikke trukket penge. Prøv igen om lidt.");
      }
      const f = { ordre: j.ordre, noegle: j.noegle };
      gemForsoeg(lager("fane"), { ...f, kunde });
      gemOplysninger(lager("browser"), gemMig ? kunde : null);
      const { error } = await st.confirmPayment({
        elements: el,
        clientSecret: j.clientSecret,
        confirmParams: { return_url: `${location.origin}${faerdigSti(f)}`, payment_method_data: { billing_details: fakturering(p.kunde) } },
        redirect: "if_required",
      });
      if (error) return setBesked(error.message ?? "Betalingen gik ikke igennem. Der er ikke trukket penge. Prøv igen, eller vælg en anden betalingsmåde.");
      location.assign(faerdigSti(f));
      return;
    } catch {
      setBesked("Vi fik ikke forbindelse. Der er ikke trukket penge. Se efter, om du har internet, og prøv igen.");
    } finally {
      setArbejder(false);
    }
  }

  if (rader.length === 0) {
    return (
      <div className={`${s.innehall} ${s.innehallTom}`}>
        <div className={s.tom}>
          <span className={s.tomIkon} aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" d="M6 7h12l-1 13H7L6 7Zm3 0a3 3 0 0 1 6 0" /></svg>
          </span>
          <h1 className={s.rubrik}>Din kurv er tom</h1>
          <p>Læg noget i kurven først, så kommer du hertil, når du vil betale.</p>
          <Link className={s.tomKnapp} href="/kategorier">
            Find varer
          </Link>
        </div>
      </div>
    );
  }
  const kanBetale = raknad !== null && raknad.antal > 0;
  return (
    <div className={s.innehall}>
      <h1 className="sr-only">Kasse</h1>
      <div className={s.layout}>
        <form ref={form} className={s.formular} onSubmit={betal} noValidate>
          {[
            { nr: 1, titel: "Kontakt", felter: FELTER.slice(0, 2) },
            { nr: 2, titel: "Levering", felter: FELTER.slice(2) },
          ].map((trin) => (
            <section key={trin.nr} className={s.kort} aria-labelledby={`trin-${trin.nr}`}>
              <h2 className={s.steg} id={`trin-${trin.nr}`}>
                <span className={s.nr}>{trin.nr}</span>
                {trin.titel}
              </h2>
              <div className="dk-felter">
                {trin.felter.map((f) => {
                  const besk = vis(f.navn);
                  return (
                    <div key={f.navn} className={`${s.falt} dk-felt-${f.navn}`}>
                      <div className={`${s.faltRam}${besk ? ` ${s.faltRamFel}` : ""}`}>
                        <input
                          className={s.input}
                          id={`k-${f.navn}`}
                          name={f.navn}
                          type={f.type ?? "text"}
                          inputMode={f.mode}
                          autoComplete={f.auto}
                          placeholder=" "
                          required={!f.valgfri}
                          value={kunde[f.navn]}
                          aria-invalid={besk ? true : undefined}
                          aria-describedby={besk ? `f-${f.navn}` : undefined}
                          onChange={(e) => ret(f.navn, e.target.value)}
                          onBlur={() => {
                            proevFelt(f.navn);
                            if (f.navn === "mejl") gemKurven();
                          }}
                        />
                        <label className={s.etikett} htmlFor={`k-${f.navn}`}>
                          {f.etiket}
                        </label>
                      </div>
                      {besk && (
                        <p className={s.felText} id={`f-${f.navn}`} role="alert">
                          {besk}
                        </p>
                      )}
                      {f.navn === "mejl" && forslag && !besk && (
                        <p className={s.forslag}>
                          Mente du{" "}
                          <button type="button" onClick={() => ret("mejl", forslag)}>
                            {forslag}
                          </button>
                          ?
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              {trin.nr === 1 ? (
                <p className={s.betalNot}>Vi sender ordrebekræftelsen til din e-mail. Transportøren bruger dit telefonnummer.</p>
              ) : (
                <>
                  <p className={s.betalNot}>Vi leverer til hele Danmark undtagen Bornholm, Grønland og Færøerne.</p>
                  <label className={`${s.komIhag} dk-gemmig`}>
                    <input type="checkbox" name="gem" checked={gemMig} onChange={(e) => setGemMig(e.target.checked)} />
                    <span className={s.komIhagRuta} aria-hidden="true">
                      <svg width="12" height="12" viewBox="0 0 24 24">
                        <path fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7.5" />
                      </svg>
                    </span>
                    <span>Husk mine oplysninger i denne browser til næste gang</span>
                  </label>
                </>
              )}
            </section>
          ))}
          <section className={s.kort} aria-labelledby="trin-3">
            <h2 className={s.steg} id="trin-3">
              <span className={s.nr}>3</span>
              Betaling
            </h2>
            <p className={s.betalUnder}>
              <Laas bredde={12} />
              Alle betalinger er krypteret.
            </p>
            <div className={s.betalfalt} data-lage={felt}>
              {felt === "laddar" && (
                <div className={s.betalfaltLaddar} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
              )}
              <div ref={plads} />
              {felt === "fel" && (
                <p className={s.betalFel} role="alert">
                  Betalingsfeltet kunne ikke hentes. Slå en eventuel annonceblokering fra, og opdater siden.
                </p>
              )}
            </div>
            <p className={s.betalNot}>Beløbet bliver reserveret nu. Vi trækker først pengene, når hele ordren er sendt.</p>
          </section>
          <div className="dk-kasse-mobil">
            <section className={s.kort}>{raknad && <Oversigt raknad={raknad} leveranstid={leveranstid} />}</section>
          </div>
          <div className={s.betala}>
            {(besked || kurvfejl) && (
              <p className={s.betalFel} role="alert">
                {besked || kurvfejl}
              </p>
            )}
            <button type="submit" className={s.knapp} disabled={arbejder || !kanBetale || felt !== "redo"} aria-busy={arbejder}>
              {arbejder ? (
                <>
                  <span className={s.knappSnurr} aria-hidden="true" />
                  Vent et øjeblik …
                </>
              ) : (
                <>
                  <Laas bredde={16} />
                  Betal {kr(sum / 100)}
                </>
              )}
            </button>
            <p className={s.villkor}>
              Når du trykker på knappen, bestiller du varerne med pligt til at betale og accepterer vores{" "}
              <a href="/handelsbetingelser" {...NY_FANE}>
                handelsbetingelser
              </a>
              . Du har{" "}
              <a href="/returnering" {...NY_FANE}>
                fortrydelsesret
              </a>
              .
            </p>
          </div>
        </form>
        <aside className={s.sida2} aria-label="Din ordre">
          {raknad && <Oversigt raknad={raknad} leveranstid={leveranstid} />}
          <Kassetryghed leveranstid={leveranstid} returdage={returdage} />
          <RetligGaranti />
          <div className={s.betalMarken}>
            <Betalingsmaerker />
          </div>
        </aside>
      </div>
      <div className="dk-kasse-mobil">
        <div className={s.fortroendeMobil}>
          <Kassetryghed leveranstid={leveranstid} returdage={returdage} />
        </div>
        <RetligGaranti />
      </div>
    </div>
  );
}
