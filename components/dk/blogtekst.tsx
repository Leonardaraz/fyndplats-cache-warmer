// Et indlægs brødtekst. Varer, der er udsolgt eller taget af, bliver sprunget over.
import Link from "next/link";
import { Fragment } from "react";
import { blokke, indeni } from "../../lib/dk/blog";
import type { Kort } from "../../lib/dk/katalog";
import { Varekort } from "./varekort";
import { daTekst } from "../../lib/dk/tekst";

const Tekst = ({ t }: { t: string }) => (
  <>
    {indeni(t).map((b, i) => (
      <Fragment key={i}>{typeof b === "string" ? daTekst(b) : "fed" in b ? <strong>{daTekst(b.fed)}</strong> : <Link href={b.til}>{daTekst(b.tekst)}</Link>}</Fragment>
    ))}
  </>
);

export function Blogtekst({ tekst, kort }: { tekst: string; kort: (adresse: string) => Kort | undefined }) {
  return blokke(tekst).map((b, i) => {
    if (b.slags === "overskrift") return b.niveau === 2 ? <h2 key={i}>{daTekst(b.tekst)}</h2> : <h3 key={i}>{daTekst(b.tekst)}</h3>;
    if (b.slags === "afsnit") return <p key={i}><Tekst t={b.tekst} /></p>;
    if (b.slags === "liste") {
      const punkter = b.punkter.map((p) => <li key={p}><Tekst t={p} /></li>);
      return b.ordnet ? <ol key={i}>{punkter}</ol> : <ul key={i}>{punkter}</ul>;
    }
    if (b.slags === "tabel")
      return (
        <div key={i} className="blog-tabell" role="region" aria-label={`Tabel: ${b.hoved.join(", ")}`} tabIndex={0}>
          <table>
            <thead><tr>{b.hoved.map((c) => <th key={c} scope="col">{daTekst(c)}</th>)}</tr></thead>
            <tbody>{b.raekker.map((r) => <tr key={r.join("|")}>{r.map((c, j) => <td key={j}><Tekst t={c} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    const varer = b.adresser.flatMap((a) => kort(a) ?? []).filter((k) => k.iLager);
    return varer.length ? <div key={i} className="prodgrid listgrid dk-blogvarer">{varer.map((k) => <Varekort key={k.id} k={k} />)}</div> : null;
  });
}
