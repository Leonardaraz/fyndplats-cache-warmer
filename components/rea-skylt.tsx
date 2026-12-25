// Mellandagsreans skylt och snö (Leonard 2026-12-25). Bilderna är ritade i 3D
// (tools/tema/mellandagsrea/). Snön hämtas av temats stil, så att den bara laddas när temat gäller.

/** Ordet "Mellandagsrea": "Mellandags" i butikens snitt över REA som en upplyst skylt. */
export function ReaSkylt() {
  return (
    <div className="mr-bara mr-skylt">
      <p className="mr-mellan">Mellandags<span className="sr-only">rea</span></p>
      {/* En bild i sidan och inte en bakgrund i stilen: webbläsaren hittar den direkt, och
          kommer den inte fram står REA kvar som text. Sidan bär den bara under rean. */}
      <div className="mr-rea" aria-hidden="true">
        <picture>
          <source type="image/avif" media="(max-width:880px)" srcSet="/tema/mellandag-rea-liten.avif" />
          <source type="image/avif" srcSet="/tema/mellandag-rea.avif" />
          <source type="image/webp" media="(max-width:880px)" srcSet="/tema/mellandag-rea-liten.webp" />
          <img src="/tema/mellandag-rea.webp" alt="REA" width={1120} height={472} fetchPriority="high" decoding="async" />
        </picture>
      </div>
    </div>
  );
}

/** Snön som faller, och drivan som sidan tar vid i. */
export function ReaSno() {
  return (
    <>
      <div className="mr-bara mr-sno" aria-hidden="true"><i /><i /></div>
      <div className="mr-bara mr-mark" aria-hidden="true" />
    </>
  );
}
