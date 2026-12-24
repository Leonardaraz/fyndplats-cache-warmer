import Link from "next/link";
import { broedkrummer } from "../../lib/dk/seo";
import { jsonLdString } from "../../lib/seo";

export function Schema({ data }: { data: object | object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />;
}

export function Broedkrummer({ led, klasse = "crumbs" }: { led: { navn: string; sti?: string }[]; klasse?: string }) {
  return (
    <>
      <nav className={klasse} aria-label="Brødkrummer">
        <Link href="/">Forside</Link>
        {led.map((l) => (
          <span key={l.navn} className="dk-krumme">
            <span aria-hidden="true">/</span>
            {l.sti ? (
              <Link href={l.sti} prefetch={false}>
                {l.navn}
              </Link>
            ) : (
              <em>{l.navn}</em>
            )}
          </span>
        ))}
      </nav>
      <Schema data={broedkrummer(led)} />
    </>
  );
}
