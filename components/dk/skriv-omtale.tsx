"use client";
// Kundens egen omtale af en vare i ordren. Stjernerne er radioknapper, så de virker med
// tastatur og skærmlæser.
import { useId, useState } from "react";
import { MAX_TEKST, provAnmeldelse } from "../../lib/dk/anmeldelse";

const ORD = ["", "Slet ikke god", "Mindre god", "Okay", "God", "Meget god"];

export function SkrivOmtale({ o, k, v, navn, forrige }: { o: string; k: string; v: string; navn: string; forrige?: { stjerner: number; tekst: string } }) {
  const id = useId();
  const [aaben, setAaben] = useState(false);
  const [stjerner, setStjerner] = useState(forrige?.stjerner ?? 0);
  const [peget, setPeget] = useState(0);
  const [tekst, setTekst] = useState(forrige?.tekst ?? "");
  const [stand, setStand] = useState<"klar" | "sender" | "gemt">("klar");
  const [fejl, setFejl] = useState("");
  const vist = peget || stjerner;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (stand === "sender") return;
    const p = provAnmeldelse({ stjerner, tekst });
    if (!p.ok) return setFejl(p.fejl);
    setStand("sender");
    setFejl("");
    try {
      const r = await fetch("/api/omtale", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ o, k, v, stjerner, tekst }) });
      const j = (await r.json().catch(() => null)) as null | { ok?: boolean; fejl?: string };
      if (j?.ok) return setStand("gemt");
      setFejl(j?.fejl ?? "Vi kunne ikke gemme din omtale lige nu. Prøv igen om lidt.");
    } catch {
      setFejl("Vi fik ikke forbindelse. Prøv igen om lidt.");
    }
    setStand("klar");
  }

  if (stand === "gemt")
    return (
      <p className="dk-omtale-tak" role="status">
        Tak for din omtale af {navn}. Den er på siden om lidt.
      </p>
    );
  if (!aaben)
    return (
      <button type="button" className="btn btn-ghost" onClick={() => setAaben(true)} aria-label={`${forrige ? "Ret din omtale" : "Skriv en omtale"} af ${navn}`}>
        {forrige ? "Ret din omtale" : "Skriv en omtale"}
      </button>
    );
  return (
    <form className="rf-card dk-skriv-omtale" onSubmit={send} noValidate>
      <fieldset className="rf-stars">
        <legend className="rf-legend">Hvor mange stjerner giver du?</legend>
        <div className="rf-star-row" onMouseLeave={() => setPeget(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className={`rf-star${n <= vist ? " rf-star-on" : ""}`} onMouseEnter={() => setPeget(n)}>
              <input type="radio" name={id} value={n} checked={stjerner === n} onChange={() => setStjerner(n)} />
              <span aria-hidden="true">★</span>
              <span className="rf-sr">{n} af 5 stjerner</span>
            </label>
          ))}
        </div>
        <span className="rf-rating-word" aria-hidden="true">
          {ORD[vist] || "\u00a0"}
        </span>
      </fieldset>
      <label className="rf-label" htmlFor={`${id}-t`}>
        Hvad synes du om varen?
      </label>
      <textarea id={`${id}-t`} className="rf-textarea" rows={5} maxLength={MAX_TEKST} value={tekst} onChange={(e) => setTekst(e.target.value)} aria-invalid={Boolean(fejl)} aria-describedby={`${id}-i`} />
      <p id={`${id}-i`} className={fejl ? "rf-error" : "dk-besked-info"} role={fejl ? "alert" : undefined}>
        {fejl || "Vi viser omtalen med dine initialer. Vi viser alle omtaler, også de kritiske."}
      </p>
      <button type="submit" className="btn btn-primary" disabled={stand === "sender"} aria-busy={stand === "sender"}>
        Send omtale
      </button>
    </form>
  );
}
