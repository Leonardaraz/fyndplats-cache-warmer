/** Stängkrysset i alla paneler: menyn, korgen, favoriterna, filtren, kategorilistan och
 *  bildvisningen. Ritat, inte tecknet ✕: det hämtas ur telefonens eget symboltypsnitt och
 *  ser olika ut på iPhone, Android och Windows. */
export function Kryss({ storlek = 20 }: { storlek?: number }) {
  return (
    <svg width={storlek} height={storlek} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
