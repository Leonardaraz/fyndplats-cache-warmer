"use client";
// Login uden adgangskode: først mailen, så koden. Linket i mailen åbner siden med `token`,
// og kunden trykker selv: ellers ville et mailprogram, der henter linket, bruge det op.
import { useRouter } from "next/navigation";
import { useState } from "react";
import stil from "../../app/konto/konto.module.css";

const FEJL: Record<string, string> = {
  mejl: "Skriv din e-mailadresse, for eksempel navn@mail.dk.",
  kode: "Koden passer ikke. Se efter i mailen, og prøv igen.",
  udloebet: "Koden gælder ikke længere. Bed om en ny.",
  for_mange: "Der er prøvet for mange gange. Vent en time, og prøv igen.",
  lukket: "Login er lukket lige nu.",
};
const send = async (sti: string, krop: object): Promise<{ ok: boolean; kode?: string }> => {
  try {
    return (await (await fetch(sti, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(krop) })).json()) as { ok: boolean; kode?: string };
  } catch {
    return { ok: false };
  }
};

export function KontoLogin({ token }: { token?: string }) {
  const [trin, setTrin] = useState<"mejl" | "kode">("mejl");
  const [mejl, setMejl] = useState("");
  const [kode, setKode] = useState("");
  const [venter, setVenter] = useState(false);
  const [fejl, setFejl] = useState("");
  const [brugt, setBrugt] = useState(false);

  async function koer(sti: string, krop: object, efter: () => void) {
    setVenter(true);
    setFejl("");
    const r = await send(sti, krop);
    setVenter(false);
    if (r.ok) efter();
    else setFejl(FEJL[r.kode ?? ""] ?? "Det gik ikke. Prøv igen om lidt.");
    return r.ok;
  }
  const router = useRouter();
  // Serveren skal læse den nye kage, så siden hentes på ny.
  const inde = () => {
    router.push("/konto");
    router.refresh();
  };
  const bed = () => koer("/api/konto/kode", { mejl }, () => setTrin("kode"));
  const besked = fejl ? (
    <p id="konto-fejl" className="dk-felt-fejl" role="alert">
      {fejl}
    </p>
  ) : null;

  if (token && !brugt)
    return (
      <div className="dk-konto-login">
        <button type="button" className="btn btn-primary" disabled={venter} onClick={async () => setBrugt(!(await koer("/api/konto/ind", { token }, inde)))}>
          Log ind på Min konto
        </button>
      </div>
    );
  if (trin === "kode")
    return (
      <form
        className="dk-konto-login"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void koer("/api/konto/ind", { mejl, kode }, inde);
        }}
      >
        <p>
          Vi har sendt en kode til <strong>{mejl}</strong>. Den gælder i 15 minutter.
        </p>
        <label htmlFor="konto-kode">Kode fra mailen</label>
        <input id="konto-kode" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus value={kode} onChange={(e) => setKode(e.target.value)} aria-invalid={Boolean(fejl)} aria-describedby={fejl ? "konto-fejl" : undefined} />
        {besked}
        <button type="submit" className="btn btn-primary" disabled={venter}>
          Log ind
        </button>
        <button type="button" className="dk-tekstknap" disabled={venter} onClick={() => setTrin("mejl")}>
          Brug en anden adresse, eller få en ny kode
        </button>
      </form>
    );
  return (
    <form
      className="dk-konto-login"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void bed();
      }}
    >
      <label htmlFor="konto-mail">Din e-mailadresse</label>
      <input id="konto-mail" type="email" autoComplete="email" inputMode="email" required value={mejl} onChange={(e) => setMejl(e.target.value)} aria-invalid={Boolean(fejl)} aria-describedby={fejl ? "konto-fejl" : "konto-info"} />
      {besked}
      <button type="submit" className="btn btn-primary" disabled={venter}>
        Send mig en kode
      </button>
      <p id="konto-info" className="dk-besked-info">
        Der er ingen adgangskode at huske. Brug samme adresse, som når du handler, så finder vi dine ordrer.
      </p>
    </form>
  );
}

export function LogUd() {
  const router = useRouter();
  return (
    <button type="button" className={stil.utknapp} onClick={() => void send("/api/konto/ud", {}).then(() => router.refresh())}>
      Log ud
    </button>
  );
}
