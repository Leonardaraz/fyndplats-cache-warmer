import type { MattUppgifter } from "../lib/spec-facets";

// Produktsidans måttsektion (Leonard 2026-12-06): en enkel, generisk lådskiss
// med de tre måtten och en tabell med måtten, vikten och materialet ur varans
// egna specifikationer (lib/spec-facets.ts, mattUppgifter). Skissen är inte
// skalenlig och visas bara när alla tre måtten finns. Texterna räknas ut på
// servern, så att läsaren av specifikationerna inte följer med till webbläsaren.

export function MattSektion({ matt }: { matt: MattUppgifter }) {
  const s = matt.skiss;
  return (
    <div className="pdp-section pdp-matt">
      <h2>Mått</h2>
      {s && (
        <svg
          className="pdp-matt-skiss"
          viewBox="0 26 320 172"
          role="img"
          aria-label={`Skiss med måtten: ${s.forsta.etikett.toLowerCase()} ${s.forsta.text}, ${s.andra.etikett.toLowerCase()} ${s.andra.text}, ${s.hojd.etikett.toLowerCase()} ${s.hojd.text}`}
        >
          {/* Lådan: framsida, ovansida och högersida. */}
          <path className="ms-topp" d="M52 74 L202 74 L262 36 L112 36 Z" />
          <path className="ms-sida" d="M202 74 L262 36 L262 116 L202 154 Z" />
          <rect className="ms-fram" x="52" y="74" width="150" height="80" />
          {/* Måttlinjer med ändstreck. */}
          <path className="ms-linje" d="M52 170 L202 170 M52 164 L52 176 M202 164 L202 176" />
          <path className="ms-linje" d="M212 162 L272 124 M209 157 L215 167 M269 119 L275 129" />
          <path className="ms-linje" d="M36 74 L36 154 M30 74 L42 74 M30 154 L42 154" />
          <text className="ms-text" x="127" y="189" textAnchor="middle">{s.forsta.text}</text>
          <text className="ms-text" x="250" y="162" textAnchor="start">{s.andra.text}</text>
          <text className="ms-text" x="24" y="114" textAnchor="middle" transform="rotate(-90 24 114)">{s.hojd.text}</text>
        </svg>
      )}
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
