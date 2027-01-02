import Image from "next/image";
import Link from "next/link";
import { bildAdress } from "../../lib/dk/billede";
import { GUIDER, type Indlaeg } from "../../lib/dk/blog";

/** Vejen fra det, der sælges, til guiden om det. Reglen står i guiderOm (lib/dk/blog.ts). */
export function Guidelinks({ guider }: { guider: Indlaeg[] }) {
  if (guider.length === 0) return null;
  return (
    <nav className="dk-guidelinks" aria-label="Guider">
      {guider.map((p) => (
        <Link key={p.slug} href={`/blog/${p.slug}`} prefetch={false}>
          {p.billede && (
            <Image src={bildAdress(p.billede)} alt="" width={64} height={64} sizes="64px" style={{ objectPosition: `50% ${(GUIDER[p.slug]?.[1] ?? 0.5) * 100}%` }} />
          )}
          <span className="dk-guidelinks-tekst">
            <span className="dk-guidelinks-slags">Guide</span>
            <span className="dk-guidelinks-navn">{p.overskrift}</span>
          </span>
          <span className="dk-guidelinks-pil" aria-hidden="true">
            →
          </span>
        </Link>
      ))}
    </nav>
  );
}
