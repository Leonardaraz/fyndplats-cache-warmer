// Rutan som den flytande till-toppen-knappen täcker (components/backtotop.tsx),
// skriven som rootMargin för ett IntersectionObserver mot fönstret: fönstret
// krymps till knappens egen ruta, och det som skär rutan ligger under knappen.
//
// Läses ur knappens right, bottom, bredd och höjd i stället för ur
// getBoundingClientRect: den dolda knappen är förskjuten 12 px nedåt
// (translateY), och rutan ska vara densamma när knappen är dold som när den syns.
//
// Ren modul utan importer: node --test kör den direkt.

export function knappensRuta(hoger: number, botten: number, bredd: number, hojd: number, vyBredd: number, vyHojd: number): string {
  const topp = vyHojd - botten - hojd;
  const vanster = vyBredd - hoger - bredd;
  return `${-topp}px ${-hoger}px ${-botten}px ${-vanster}px`;
}
