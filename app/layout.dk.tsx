// Rotlayouten i den danska butiken.
//
// ☠️ Det danska bygget innehåller BARA filer som slutar på .dk.tsx och .dk.ts
// (pageExtensions i next.config.ts). Ingen svensk sida, inget svenskt jobb och
// ingen svensk rutt finns i det, och inga danska sidor finns i det svenska.

import type { Metadata } from "next";
import { Geist } from "next/font/google";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import "./dk.css";
import { BackToTop } from "../components/backtotop";
import { KurvProvider, KurvSkuffe } from "../components/dk/kurv";
import { Sidefod, Sidehoved } from "../components/dk/ramme";
import { DK } from "../lib/dk/butik";
import { hamtaFund, hamtaInstallningar, hamtaKatalog } from "../lib/dk/data";
import { visasForGoogle } from "../lib/dk/katalog";
import { tillatelser } from "../lib/dk/lage";
import { menyAv } from "../lib/dk/menu";
import { robots } from "../lib/dk/seo";
import { RENS_ADRESSE_SKRIPT } from "../lib/dk/rens-adresse";
import { tilbud } from "../lib/dk/tilbud";
import { ANKARE_HOPP_SKRIPT } from "../lib/ankare-hopp";
import { IOS_FOKUSZOOM_SKRIPT } from "../lib/ios-fokuszoom";
import { IOS_FORSKJUTNING_SKRIPT } from "../lib/ios-forskjutning";
import { SIDBYTE_SKRIPT } from "../lib/sidbyte";
import { WIX_BILD_IGEN_SKRIPT } from "../lib/wix-bild-igen";

const geist = Geist({ variable: "--font-sans", subsets: ["latin"] });
// Samma rubriktypsnitt och mått som i app/layout.tsx.
const rubrik = localFont({
  variable: "--font-display",
  src: [
    { path: "./typsnitt/newsreader-rak.woff2", weight: "500 700", style: "normal" },
    { path: "./typsnitt/newsreader-kursiv.woff2", weight: "500 600", style: "italic" },
  ],
  display: "swap",
  declarations: [{ prop: "size-adjust", value: "106%" }],
  adjustFontFallback: false,
  fallback: ["'Newsreader Reserv'", "'Newsreader Reserv N'"],
});

/** Menyn finns på varje sida. Utan det här låg villkoren och de andra fasta sidorna kvar i ett år. */
export const revalidate = 86400;

const BESKRIVELSE = "Køb møbler, havemøbler, drivhuse og udstyr til hjemmet. Priser i danske kroner med moms og gratis levering.";

export async function generateMetadata(): Promise<Metadata> {
  const { lage } = await hamtaInstallningar();
  return {
    metadataBase: new URL(DK.adress),
    title: { default: "Fyndplats – møbler, have og udstyr til hjemmet", template: "%s | Fyndplats" },
    description: BESKRIVELSE,
    openGraph: { type: "website", locale: "da_DK", siteName: "Fyndplats" },
    robots: robots(lage),
  };
}

export default async function Rod({ children }: { children: React.ReactNode }) {
  const [butik, installningar, fund] = await Promise.all([hamtaKatalog(), hamtaInstallningar(), hamtaFund()]);
  const { kop } = tillatelser(installningar.lage);
  // ☠️ Stängd hos Vercel utan lösenord: då finns ingen inloggning, och ingen får se något.
  const lukket = installningar.lage === "stangd" && Boolean(process.env.VERCEL) && !process.env.BUTIK_LOSEN;
  const traad = menyAv(butik);
  return (
    <html lang="da" data-scroll-behavior="smooth" className={`${geist.variable} ${rubrik.variable}`}>
      <head>
        <link rel="preconnect" href="https://static.wixstatic.com" />
      </head>
      <body>
        {/* Samma skript som i app/layout.tsx, där skälen står. De körs innan React har startat. */}
        <script dangerouslySetInnerHTML={{ __html: RENS_ADRESSE_SKRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: IOS_FOKUSZOOM_SKRIPT }} />
        <div className="sidbyte" aria-hidden="true" />
        <script dangerouslySetInnerHTML={{ __html: SIDBYTE_SKRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: IOS_FORSKJUTNING_SKRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: WIX_BILD_IGEN_SKRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: ANKARE_HOPP_SKRIPT }} />
        <a className="hoppa" href="#indhold">
          Gå til indholdet
        </a>
        {lukket ? (
          <main id="indhold" className="wrap">
            <h1>Butikken er ikke åben endnu</h1>
          </main>
        ) : (
        <KurvProvider kop={kop}>
          <Sidehoved traad={traad} kop={kop} oppnar={installningar.oppnar} />
          <main id="indhold" tabIndex={-1}>
            {children}
          </main>
          <Sidefod traad={traad} tilbud={visasForGoogle(tilbud(butik.kort.values()))} fund={fund.length > 0} />
          {kop && <KurvSkuffe leveranstid={installningar.leveranstid} returdage={installningar.returdage} />}
          <BackToTop etikett="Til toppen af siden" />
        </KurvProvider>
        )}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
