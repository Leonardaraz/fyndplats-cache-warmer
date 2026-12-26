"use client";
import { useEffect } from "react";

export default function Fejl({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <section className="sec">
      <div className="container dk-smal">
        <h1 className="dk-h1">Siden kunne ikke vises</h1>
        <p>Der skete en fejl hos os. Prøv igen om lidt.</p>
        <p className="dk-knap">
          <button type="button" className="btn btn-primary" onClick={reset}>
            Prøv igen
          </button>
        </p>
      </div>
    </section>
  );
}
