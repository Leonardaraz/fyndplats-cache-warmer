import Image from "next/image";
import Link from "next/link";
import { bildAdress } from "../../lib/dk/billede";
import type { Indlaeg } from "../../lib/dk/blog";

/** En guide på forsiden. Listen og guiderne selv bruger butikkens blogkort (components/blogg-kort.tsx). */
export function Blogkort({ p }: { p: Indlaeg }) {
  return (
    <Link className="prod blogg-kort" href={`/blog/${p.slug}`} prefetch={false}>
      <div className="pimg">{p.billede && <Image src={bildAdress(p.billede)} alt="" fill sizes="(min-width: 1000px) 267px, 46vw" style={{ objectFit: "cover" }} />}</div>
      <div className="pbody">
        <h3 className="pname">{p.overskrift}</h3>
        <p className="dk-blog-kort">{p.beskrivelse}</p>
      </div>
    </Link>
  );
}
