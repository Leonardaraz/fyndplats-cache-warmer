import Image from "next/image";
import type { MattUppgifter } from "../lib/spec-facets";
import type { MattFoto } from "../lib/foto-matt";
import { mattRitning } from "../lib/foto-matt-analys";

// Produktsidans måttsektion (Leonard 2026-12-06): varans egen huvudbild med
// måttlinjer runt varan, och en tabell med måtten, vikten och materialet ur
// varans egna specifikationer (lib/spec-facets.ts, mattUppgifter).
//
// Linjerna ritas runt varans ram i bilden, som servern läst ur en liten kopia
// (lib/foto-matt.ts). Spärrarna står i lib/foto-matt-analys.ts; klarar bilden
// dem inte är `foto` null och bara tabellen visas. Den vågräta linjen bär det
// första måttet och den lodräta höjden; det tredje står i tabellen. Bilden är
// ofta tagen snett, så linjerna visar ungefär var måtten går, och talen är
// varans egna. Figuren upprepar tabellen och döljs därför för skärmläsare.
//
// Bilden visas som en ritning (Leonard 2026-12-06: "mer som i ritnings") när
// servern kunnat rita den rent (lib/foto-ritning.ts): konturen och de inre
// linjerna som vektorer i samma ruta som fotot skulle ha haft, så att
// måttlinjerna hamnar likadant. Annars visas fotot.

export function MattSektion({ matt, foto }: { matt: MattUppgifter; foto: MattFoto | null }) {
  const s = matt.skiss;
  return (
    <div className="pdp-section pdp-matt">
      <h2>Mått</h2>
      {s && foto && <MattBild foto={foto} vagrat={s.forsta.text} lodrat={s.hojd.text} />}
      <dl className="pdp-matt-tabell">
        {matt.rader.map((r) => (
          <div key={r.etikett}>
            <dt>{r.etikett}</dt>
            <dd>{r.varde}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const andel = (del: number, helt: number) => `${(del / helt) * 100}%`;
const skala = (till: number, fran: number) => Math.round((till / fran) * 1e4) / 1e4;

function MattBild({ foto, vagrat, lodrat }: { foto: MattFoto; vagrat: string; lodrat: string }) {
  const { ruta, bild, vagrat: v, lodrat: l } = mattRitning(foto.format, foto.ram, vagrat, lodrat);
  const mittX = (v.x1 + v.x2) / 2;
  const mittY = (l.y1 + l.y2) / 2;
  const r = foto.ritning;
  return (
    <figure className={r ? "pdp-matt-foto pmf-ritad" : "pdp-matt-foto"} aria-hidden="true">
      <div className="pmf-ruta" style={{ maxWidth: `${ruta.w}px`, aspectRatio: `${ruta.w} / ${ruta.h}` }}>
        {!r && (
          <div
            className="pmf-bild"
            style={{
              left: andel(bild.x - ruta.x, ruta.w),
              top: andel(bild.y - ruta.y, ruta.h),
              width: andel(bild.w, ruta.w),
              height: andel(bild.h, ruta.h),
            }}
          >
            <Image src={foto.src} alt="" fill sizes={`${Math.ceil(bild.w)}px`} />
          </div>
        )}
        <svg viewBox={`${ruta.x} ${ruta.y} ${ruta.w} ${ruta.h}`}>
          {r && (
            <g transform={`translate(${bild.x} ${bild.y}) scale(${skala(bild.w, r.w)} ${skala(bild.h, r.h)})`}>
              {r.inre && <path className="pmf-inre" d={r.inre} vectorEffect="non-scaling-stroke" />}
              <path className="pmf-kontur" d={r.kontur} vectorEffect="non-scaling-stroke" />
            </g>
          )}
          <path
            className="pmf-linje"
            d={`M${v.x1} ${v.y}H${v.x2}M${v.x1} ${v.y - 5}v10M${v.x2} ${v.y - 5}v10M${l.x} ${l.y1}V${l.y2}M${l.x - 5} ${l.y1}h10M${l.x - 5} ${l.y2}h10`}
          />
          <text className="pmf-text" x={mittX} y={v.y} dy="0.35em" textAnchor="middle">
            {vagrat}
          </text>
          <text className="pmf-text" x={l.x} y={mittY} dy="0.35em" textAnchor="middle" transform={`rotate(-90 ${l.x} ${mittY})`}>
            {lodrat}
          </text>
        </svg>
      </div>
    </figure>
  );
}
