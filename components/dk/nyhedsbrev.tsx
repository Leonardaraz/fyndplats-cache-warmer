"use client";
// Nyhedsbrevet: feltet på forsiden, og siden bag linkene i mailene.
import { useState } from "react";

const FEJL: Record<string, string> = {
  mejl: "Skriv din e-mailadresse, for eksempel navn@mail.dk.",
  samtykke: "Sæt kryds i feltet, så vi må skrive til dig.",
  for_mange: "Vent et øjeblik, og prøv igen.",
};
const IGEN = "Det gik ikke. Prøv igen om lidt.";
const send = async (krop: object): Promise<{ ok: boolean; kode?: string }> => {
  try {
    return (await (await fetch("/api/nyhedsbrev", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(krop) })).json()) as { ok: boolean; kode?: string };
  } catch {
    return { ok: false };
  }
};

/** `samtykke` er teksten, der bliver gemt som bevis. Feltet er aldrig krydset af på forhånd. */
export function Nyhedsbrev({ samtykke, sted }: { samtykke: string; sted: "forside" | "side" }) {
  const [mejl, setMejl] = useState("");
  const [ja, setJa] = useState(false);
  const [stand, setStand] = useState<"klar" | "sender" | "sendt">("klar");
  const [fejl, setFejl] = useState("");
  async function tilmeld(e: React.FormEvent) {
    e.preventDefault();
    if (stand === "sender") return;
    if (!mejl.trim()) return setFejl(FEJL.mejl);
    if (!ja) return setFejl(FEJL.samtykke);
    setStand("sender");
    setFejl("");
    const r = await send({ handling: "tilmeld", mejl, ja, sted });
    setStand(r.ok ? "sendt" : "klar");
    if (!r.ok) setFejl(FEJL[r.kode ?? ""] ?? IGEN);
  }
  return (
    <div className="nl dk-nyhed">
      <h2>Få tilbud og gode råd på mail</h2>
      <p className="nl-sub">Vi skriver, når der er gode tilbud, nye varer eller en ny guide. Du kan afmelde dig, når du vil.</p>
      {stand === "sendt" ? (
        <div className="nl-done" role="status">
          <p>Se i din indbakke, og tryk på knappen i mailen. Så er du tilmeldt.</p>
          <p className="dk-nyhed-note">Er du allerede tilmeldt, får du ingen mail.</p>
        </div>
      ) : (
        <form className="nl-form" onSubmit={tilmeld} noValidate>
          <div className="nl-row">
            <input className="nl-input" type="email" name="email" autoComplete="email" inputMode="email" required aria-label="Din e-mailadresse" placeholder="Din e-mailadresse" value={mejl} onChange={(e) => (setMejl(e.target.value), setFejl(""))} aria-invalid={fejl === FEJL.mejl} aria-describedby={fejl ? "nyhed-fejl" : undefined} />
            <button type="submit" className="nl-btn" disabled={stand === "sender"} aria-busy={stand === "sender"}>
              Tilmeld
            </button>
          </div>
          <label className="nl-consent">
            <input type="checkbox" name="ja" checked={ja} onChange={(e) => (setJa(e.target.checked), setFejl(""))} aria-invalid={fejl === FEJL.samtykke} />
            <span>{samtykke}</span>
          </label>
          {fejl && (
            <p className="nl-err" id="nyhed-fejl" role="alert">
              {fejl}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

const SVAR = {
  bekraeft: { spoerg: "Tryk på knappen, så er du tilmeldt nyhedsbrevet.", knap: "Bekræft tilmelding", tak: "Tak. Du er tilmeldt nyhedsbrevet." },
  afmeld: { spoerg: "Vil du ikke have flere nyhedsbreve fra os?", knap: "Afmeld nyhedsbrevet", tak: "Du er afmeldt. Vi sender dig ikke flere nyhedsbreve." },
} as const;

/** Bag linkene i mailene. Kunden trykker selv: ellers ville et mailprogram, der henter linket, svare for hende. */
export function Nyhedssvar({ handling, id, mejl, samtykke }: { handling: keyof typeof SVAR; id: string; mejl: string; samtykke: string }) {
  const [stand, setStand] = useState<"klar" | "sender" | "gjort" | "ukendt" | "fejl">("klar");
  const t = SVAR[handling];
  if (stand === "gjort")
    return (
      <p className="callout" role="status">
        {t.tak}
      </p>
    );
  if (stand === "ukendt")
    return handling === "bekraeft" ? (
      <>
        <p className="callout" role="alert">
          Linket virker ikke længere. Tilmeld dig igen herunder.
        </p>
        <Nyhedsbrev samtykke={samtykke} sted="side" />
      </>
    ) : (
      <p className="callout" role="alert">
        Vi kan ikke finde tilmeldingen. Skriv til {mejl}, så afmelder vi dig.
      </p>
    );
  return (
    <div className="callout dk-nyhedssvar">
      <p>{t.spoerg}</p>
      <button
        type="button"
        className="btn btn-primary"
        disabled={stand === "sender"}
        aria-busy={stand === "sender"}
        onClick={async () => {
          setStand("sender");
          const r = await send({ handling, id });
          setStand(r.ok ? "gjort" : r.kode && r.kode !== "fejl" ? "ukendt" : "fejl");
        }}
      >
        {t.knap}
      </button>
      {stand === "fejl" && (
        <p className="dk-felt-fejl" role="alert">
          {IGEN}
        </p>
      )}
    </div>
  );
}
