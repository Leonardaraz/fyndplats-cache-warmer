// Ramen för butikens textsidor.
import type { Metadata } from "next";
import { hamtaInstallningar } from "../../lib/dk/data";
import { sideMeta } from "../../lib/dk/seo";
import { Broedkrummer } from "./broedkrummer";
import { daNod } from "../../lib/dk/tekst-nod";

export const tekstMeta = (sti: string, titel: string, beskrivelse: string) => async (): Promise<Metadata> =>
  sideMeta({ sti, titel, beskrivelse, lage: (await hamtaInstallningar()).lage });

export function Side({ titel, led, children }: { titel: string; led?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="dk-side">
      <div className="container dk-smal">
        <Broedkrummer led={[{ navn: titel }]} />
        <h1 className="dk-h1">{titel}</h1>
        {led && <p className="dk-led">{daNod(led)}</p>}
        <div className="prose">{daNod(children)}</div>
      </div>
    </section>
  );
}
