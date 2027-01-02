// Stjernerne ved en omtale. Tallet står altid ved siden af, så de er kun pynt.
export function Stjerner({ snit, klasse = "" }: { snit: number; klasse?: string }) {
  const fyldt = Math.round((Math.max(0, Math.min(5, snit)) / 5) * 1000) / 10;
  return (
    <span className={`rev-stars ${klasse}`} aria-hidden="true">
      <span className="rev-stars-bg">★★★★★</span>
      <span className="rev-stars-fg" style={{ width: `${fyldt}%` }}>
        ★★★★★
      </span>
    </span>
  );
}
