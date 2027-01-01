// app/email-logo/route.tsx
//
// PNG logo for transactional emails. Apple Mail (especially mobile) won't
// render SVG, and email clients ignore CSS `filter` — so we ship a real PNG
// with the wordmark already in the right color for the dark header bar.
//
// Served at https://www.fyndplats.se/email-logo with Content-Type image/png.
// Cached aggressively because every transactional email pulls this URL.

import { ImageResponse } from "next/og";
import { BildKub } from "@/components/bildlogga";
import { GEIST_800 } from "@/lib/bildtypsnitt";

export const runtime = "edge";
export const contentType = "image/png";

const HEADER_BG = "#222018";

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 18,
          background: HEADER_BG,
          padding: "0 24px",
          fontFamily: "Geist",
        }}
      >
        <BildKub storlek={56} />
        <div
          style={{
            fontSize: 56,
            fontWeight: 800,
            color: "#FFFFFF",
            letterSpacing: "-0.02em",
            display: "flex",
          }}
        >
          Fyndplats
        </div>
      </div>
    ),
    {
      width: 600,
      height: 140,
      fonts: [{ name: "Geist", data: GEIST_800.data(), weight: 800, style: "normal" }],
      headers: {
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    },
  );
}
