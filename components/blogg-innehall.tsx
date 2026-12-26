"use client";
// Innehållet bredvid ett inlägg på datorn: en spalt som följer med och visar
// var man är. Telefonens innehåll är en vanlig <details> i sidan.
import { useEffect, useRef, useState } from "react";

export function BloggInnehall({ delar }: { delar: { id: string; text: string }[] }) {
  const [har, setHar] = useState("");
  const vantar = useRef(0);
  useEffect(() => {
    // Den sista rubriken som har passerat strax under sidhuvudet är där man är.
    const mat = () => {
      vantar.current = 0;
      let nu = "";
      for (const d of delar) {
        const el = document.getElementById(d.id);
        if (el && el.getBoundingClientRect().top < 190) nu = d.id;
      }
      setHar(nu);
    };
    const vid = () => { if (!vantar.current) vantar.current = requestAnimationFrame(mat); };
    vid();
    window.addEventListener("scroll", vid, { passive: true });
    return () => { window.removeEventListener("scroll", vid); cancelAnimationFrame(vantar.current); vantar.current = 0; };
  }, [delar]);
  return (
    <nav aria-label="Innehåll">
      <b>Innehåll</b>
      <ol>
        {delar.map((d) => <li key={d.id}><a href={`#${d.id}`} aria-current={har === d.id ? "true" : undefined}>{d.text}</a></li>)}
      </ol>
    </nav>
  );
}
