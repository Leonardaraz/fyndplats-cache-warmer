/**
 * Räknar något en gång per hämtad katalog i stället för en gång per sida.
 *
 * Nyckeln är själva listorna: en ny hämtning ger nya listor, och då räknas allt
 * om. De gamla svaren försvinner med de gamla listorna (WeakMap). Ett fel
 * sparas inte. Svaret delas av alla sidor, så ingen får ändra i det.
 *
 * ☠️ Bara för uträkningar som enbart beror på varorna och kategorierna. Beror
 * svaret på dagen, besökaren eller en inställning hör det inte hit.
 */
export function perKatalog<P extends object, C extends object, T>(rakna: (varor: P, kategorier: C) => T): (varor: P, kategorier: C) => T {
  const minne = new WeakMap<P, WeakMap<C, { svar: T }>>();
  return (varor, kategorier) => {
    let perLista = minne.get(varor);
    if (!perLista) minne.set(varor, (perLista = new WeakMap()));
    const fanns = perLista.get(kategorier);
    if (fanns) return fanns.svar;
    const svar = rakna(varor, kategorier);
    perLista.set(kategorier, { svar });
    return svar;
  };
}
