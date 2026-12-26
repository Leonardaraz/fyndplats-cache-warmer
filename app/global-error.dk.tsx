"use client"; // Fejlgrænser skal være klientkomponenter.

// Den sidste sikring: fejl i selve rodlayoutet, som error.dk.tsx ligger inden i og ikke kan
// fange. Filen erstatter hele siden, så den har sin egen <html> og ingen stilfil. Uden den
// viser Next sin egen side på engelsk. Samme side som i den svenske butik.
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <html lang="da">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          background: "#fff",
          color: "#1c1917",
          font: "16px/1.6 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          textAlign: "center",
        }}
      >
        <title>Noget gik galt – Fyndplats</title>
        <main style={{ maxWidth: 440 }}>
          <p style={{ margin: "0 0 8px", fontSize: 13, letterSpacing: ".08em", textTransform: "uppercase", color: "#78716c" }}>
            Fyndplats
          </p>
          <h1 style={{ margin: "0 0 12px", fontSize: 26, lineHeight: 1.25 }}>Noget gik galt</h1>
          <p style={{ margin: "0 0 24px", color: "#57534e" }}>
            En uventet fejl gjorde, at siden ikke kunne vises. Prøv igen. Det går næsten altid over af sig selv.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => unstable_retry()}
              style={{
                padding: "12px 22px",
                borderRadius: 999,
                border: "none",
                background: "#C2410C",
                color: "#fff",
                fontWeight: 600,
                fontSize: 15,
                cursor: "pointer",
              }}
            >
              Prøv igen
            </button>
            {/* Hela sidan ska hämtas på nytt efter en krasch, så här duger inte next/link. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                padding: "12px 22px",
                borderRadius: 999,
                border: "1px solid #e7e5e4",
                color: "#1c1917",
                fontWeight: 600,
                fontSize: 15,
                textDecoration: "none",
              }}
            >
              Til forsiden
            </a>
          </div>
          {error.digest && (
            <p style={{ marginTop: 22, fontSize: 13, color: "#78716c" }}>
              Fejlkode: <code>{error.digest}</code>
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
