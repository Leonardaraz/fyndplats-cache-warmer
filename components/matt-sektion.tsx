"use client";
import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { MattUppgifter } from "../lib/spec-facets";
import type { MattFoto } from "../lib/foto-matt";
import { ETIKETT, etikettBredd, mattRitning } from "../lib/foto-matt-analys";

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
// servern kunnat rita den rent (lib/foto-ritning.ts), i den stil Leonard valde
// av tre ("3D-studion"): varans eget foto i ljus lerton under konturen och de
// inre linjerna, en mjuk skugga under varan och en ljus studiobakgrund. Fotot
// och strecken ligger i samma ruta, så måttlinjerna hamnar likadant. Blir
// ritningen rörig visas fotot i färg, utan streck.
//
// Måttlinjerna som på en måttritning: hjälplinjer från varans kanter, pilar i
// ändarna och måttet i en vit etikett (ETIKETT i lib/foto-matt-analys.ts).
//
// ☠️ Wix svarar ibland 400 första gången en ny storlek av en bild begärs
// (mätt 2026-12-06: w_266 gav 400, sekunden efter 200). Ett trasigt foto
// under ritningen visade då webbläsarens ikon för trasig bild och en ram. Ett
// foto som inte laddar döljs: ritningen står kvar ensam, och utan ritning
// döljs hela figuren så att bara tabellen står kvar. React spelar inte upp
// ett fel som kom före hydreringen, så fotot läses av en gång efter start
// (samma fälla som i components/ProductReviews.tsx).
//
// På datorn är figuren 30 % större (FIGUR_DATOR), annars blev den liten i sin
// ruta. Fotots sizes följer med, så att det aldrig förstoras upp.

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
const r1 = (n: number) => Math.round(n * 10) / 10;
/** En pil, 6 lång och 6 bred, med spetsen i (x, y) och riktad mot (dx, dy). */
const pil = (x: number, y: number, dx: number, dy: number) =>
  `M${x} ${y}L${r1(x + dx * 6 - dy * 3)} ${r1(y + dy * 6 - dx * 3)}L${r1(x + dx * 6 + dy * 3)} ${r1(y + dy * 6 + dx * 3)}Z`;

/** Hur mycket större figuren är från 761 px (som `.pmf-ruta` i app/globals.css). */
const FIGUR_DATOR = 1.3;

function MattBild({ foto, vagrat, lodrat }: { foto: MattFoto; vagrat: string; lodrat: string }) {
  const [fotoFel, setFotoFel] = useState(false);
  const bildRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      const im = bildRef.current?.querySelector("img");
      if (im && im.complete && im.naturalWidth === 0 && im.currentSrc) setFotoFel(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const { ruta, bild, vagrat: v, lodrat: l } = mattRitning(foto.format, foto.ram, vagrat, lodrat);
  const mittX = r1((v.x1 + v.x2) / 2);
  const mittY = r1((l.y1 + l.y2) / 2);
  // Varans nederkant och vänsterkant: där hjälplinjerna börjar och skuggan ligger.
  const golv = l.y2;
  const vanster = v.x1;
  const halv = ETIKETT.hojd / 2;
  const bv = etikettBredd(vagrat);
  const bl = etikettBredd(lodrat);
  const r = foto.ritning;
  if (fotoFel && !r) return null;
  return (
    <figure className={r ? "pdp-matt-foto pmf-ritad" : "pdp-matt-foto"} aria-hidden="true">
      <div className="pmf-ruta" style={{ "--pmf-w": `${ruta.w}px`, aspectRatio: `${ruta.w} / ${ruta.h}` } as CSSProperties}>
        {!fotoFel && (
          <div
            ref={bildRef}
            className="pmf-bild"
            style={{
              left: andel(bild.x - ruta.x, ruta.w),
              top: andel(bild.y - ruta.y, ruta.h),
              width: andel(bild.w, ruta.w),
              height: andel(bild.h, ruta.h),
            }}
          >
            <Image
              src={foto.src}
              alt=""
              fill
              sizes={`(min-width: 761px) ${Math.ceil(bild.w * FIGUR_DATOR)}px, ${Math.ceil(bild.w)}px`}
              onError={() => setFotoFel(true)}
            />
          </div>
        )}
        <svg viewBox={`${ruta.x} ${ruta.y} ${ruta.w} ${ruta.h}`}>
          {r && (
            <>
              <defs>
                <radialGradient id="pmf-skugga">
                  <stop offset="0" stopColor="#1c1c1c" stopOpacity=".2" />
                  <stop offset=".55" stopColor="#1c1c1c" stopOpacity=".08" />
                  <stop offset="1" stopColor="#1c1c1c" stopOpacity="0" />
                </radialGradient>
              </defs>
              <ellipse
                cx={mittX}
                cy={r1(golv - 1)}
                rx={r1((v.x2 - v.x1) / 2)}
                ry={r1(Math.max(4, (v.x2 - v.x1) * 0.05))}
                fill="url(#pmf-skugga)"
              />
              <g transform={`translate(${bild.x} ${bild.y}) scale(${skala(bild.w, r.w)} ${skala(bild.h, r.h)})`}>
                {r.inre && <path className="pmf-inre" d={r.inre} vectorEffect="non-scaling-stroke" />}
                <path className="pmf-kontur" d={r.kontur} vectorEffect="non-scaling-stroke" />
              </g>
            </>
          )}
          <path
            className="pmf-hjalp"
            d={`M${v.x1} ${r1(golv + 3)}V${r1(v.y + 4)}M${v.x2} ${r1(golv + 3)}V${r1(v.y + 4)}M${r1(vanster - 3)} ${l.y1}H${r1(l.x - 4)}M${r1(vanster - 3)} ${l.y2}H${r1(l.x - 4)}`}
          />
          <path className="pmf-linje" d={`M${r1(v.x1 + 5)} ${v.y}H${r1(v.x2 - 5)}M${l.x} ${r1(l.y1 + 5)}V${r1(l.y2 - 5)}`} />
          <path className="pmf-pil" d={pil(v.x1, v.y, 1, 0) + pil(v.x2, v.y, -1, 0) + pil(l.x, l.y1, 0, 1) + pil(l.x, l.y2, 0, -1)} />
          <rect className="pmf-lapp" x={r1(mittX - bv / 2)} y={r1(v.y - halv)} width={bv} height={ETIKETT.hojd} rx={halv} />
          <text className="pmf-text" x={mittX} y={v.y} dy="0.36em" textAnchor="middle">
            {vagrat}
          </text>
          <g transform={`rotate(-90 ${l.x} ${mittY})`}>
            <rect className="pmf-lapp" x={r1(l.x - bl / 2)} y={r1(mittY - halv)} width={bl} height={ETIKETT.hojd} rx={halv} />
            <text className="pmf-text" x={l.x} y={mittY} dy="0.36em" textAnchor="middle">
              {lodrat}
            </text>
          </g>
        </svg>
      </div>
    </figure>
  );
}
