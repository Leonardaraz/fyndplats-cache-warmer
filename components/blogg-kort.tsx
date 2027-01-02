// Ett inlägg som kort: i listan på /blogg och under "Läs vidare".
import { BloggBild } from "./blogg-bild";
import { PrefetchLink } from "./prefetch-link";

export type BloggKortData = { url: string; titel: string; ingress: string; datum: string; iso: string; amne: string; amneNamn: string; cover: string };

export function BloggKort({ kort, sizes, stor = false, prio = false, dold = false, rubrik: Rubrik = "h2", ingress = true, las = "Läs inlägget" }: {
  kort: BloggKortData;
  sizes: string;
  /** Det senaste inlägget, med bilden bredvid texten. */
  stor?: boolean;
  prio?: boolean;
  dold?: boolean;
  rubrik?: "h2" | "h3";
  ingress?: boolean;
  las?: string;
}) {
  const klass = ["bk", stor && "bk-stor", dold && "bk-dold"].filter(Boolean).join(" ");
  return (
    <PrefetchLink className={klass} href={kort.url}>
      {/* Rubriken säger vad inlägget handlar om, så bilden är tyst för en skärmläsare. */}
      <div className="bk-bild">{kort.cover && <BloggBild cover={kort.cover} alt="" sizes={sizes} prio={prio} />}</div>
      <div className="bk-text">
        <span className="bk-rad">
          <span className="bk-amne">{kort.amneNamn}</span>
          {kort.datum && <time dateTime={kort.iso}>{kort.datum}</time>}
        </span>
        <Rubrik className="bk-titel">{kort.titel}</Rubrik>
        {ingress && kort.ingress && <span className="bk-ingress">{kort.ingress}</span>}
        {stor && (
          <span className="bk-las">
            {las}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </span>
        )}
      </div>
    </PrefetchLink>
  );
}
