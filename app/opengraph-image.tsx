import { ImageResponse } from "next/og";
import { BildKub } from "@/components/bildlogga";
import { GEIST_500, GEIST_800, NEWSREADER_600, NEWSREADER_KURSIV_500 } from "@/lib/bildtypsnitt";

export const alt = "Fyndplats – Noga utvalda fynd till smarta priser";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const ORANGE = "#F47A35";
const ORANGE_DARK = "#C2410C";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "linear-gradient(135deg, #FFF8F2 0%, #FFFFFF 60%, #FFEDDE 100%)",
          padding: "80px 100px",
          fontFamily: "Geist",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 12,
            background: ORANGE,
            display: "flex",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <BildKub storlek={96} />
          <div
            style={{
              fontSize: 72,
              fontWeight: 800,
              color: "#1A1A1A",
              letterSpacing: "-0.02em",
              display: "flex",
            }}
          >
            Fyndplats
          </div>
        </div>

        <div
          style={{
            marginTop: 70,
            fontFamily: "Newsreader",
            fontSize: 100,
            fontWeight: 600,
            color: "#1A1A1A",
            lineHeight: 1,
            letterSpacing: "-0.026em",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ display: "flex" }}>Noga utvalda fynd,</div>
          <div style={{ display: "flex", color: ORANGE_DARK, fontStyle: "italic", fontWeight: 500 }}>tryggt köp.</div>
        </div>

        <div
          style={{
            marginTop: "auto",
            display: "flex",
            gap: 36,
            fontSize: 26,
            color: "#444",
            fontWeight: 500,
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ width: 12, height: 12, background: ORANGE_DARK, borderRadius: 6, display: "flex" }} /> Svensk e-handel
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ width: 12, height: 12, background: ORANGE_DARK, borderRadius: 6, display: "flex" }} /> Klarna, kort & Apple Pay
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ width: 12, height: 12, background: ORANGE_DARK, borderRadius: 6, display: "flex" }} /> Fri frakt över 499&nbsp;kr
          </span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Geist", data: GEIST_500.data(), weight: 500, style: "normal" },
        { name: "Geist", data: GEIST_800.data(), weight: 800, style: "normal" },
        { name: "Newsreader", data: NEWSREADER_600.data(), weight: 600, style: "normal" },
        { name: "Newsreader", data: NEWSREADER_KURSIV_500.data(), weight: 500, style: "italic" },
      ],
    },
  );
}
