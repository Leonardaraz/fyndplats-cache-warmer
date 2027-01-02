"use client";
// EU:s harmoniserade meddelande om den lagstadgade garantin. En mening på varusidan,
// i korgen och i kassan, och hela meddelandet visas vid ett klick (kommissionens
// riktlinjer 2026, avsnitt 2.3). Bilden är kommissionens egen fil och får inte ändras.

import { useRef } from "react";
import { Kryss } from "../kryss";

const TEKST =
  "Retlig garanti på mindst to år for varer, der sælges i Den Europæiske Union. Forbrugere kan gøre deres rettigheder gældende, hvis varer ikke svarer til beskrivelsen eller ikke fungerer efter hensigten. " +
  "Sælgerne er ansvarlige for enhver mangel, der eksisterede på det tidspunkt, hvor varerne blev leveret, og som viser sig inden for den retlige garantiperiode. Sælgere skal i en sådan situation tilbyde gratis reparation eller gratis omlevering, " +
  "i nogle tilfælde et forholdsmæssigt afslag i prisen eller fuld tilbagebetaling. Hvis du modtager mangelfulde varer: kontakt sælgeren så hurtigt som muligt, og fremlæg bevis for købet.";

export function RetligGaranti({ klasse = "dk-garanti" }: { klasse?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={klasse} onClick={() => dialog.current?.showModal()}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l7 3v5.5c0 4.3-2.9 7.7-7 9.5-4.1-1.8-7-5.2-7-9.5V6z" />
          <path d="M9 12l2.2 2.2L15.5 10" />
        </svg>
        <span>Dine rettigheder efter den retlige garanti</span>
      </button>
      <dialog ref={dialog} className="dk-dialog" aria-label="Retlig garanti" onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}>
        <button type="button" className="dk-dialog-luk" onClick={() => dialog.current?.close()} aria-label="Luk">
          <Kryss storlek={18} />
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element -- kommissionens fil ska visas oförändrad */}
        <img src="/dk/retlig-garanti.svg" alt={TEKST} width={595} height={842} loading="lazy" />
        <p>
          <a href="https://europa.eu/youreurope/garantier" target="_blank" rel="noopener noreferrer">
            Læs mere på europa.eu/youreurope/garantier
          </a>
        </p>
      </dialog>
    </>
  );
}
