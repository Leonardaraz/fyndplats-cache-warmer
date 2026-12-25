// Mellandagsreans skylt och snö (Leonard 2026-12-25). Bilderna är ritade i 3D
// (tools/tema/mellandagsrea.py) och hämtas av temats stil, så att de bara laddas när temat gäller.

/** Ordet "Mellandagsrea": "Mellandags" i butikens snitt över REA som en upplyst skylt. */
export function ReaSkylt() {
  return (
    <div className="mr-bara mr-skylt">
      <p className="mr-mellan">Mellandags<span className="sr-only">rea</span></p>
      <span className="mr-rea" aria-hidden="true" />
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
