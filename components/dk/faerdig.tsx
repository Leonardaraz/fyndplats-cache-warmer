"use client";
// Efter betalningen: frågar servern tills ordern är bekräftad, och går då till ordern.
import Link from "next/link";
import { useEffect, useState } from "react";
import s from "../../app/kassa/kassa.module.css";
import { maal } from "../../lib/dk/maaling";
import { tomKorgen } from "./kurv";

type Svar = { status: "ok" | "venter" | "ikke_betalt" | "ukendt"; kroner?: number };

export function Faerdig({ ordre, noegle }: { ordre: string; noegle: string }) {
  const [lage, setLage] = useState<"venter" | "lang" | "ikke_betalt">("venter");
  useEffect(() => {
    let slut = false;
    const start = Date.now();
    const spoerg = async (): Promise<void> => {
      const j = await fetch("/api/kasse/status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ordre, noegle }) })
        .then((r) => (r.ok ? (r.json() as Promise<Svar>) : null))
        .catch(() => null);
      if (slut) return;
      if (j?.status === "ok") {
        tomKorgen();
        maal("koeb", { kroner: j.kroner ?? 0 });
        try {
          sessionStorage.removeItem("fp-kasse");
        } catch {
          // Privat läge.
        }
        return location.replace(`/ordre?o=${encodeURIComponent(ordre)}&k=${encodeURIComponent(noegle)}&tak=1`);
      }
      if (j?.status === "ikke_betalt" || j?.status === "ukendt") return setLage("ikke_betalt");
      if (Date.now() - start > 25_000) setLage("lang");
      setTimeout(() => void spoerg(), Date.now() - start > 25_000 ? 5000 : 1500);
    };
    void spoerg();
    return () => {
      slut = true;
    };
  }, [ordre, noegle]);
  return (
    <div className={s.klarYta}>
      <div className={s.klarKort} role="status">
        {lage === "ikke_betalt" ? (
          <>
            <h1 className={s.rubrik}>Betalingen blev ikke gennemført</h1>
            <p>Der er ikke trukket penge. Varerne ligger stadig i din kurv.</p>
            <p>
              <Link className={s.knappSekundar} href="/kasse">
                Prøv igen
              </Link>
            </p>
          </>
        ) : (
          <>
            <h1 className={s.rubrik}>Vi bekræfter din betaling …</h1>
            <p>{lage === "lang" ? "Det tager lidt længere tid end normalt. Du kan lukke siden: vi sender ordrebekræftelsen på e-mail, så snart betalingen er bekræftet." : "Det tager kun et øjeblik. Luk ikke siden."}</p>
          </>
        )}
      </div>
    </div>
  );
}
