/**
 * Gør det samme ved alle, et hold ad gangen. 335 billeder tegnet på én gang fryser en telefon i
 * et halvt sekund (målt 2027-01-02). Tyve ad gangen mærkes ikke.
 */
export function iHold<T>(alle: Iterable<T>, adGangen: number, goer: (en: T) => void, senere: (f: () => void) => void = (f) => void setTimeout(f)): void {
  const koe = [...alle];
  const naeste = () => {
    for (const en of koe.splice(0, adGangen)) goer(en);
    if (koe.length) senere(naeste);
  };
  naeste();
}
