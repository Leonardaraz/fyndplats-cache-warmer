"use client";
// Ved en udsolgt vare: én mail, når den er på lager igen.
import { useState } from "react";

const FEJL: Record<string, string> = {
  mejl: "Skriv din e-mailadresse, for eksempel navn@mail.dk.",
  paa_lager: "Varen er på lager igen. Genindlæs siden, så kan du købe den.",
  for_mange: "Vent et øjeblik, og prøv igen.",
};

export function GivBesked({ v, t }: { v: string; t: string | null }) {
  const [mejl, setMejl] = useState("");
  const [stand, setStand] = useState<"klar" | "sender" | "gemt">("klar");
  const [fejl, setFejl] = useState("");
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setStand("sender");
    setFejl("");
    try {
      const r = (await (await fetch("/api/besked", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ v, t, mejl }) })).json()) as { ok: boolean; kode?: string };
      if (r.ok) return setStand("gemt");
      setFejl(FEJL[r.kode ?? ""] ?? "Det gik ikke. Prøv igen om lidt.");
    } catch {
      setFejl("Det gik ikke. Prøv igen om lidt.");
    }
    setStand("klar");
  }
  if (stand === "gemt")
    return (
      <p className="dk-besked" role="status">
        Tak. Vi skriver til dig, når varen er på lager igen.
      </p>
    );
  return (
    <form className="dk-besked" onSubmit={send} noValidate>
      <label htmlFor="besked-mail">Få besked, når den er på lager igen</label>
      <div className="dk-besked-rad">
        <input id="besked-mail" type="email" autoComplete="email" inputMode="email" required value={mejl} onChange={(e) => setMejl(e.target.value)} aria-invalid={Boolean(fejl)} aria-describedby="besked-info" />
        <button type="submit" className="btn btn-primary" disabled={stand === "sender"}>
          Giv mig besked
        </button>
      </div>
      <p id="besked-info" className={fejl ? "dk-felt-fejl" : "dk-besked-info"} role={fejl ? "alert" : undefined}>
        {fejl || "Du får én mail, og så sletter vi din adresse."}
      </p>
    </form>
  );
}
