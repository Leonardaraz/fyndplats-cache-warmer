"use client";
// Ét felt med flydende etiket, som i kassen.
import s from "../../app/kassa/kassa.module.css";

interface Feltdata {
  id: string;
  navn: string;
  etiket: string;
  vaerdi: string;
  fejl?: string;
  type?: string;
  auto?: string;
  /** Et stort felt til flere linjer. */
  langt?: boolean;
  skift(vaerdi: string): void;
}

export function Felt({ id, navn, etiket, vaerdi, fejl, type = "text", auto = "off", langt, skift }: Feltdata) {
  const faelles = { id, name: navn, autoComplete: auto, placeholder: " ", value: vaerdi, "aria-invalid": fejl ? true : undefined, "aria-describedby": fejl ? `${id}-fejl` : undefined } as const;
  return (
    <div className={s.falt}>
      <div className={`${s.faltRam}${fejl ? ` ${s.faltRamFel}` : ""}`}>
        {langt ? (
          <textarea className={`${s.input} dk-langfelt`} rows={6} {...faelles} onChange={(e) => skift(e.target.value)} />
        ) : (
          <input className={s.input} type={type} {...faelles} onChange={(e) => skift(e.target.value)} />
        )}
        <label className={s.etikett} htmlFor={id}>
          {etiket}
        </label>
      </div>
      {fejl && (
        <p className={s.felText} id={`${id}-fejl`} role="alert">
          {fejl}
        </p>
      )}
    </div>
  );
}
