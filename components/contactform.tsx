"use client";
import { useState } from "react";
import { ProduktValjare, useValdProdukt } from "./kontakt-produkt";

type Status = "idle" | "sending" | "sent" | "error";
type Falt = "fornamn" | "efternamn" | "epost" | "meddelande";

const EPOST = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Vad som sägs när ett fält fattas, i formulärets ordning. */
const KRAV: [Falt, string][] = [
  ["fornamn", "Skriv ditt förnamn."],
  ["efternamn", "Skriv ditt efternamn."],
  ["epost", "Ange en giltig e-postadress."],
  ["meddelande", "Skriv ditt meddelande."],
];

export function ContactForm() {
  const [f, setF] = useState({ fornamn: "", efternamn: "", epost: "", meddelande: "", hp: "" });
  const [status, setStatus] = useState<Status>("idle");
  const [fattas, setFattas] = useState<[Falt, string] | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setF({ ...f, [k]: e.target.value });
    if (fattas?.[0] === k) setFattas(null);
  };
  const fel = (k: Falt) => (fattas?.[0] === k ? <span className="cform-fel" role="alert">{fattas[1]}</span> : null);
  const ogiltigt = (k: Falt) => fattas?.[0] === k || undefined;

  // Produkten frågan gäller (components/kontakt-produkt.tsx): förvald från
  // produktsidans flik "Kontakta oss" eller vald i formulärets sökning. Bara
  // slugen och valets id skickas; servern slår upp resten (app/api/contact).
  const vald = useValdProdukt();
  // Namnet tacket visar, taget när meddelandet skickades.
  const [skickadOm, setSkickadOm] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "sending") return;
    const brist = KRAV.find(([k]) => (k === "epost" ? !EPOST.test(f.epost.trim()) : !f[k].trim()));
    setFattas(brist ?? null);
    if (brist) {
      (e.currentTarget.elements.namedItem(brist[0]) as HTMLElement | null)?.focus();
      return;
    }
    setStatus("sending");
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...f, produkt: vald.produkt?.slug, variant: vald.valtId }),
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error("send_failed");
      setStatus("sent");
      setSkickadOm(vald.produkt?.namn ?? null);
      setF({ fornamn: "", efternamn: "", epost: "", meddelande: "", hp: "" });
    } catch {
      setStatus("error");
    } finally {
      clearTimeout(t);
    }
  }

  if (status === "sent") {
    return (
      <div className="callout" role="status" aria-live="polite">
        <p><strong>Tack för ditt meddelande!</strong> Vi har tagit emot det och återkommer normalt inom 24 timmar (vardagar 09–17).</p>
        {skickadOm && <p className="kprod-kvitto">Frågan gäller {skickadOm}.</p>}
      </div>
    );
  }

  return (
    <form className="cform" onSubmit={submit} noValidate>
      <div className="row">
        <label>Förnamn<input name="fornamn" autoComplete="given-name" required aria-invalid={ogiltigt("fornamn")} value={f.fornamn} onChange={set("fornamn")} />{fel("fornamn")}</label>
        <label>Efternamn<input name="efternamn" autoComplete="family-name" required aria-invalid={ogiltigt("efternamn")} value={f.efternamn} onChange={set("efternamn")} />{fel("efternamn")}</label>
      </div>
      <label>E-post<input type="email" name="epost" autoComplete="email" required aria-invalid={ogiltigt("epost")} value={f.epost} onChange={set("epost")} />{fel("epost")}</label>
      <ProduktValjare vald={vald} />
      <label>Meddelande<textarea name="meddelande" rows={5} required aria-invalid={ogiltigt("meddelande")} value={f.meddelande} onChange={set("meddelande")} />{fel("meddelande")}</label>

      {/* Honeypot — dolt för människor, fylls av bottar. Icke-semantiskt namn +
          autoComplete="off" så att webbläsar-/lösenordshanterar-autofyll inte
          råkar fylla det åt en riktig kund (skulle annars tappa meddelandet). */}
      <input
        type="text"
        name="hp_field"
        tabIndex={-1}
        autoComplete="off"
        value={f.hp}
        onChange={set("hp")}
        aria-hidden="true"
        style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
      />

      <button className="buy" type="submit" disabled={status === "sending"}>
        {status === "sending" ? "Skickar…" : "Skicka meddelande"}
      </button>

      {status === "error" && (
        <p className="cform-fel" role="alert">
          Något gick fel när meddelandet skulle skickas. Försök igen, eller mejla oss direkt på{" "}
          <a href="mailto:info@fyndplats.com">info@fyndplats.com</a>.
        </p>
      )}
    </form>
  );
}
