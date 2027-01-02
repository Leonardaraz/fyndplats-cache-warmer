"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { SHIMMER_BLUR } from "../lib/lqip";
import { tightFillUrl } from "../lib/wix-image";
import { wixHjalteLoader, wixRutaLoader, zoomAdress } from "../lib/hjalte-loader";
import { KORTBILD_MINSTA_BREDD, kortbildFor, wixUtbredd } from "../lib/hjaltebild-varm";
import { wixMediaKey } from "../lib/wix-media-key";
import { altForImage } from "../lib/image-alt";
import { nearWindow, prefersDataSaving } from "../lib/gallery-preload";
import { kanZooma, zoomSkala } from "../lib/zoom-bild";
import { langdTal, langdText, valjKalla, type ProduktVideo } from "../lib/produkt-video";
import { HERO_SIZES, TILE_SIZES } from "../lib/bild-sizes";
import { lasSidan } from "../lib/las-sidan";
import { Kryss } from "./kryss";

// LCP-fix (Leonards rapport: hjältebilden låg blank 1–2 s). Huvudbilden gick
// tidigare via Vercels bildoptimerare (/_next/image), som KALLSTARTAR per ny
// bild — första besöket på en produkt fick vänta på att servern optimerade.
// Wix-CDN:n kan själv leverera en exakt-storlek, center-fylld webp via en
// transform-URL (samma mekanism som blur-miniatyren i lib/lqip). Genom att peka
// huvudbildens loader dit hämtas LCP-elementet direkt från Wix globala CDN,
// redan webp och rätt storlek — ingen optimerar-kallstart i kritiska vägen.
// Huvudbildens laddare står i lib/hjalte-loader.ts: förhämtningen vid tryck
// på ett produktkort (lib/hjaltebild-varm.ts) måste bygga exakt samma adress.
// `preload` på initiala lagret (LCP-bilden) genererar <link rel=preload> i
// <head> via SAMMA loader → webbläsaren förladdar rätt URL. fetchPriority
// sätts SEPARAT: next/image härleder den inte ur preload/priority, så utan
// den saknade både länken och <img> fetchpriority=high (SEO-granskningen
// 2026-07-31). OBS: `priority` är utfasad i Next 16 till förmån för `preload`
// — och de två får inte kombineras (get-img-props kastar).

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// Så länge ska muspekaren vila på huvudbilden innan förstoringens skarpa fil
// börjar hämtas: en mus som bara passerar på väg någon annanstans hämtar inget.
const FORVARM_ZOOM_MS = 150;

// Så länge får en tryckt bilds stora fil på sig innan bildrutans fil visas i
// dess ställe (effekten "Rätt bild direkt"). Kortare än snurrans fördröjning i
// app/globals.css (0,25 s), så att snurran aldrig blinkar till först.
const FORHAND_PAUS_MS = 120;

/** En redan hämtad bild som bakgrund i ett lager, under lagrets egen fil. */
const somBakgrund = (url: string) => ({
  backgroundImage: `url("${url.replace(/"/g, "%22")}")`,
  backgroundSize: "cover",
  backgroundPosition: "center",
});

// Hjältelagrens sizes (HERO_SIZES, lib/bild-sizes.ts) — desktopkolumnen är FAST
// 544 px (.container 1180 − padding 52 − gap 40, ÷2; box-sizing:border-box), och
// bilden innanför ramen 542 px. Sedan 2026-11-25 hämtas den i EXAKT den bredden
// (542 på en vanlig skärm, 1084 på en med dubbel täthet) och ritas pixel för
// pixel; därför zoomar den inte längre vid hover (app/globals.css). Delas med
// lightboxens baslager så det VÄLJER SAMMA srcset-kandidat som hjälten →
// öppning är en ren cache-träff. Bildrutorna under hjälten har TILE_SIZES. Om
// calc() och Nexts regex: se lib/bild-sizes.ts.
const MAX_TILES = 12;

// Spekulativ förladdning avstängd? (Data Saver / 2g — se lib/gallery-preload.)
const skipSpeculative = (): boolean =>
  prefersDataSaving((navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection);

// Schemalägg på browser-idle, med AVBRYTBARHET: grann-förladdningen retriggas
// vid varje bildbyte, så cleanup-funktionen måste kunna avboka ett fönster som
// inte hunnit köra (annars ligger inaktuella fönster kvar efter en snabb
// svepserie — ofarligt men onödigt). Safari saknar requestIdleCallback →
// setTimeout-fallback: aldrig tidigare än 300 ms (samma post-LCP-marginal som
// förladdningen alltid haft — Safari är butikens största mobilväg), djupare
// idle proportionellt senare (timeout/5 → 600 ms för bulk-fasen).
const onIdle = (cb: () => void, timeout: number): (() => void) => {
  const w = window as unknown as {
    requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (w.requestIdleCallback) {
    const id = w.requestIdleCallback(cb, { timeout });
    return () => w.cancelIdleCallback?.(id);
  }
  const t = setTimeout(cb, Math.max(300, timeout / 5));
  return () => clearTimeout(t);
};

export function Gallery({
  images,
  alt,
  imageAlts,
  mainBlur,
  active: activeProp,
  onActiveChange,
  eagerCount,
  variantImageIndices,
  behallRutor,
  glomVisad,
  video,
}: {
  images: string[];
  alt: string;
  // Wix alt-texter per bild (mediaKey → altText). Nyckeln är bildens fil-id, så
  // mappningen håller även om listan filtreras/omordnas. Saknas en bild faller
  // altForImage tillbaka på "<produktnamn> – bild N".
  imageAlts?: Record<string, string>;
  mainBlur?: string;
  active?: number;
  onActiveChange?: (i: number) => void;
  // Galleri-index som tillhör den VALDA varianten → markeras med ram så man ser
  // att just de bilderna hör till varianten. Tom/utelämnad = ingen markering.
  variantImageIndices?: number[];
  // Antal bilder från början som ska bakgrundsförladdas efter LCP (variant-
  // bilderna ligger först). Default: alla. Övriga (svep-bara galleriextrabilder,
  // t.ex. instruktioner) mountas lazy vid första visning så vi inte slösar band-
  // bredd på bilder pickern aldrig hoppar till. OBS: styr bara BULK-fasen (Fas 2)
  // — grann-fönstret runt aktiv bild (Fas 1) värms alltid, även vid eagerCount=1,
  // så svep 3, 4, … är varma också på produkter utan bildvarianter.
  eagerCount?: number;
  // Rita bildraden även när just den här listan bara har en bild. Produktsidan
  // sätter den när en färg med en enda bild valts på en sida med fler: annars
  // försvann raden, och väljaren hoppade ~90 px upp under fingret på mobil
  // (hammocköverdraget, 2026-10-01).
  behallRutor?: boolean;
  // Räknas upp av produktsidan när valet kom ur adressen (annonslänk). Då ska
  // den förvalda färgens bild INTE ligga kvar tills den rätta laddat; rutan
  // står hellre tom (med skimmer) en stund än visar fel färg.
  glomVisad?: number;
  // Produktens video (lib/produkt-video.ts). Egen ruta i bildraden och spelas
  // över hjältebilden. Aldrig en post i `images`: variantvalet, förladdningen och
  // helskärmen räknar index i bildlistan.
  video?: ProduktVideo | null;
}) {
  const imgs = images.filter(Boolean);
  // Index (i `images`) som tillhör den valda varianten → ram-markeras i thumb-raden.
  const variantSet = new Set(variantImageIndices || []);
  const [activeInternal, setActiveInternal] = useState(0);
  const controlled = activeProp !== undefined;
  // Inom listan. Byter kunden färg monteras ett nytt galleri (key) med färre
  // bilder, och föräldern skickar i första renderingen index ur det gamla. Ett
  // index utanför listan gav inget baslager (det ger .gmain sin höjd), och
  // hjälten föll ihop till 72 px (Mongar-tältet, Grå 20D, 2026-10-01).
  const active = clamp(controlled ? activeProp! : activeInternal, 0, Math.max(0, imgs.length - 1));

  const setActive = useCallback(
    (v: number | ((a: number) => number)) => {
      const cur = controlled ? activeProp! : activeInternal;
      const next = typeof v === "function" ? (v as (a: number) => number)(cur) : v;
      if (onActiveChange) onActiveChange(next);
      if (!controlled) setActiveInternal(next);
    },
    [controlled, activeProp, activeInternal, onActiveChange]
  );

  const [lightbox, setLightbox] = useState(false);
  // Transform-modell för lightbox-zoom: skala + panorering (px). Ersätter den
  // gamla origin/scale-toggeln så att pinch-zoom, panorering och dubbeltapp kan
  // dela samma tillstånd. scale 1 = oförstorad.
  const [view, setView] = useState({ s: 1, x: 0, y: 0 });
  const resetView = useCallback(() => setView({ s: 1, x: 0, y: 0 }), []);
  const main = imgs[active] || imgs[0] || "";

  // ── Förstoringens skarpa bild (Leonard 2026-12-10) ──────────────────────────
  // Två lager. Basen är huvudbildens EXAKTA fil (samma laddare och sizes, alltså
  // en cache-träff som syns direkt). Den skarpa är originalets egen storlek,
  // hela bilden, q_90 (zoomAdress, lib/zoom-bild.ts). Mätt på www före bytet:
  //   - den skarpa var fill/w_1600,q_72: förstorad och beskuren (arkivskåpets
  //     1200 × 1500 blev 1600 × 1600), och Aosoms 2000 px användes inte;
  //   - klickzoomen var alltid 2,5 gånger: 1,15 skärmpixlar per bildpixel i 1x
  //     och 2,31 i 2x;
  //   - den skarpa tonades in först efter laddning, så bläddra-och-zooma visade
  //     basen förstorad 2,5 gånger i 0,3–0,8 s.
  // Nu:
  //   - den skarpa hämtas och avkodas (new Image + decode) när förstoringen
  //     öppnas, och på datorn för nästa bild när den är klar;
  //   - zoomen väntar på den (snurra) och förstorar aldrig mer än filen räcker
  //     till: som mest en bildpixel per skärmpixel (zoomSkala, devicePixelRatio);
  //   - räcker filen inte till en synlig zoom (under ZOOM_MINST) går det inte att
  //     zooma, och pekaren och nyp-tipset säger det.
  // Sparläge (datasparläge, 2g): ingen förladdning. Den skarpa hämtas när man
  // zoomar, och zoomen väntar på den.
  // Nyckeln är huvudbildens adress (`main`), inte den skarpa filens.
  const [zoomFiler, setZoomFiler] = useState<Record<string, { b: number; h: number } | "fel">>({});
  const zoomLaddas = useRef(new Set<string>());
  // Prioriteten sätts före adressen (en pågående hämtning byter inte): "high"
  // för filen kunden väntar på eller strax klickar fram, "low" för nästa bild.
  const laddaZoom = useCallback((src: string, prio: "high" | "low") => {
    if (!src || zoomLaddas.current.has(src)) return;
    zoomLaddas.current.add(src);
    const im = new window.Image();
    im.decoding = "async";
    im.setAttribute("fetchpriority", prio);
    const klar = () => setZoomFiler((f) => ({ ...f, [src]: { b: im.naturalWidth, h: im.naturalHeight } }));
    const fel = () => {
      // Ett nytt försök när man zoomar nästa gång.
      zoomLaddas.current.delete(src);
      setZoomFiler((f) => ({ ...f, [src]: "fel" }));
    };
    // decode() saknas i mycket gamla webbläsare, och Safari har avvisat den för
    // bilder som ändå laddats: då avgör load-händelsen och bildens mått.
    const laddad = new Promise<void>((ja, nej) => { im.onload = () => ja(); im.onerror = () => nej(); });
    laddad.catch(() => {}); // hanterad nedan; utan detta loggas ett avvisat löfte innan decode() svarat
    im.src = zoomAdress(src);
    (typeof im.decode === "function" ? im.decode().catch(() => laddad) : laddad).then(
      () => (im.naturalWidth > 0 ? klar() : fel()),
      fel,
    );
  }, []);
  const zoomFil = zoomFiler[main];
  const skarpKlar = Boolean(zoomFil && zoomFil !== "fel");
  // Zoom som väntar på den skarpa filen: klickpunkten relativt scenens mitt och
  // scenens storlek vid klicket.
  type VantandeZoom = { src: string; px: number; py: number; b: number; h: number };
  const [vantarZoom, setVantarZoom] = useState<VantandeZoom | null>(null);
  // Nyp innan den skarpa filen är klar: snurran visas tills den är det.
  const [nypVantar, setNypVantar] = useState<string | null>(null);
  const lbStageRef = useRef<HTMLDivElement>(null);
  /** Hur mycket den skarpa filen räcker till i förstoringens ruta just nu. */
  const zoomGrans = useCallback((scen: { width: number; height: number }): number => {
    const fil = zoomFiler[main];
    return fil && fil !== "fel" ? zoomSkala(fil.b, fil.h, scen.width, scen.height, window.devicePixelRatio || 1) : 1;
  }, [zoomFiler, main]);
  // Den väntande zoomen avgörs under renderingen, inte i en effekt: stängd
  // förstoring eller en annan bild släpper den, en klar fil gör zoomen. Samma
  // mönster som glomVisad nedan (React: "adjusting state when a prop changes").
  if (vantarZoom) {
    const fil = zoomFiler[vantarZoom.src];
    if (!lightbox || vantarZoom.src !== main) setVantarZoom(null);
    else if (fil) {
      setVantarZoom(null);
      const s = fil === "fel" ? 1 : zoomSkala(fil.b, fil.h, vantarZoom.b, vantarZoom.h, window.devicePixelRatio || 1);
      if (kanZooma(s)) setView({ s, x: -vantarZoom.px * (s - 1), y: -vantarZoom.py * (s - 1) });
    }
  }
  if (nypVantar && !lightbox) setNypVantar(null);
  const snurrar = Boolean(vantarZoom) || (nypVantar === main && !skarpKlar && zoomFil !== "fel");
  /** En fil som felade förra gången får ett nytt försök (bara i en händelse). */
  const glomFel = () => {
    if (zoomFil === "fel") setZoomFiler((f) => { const n = { ...f }; delete n[main]; return n; });
  };
  // Förladdning: bilden man står på, och på datorn nästa när den är klar. På
  // telefonen bara bilden man står på: filerna väger 0,05–0,65 MB.
  useEffect(() => {
    if (!lightbox || !main || skipSpeculative()) return;
    laddaZoom(main, "high");
    if (skarpKlar && imgs.length > 1 && window.matchMedia?.("(pointer: fine)").matches) {
      laddaZoom(imgs[(active + 1) % imgs.length], "low");
    }
  }, [lightbox, main, active, imgs, skarpKlar, laddaZoom]);
  // Förstoringens ruta och skärmens täthet, mätta när rutan ändras (öppning,
  // fönster, webbläsarzoom). Räcker bilden till en synlig zoom? Okänt (filen
  // laddas, rutan inte mätt) = ja, så att klicket väntar på filen i stället för
  // att ingenting händer.
  const [scen, setScen] = useState<{ b: number; h: number; dpr: number } | null>(null);
  useEffect(() => {
    const el = lbStageRef.current;
    if (!lightbox || !el) return;
    const mat = () => setScen({ b: el.clientWidth, h: el.clientHeight, dpr: window.devicePixelRatio || 1 });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(mat);
    ro?.observe(el);
    window.addEventListener("resize", mat);
    return () => { ro?.disconnect(); window.removeEventListener("resize", mat); };
  }, [lightbox]);
  const zoombar = !(zoomFil && zoomFil !== "fel" && scen) || kanZooma(zoomSkala(zoomFil.b, zoomFil.h, scen.b, scen.h, scen.dpr));

  // ── Hjälte-crossfade (ersätter <Image key={main}>) ──────────────────────────
  // Tidigare remountade en enda <Image> via key={src} vid varje variant-/bildbyte.
  // Mätt på prod (Leonards rapport, 4G): det gav (1) blur-placeholdern tillbaka,
  // (2) ett layout-hopp 321→130→321 px medan elementet remounterades, och (3) en
  // bortkastad w_3840-fetch innan srcset hann räknas om. Nu renderas i stället
  // varje bild som ett absolut lager och vi tonar opacity mellan dem. Lagren
  // mountas lazy (bara den initiala laddas direkt → oförändrad LCP) och ett nytt
  // lager visas FÖRST när dess bild laddat klart, så det gamla ligger kvar tills
  // det nya är redo — äkta crossfade utan blink, hopp eller refetch.
  // Fångar `active` vid första render (det initiala/LCP-lagret) en gång. useState
  // i stället för useRef().current → inget ref-läs under render (react-hooks/refs).
  //
  // Lagren nycklas på BILDENS ADRESS, inte på dess plats i listan. Byter kunden
  // färg får galleriet en ny lista (färgens egna bilder), men komponenten
  // monteras inte om: den gamla bilden ligger kvar och tonas över först när den
  // nya har laddat, och det initiala lagret ger .gmain sin höjd hela tiden.
  // Tidigare monterades hela galleriet om vid varje val (key i productview):
  // bildrutan blev tom i upp till en halv sekund på dator, och på mobil föll
  // galleriet ihop så att sidan hoppade ~400 px (2026-10-01).
  const [initialSrc] = useState(main);
  // Kom man hit med ett tryck på ett produktkort ligger kortets bild av samma
  // foto redan i webbläsarens minne. Den läggs under det första lagret, så
  // bildrutan visar varan direkt och blir skarp när huvudbilden kommit
  // (lib/hjaltebild-varm.ts). null på servern och vid en vanlig landning.
  const [kortbild] = useState(() => kortbildFor(main));
  const gmainRef = useRef<HTMLButtonElement>(null);
  const tilesRef = useRef<HTMLDivElement>(null);
  const galleryRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState<string[]>(main ? [main] : []);
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const [shown, setShown] = useState(main);
  // Lager vars bild inte gick att hämta. De räknas som klara i förladdningens
  // ordning nedan, så att en trasig bild inte stoppar grannarna.
  const [felade, setFelade] = useState<Record<string, boolean>>({});
  // Förhandsbild per lager: bildens adress → bildrutans redan hämtade fil
  // (effekten "Rätt bild direkt" nedan).
  const [forhand, setForhand] = useState<Record<string, string>>({});
  const [glomSedd, setGlomSedd] = useState(glomVisad);
  // Förvalets bild ska försvinna direkt, inte tonas ut: den hör till en annan
  // färg än den kunden klickade på i annonsen.
  const [glomt, setGlomt] = useState(false);
  if (glomVisad !== glomSedd) {
    setGlomSedd(glomVisad);
    setShown("");
    setGlomt(true);
  }
  // När den nya bilden visas gäller vanlig övertoning igen; annars blinkade
  // varje senare bildbyte för den som kom via en annonslänk.
  if (glomt && shown) setGlomt(false);
  // Sidans tidiga skript visar valets bild i rutan medan sidans egna bilder är
  // dolda (lib/pdp-val-bild.ts). Den tas bort när galleriets eget lager visas,
  // inte vid monteringen: då står förvalets bild fortfarande som visad, och
  // rutan hade blinkat tom innan valets lager hunnit fram.
  const forstaVisad = useRef(true);
  useEffect(() => {
    if (forstaVisad.current) { forstaVisad.current = false; return; }
    if (shown) document.getElementById("pdp-val-bild")?.remove();
  }, [shown]);

  // Identitetsstabil mount-union: returnerar SAMMA referens när inget nytt
  // tillkommer (mounted är dep i complete-scan-effekten nedan — en ny array per
  // retrigger hade gett scan → setLoaded → effekt → … i onödan). Append-only,
  // och sortera ALDRIG: det initiala lagret (.ghero-base, position:relative) ger
  // .gmain sin höjd (regressionen i d53c186: hero kollapsade 321→130 px).
  // ENDA vägen in i `mounted` — håll invarianterna på ett ställe.
  const addMounted = useCallback((targets: string[]) => {
    setMounted((m) => {
      const add = targets.filter((t) => t && !m.includes(t));
      return add.length ? [...m, ...add] : m;
    });
  }, []);

  useEffect(() => {
    addMounted([main]);
    if (loaded[main]) setShown(main); // byt först när målbilden är dekodad
  }, [main, loaded, addMounted]);

  // ── Rätt bild direkt (Leonard 2026-12-06: "när man väljer andra bilden så
  //    tuggar det"). Trycker man på en bild vars stora fil inte är hämtad låg den
  //    gamla bilden kvar med en snurra tills filen kom: mätt på www som iPhone
  //    upp till 1 s på bra 4G för en bild Wix inte skalat förut, och 2–3 s på
  //    svagt 4G. Bildrutan under har redan samma foto hämtat, i samma kvadratiska
  //    beskärning (384 px på en iPhone). Den visas nu i lagret, och lagret blir
  //    skarpt när den stora filen kommit: samma teknik som kortets bild
  //    (lib/hjaltebild-varm.ts), och ingen ny hämtning, för adressen är rutans
  //    egen. Pausen FORHAND_PAUS_MS låter en fil som nästan är framme tona in
  //    skarp direkt i stället för att blinka suddig först; snurran syns först
  //    efter 0,25 s (app/globals.css), så den blinkar inte heller under pausen.
  //    Annonslänkens väg (glomt) har en egen förhandsbild (lib/pdp-val-bild.ts)
  //    och rörs inte.
  useEffect(() => {
    if (shown === main || glomt) return;
    const nyckel = wixMediaKey(main);
    if (!nyckel) return;
    const t = setTimeout(() => {
      for (const im of gmainRef.current?.querySelectorAll<HTMLImageElement>("img.ghero-layer[data-src]") ?? []) {
        if (im.dataset.src === main && im.complete && im.naturalWidth > 0) return; // tonar över som vanligt
      }
      for (const im of tilesRef.current?.querySelectorAll<HTMLImageElement>(".gtile img") ?? []) {
        const url = im.currentSrc;
        if (!url || !im.complete || im.naturalWidth === 0) continue;
        if (wixMediaKey(url) !== nyckel || wixUtbredd(url) < KORTBILD_MINSTA_BREDD) continue;
        setForhand((f) => (f[main] === url ? f : { ...f, [main]: url }));
        setShown(main);
        return;
      }
    }, FORHAND_PAUS_MS);
    return () => clearTimeout(t);
  }, [main, shown, glomt]);

  // Pålitlig "dekodad"-detektering. next/image:s onLoad fyrar INTE för en bild
  // som redan låg i webbläsarcachen när lagret mountas (klassisk next/image-fälla,
  // mätt här: förladdade lager fick aldrig loaded=true → crossfaden bytte aldrig
  // och spinnern fastnade). Efter varje mount-ändring läser vi därför av varje
  // lagers faktiska `complete`-status och markerar de dekodade som laddade — så
  // täcks både cache-träff (complete direkt) och kall fetch (onLoad nedan).
  useEffect(() => {
    const root = gmainRef.current;
    if (!root) return;
    const scan = () => {
      const nodes = root.querySelectorAll<HTMLImageElement>("img.ghero-layer[data-src]");
      const done: string[] = [];
      nodes.forEach((im) => { if (im.complete && im.naturalWidth > 0 && im.dataset.src) done.push(im.dataset.src); });
      if (done.length) setLoaded((l) => {
        let next = l;
        for (const i of done) if (!next[i]) { if (next === l) next = { ...l }; next[i] = true; }
        return next;
      });
    };
    // Synkron avläsning (cache-träffar är complete redan här) + ett par sena
    // svep för bilder som dekodar strax efter mount. setTimeout (inte rAF) — rAF
    // pausas helt i en dold flik, vilket annars låste crossfaden + spinnern.
    scan();
    const t1 = setTimeout(scan, 60);
    const t2 = setTimeout(scan, 400);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [mounted]);

  // ── Förladdning i två faser (Leonards rapporter: "när man byter variant händer
  //    inget om bilden inte laddats" + "bild 3, 4 o vidare laddar långsamt").
  //    Båda faserna gate:as på att hjältebilden (LCP) faktiskt dekodats — annars
  //    stal variant-fetcharna bandbredd från LCP-bilden på 4G (mätt: sportflaskans
  //    LCP sköt 2,0→3,0 s när förladdningen råkade starta för tidigt). loaded-
  //    detekteringen ovan är pålitlig (synk-scan för cache-träff, onLoad för kall
  //    fetch). Slår förladdningen fel uteblir den bara → svep faller tillbaka på
  //    on-demand-mount med spinner, dvs det gamla beteendet.
  //
  //    Grinden läses som BOOLEAN (inte hela `loaded` som dep) — annars
  //    omschemaläggs idle-callbacken varje gång NÅGON bild laddar, vilket kan
  //    skjuta grannarna på obestämd tid medan galleriet strömmar.
  const lcpDone = !!loaded[initialSrc];
  // Den visade bildens fil är framme, eller gick inte att hämta. Grannarna och
  // bulken väntar på den (Leonard 2026-12-06): trycker kunden på en bild som
  // inte är hämtad får den linan för sig själv. Förut startade den tryckta
  // bildens grannar och bulken medan den själv hämtades: på svagt 4G (1,6
  // Mbit/s) tog överföringen av bild 2 då 1,6 s, mot 0,6 s som linan räcker
  // till för en ensam fil på 114 kB.
  const aktivKlar = !!loaded[main] || !!felade[main];

  // Fas 1 — GRANNARNA, retriggas vid varje bildbyte. Fönster: 2 framåt, 1 bakåt
  // (nearWindow). Ignorerar eagerCount helt: även produkter utan bildvarianter
  // (eagerCount=1, där Fas 2 är en ren no-op) får sina grannar varma → svep utan
  // spinner. Startar DIREKT när den visade bilden är klar (2026-12-06). Förut
  // väntade fasen på idle, i Safari en fast paus på 300 ms efter att huvudbilden
  // laddat; den behövdes inte, för grinden ovan skyddar redan huvudbilden (LCP).
  // Lagren initieras dessutom på fetchPriority "auto" i stället för "low" (se
  // render) — webbläsare OMPRIORITERAR inte en pågående fetch, så grannarna får
  // aldrig starta strypta.
  useEffect(() => {
    if (!lcpDone || !aktivKlar || imgs.length <= 1 || skipSpeculative()) return;
    // Nästa varv i händelseloopen och inte i effekten själv: setState direkt i
    // en effekt ger en extra rendering i samma commit (react-hooks/set-state-in-effect).
    const t = setTimeout(() => addMounted(nearWindow(active, imgs.length).map((i) => imgs[i])), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, lcpDone, aktivKlar, imgs.join("\n"), addMounted]);

  // Fas 2 — BULK-WARM av variantserien (bevarad från variantfixen). Behövs
  // fortfarande: ett variantklick kan hoppa VAR SOM HELST i galleriet
  // (variantbilder hoistas inte — productview bevarar naturlig ordning), och
  // grann-fönstret täcker bara ±. Flyttad till DJUPARE idle (timeout 3000) så
  // grannarna hinner först. Lagren hämtas+dekodas på exakt den srcset-kandidat
  // ett kommande byte visar → bytet blir en direkt cache-träff (mätt: 0 nya
  // fetchar, <100 ms). eagerCount ≤ 1 gör fasen till en naturlig no-op.
  // Spärren gäller per lista: en ny färg (nya bilder) får sin egen bulk-värmning.
  const listNyckel = imgs.join("\n");
  const preloadedFor = useRef<string | null>(null);
  const doPreload = useCallback(() => {
    if (preloadedFor.current === listNyckel || imgs.length <= 1) return;
    preloadedFor.current = listNyckel;
    const n = eagerCount && eagerCount > 0 ? Math.min(eagerCount, imgs.length) : imgs.length;
    addMounted(imgs.slice(0, n));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listNyckel, eagerCount, addMounted]);
  // `active` som dep är avsiktligt: skipSpeculative() läses vid körning, så en
  // TILLFÄLLIG 2g-/sparläges-avläsning vid sidladdning får inte stänga av bulk-
  // värmningen för hela sidvisningen — nästa bildbyte omprövar vakten (samma
  // återhämtning som Fas 1 har). preloadedAll spärrar dubbelkörning. Väntar
  // också på den visade bilden (aktivKlar), och idle-pausen ger grannarna, som
  // startar direkt, ett försprång.
  useEffect(() => {
    if (!lcpDone || !aktivKlar || skipSpeculative()) return;
    return onIdle(doPreload, 3000);
  }, [lcpDone, aktivKlar, doPreload, active]);

  // ── Produktvideon (lib/produkt-video.ts) ────────────────────────────────────
  // Spelas ÖVER hjältebilden i en egen ruta. En <video controls> får inte ligga
  // i hjältens <button>, och bildlistan (variantindex, förladdning, helskärm)
  // ska vara orörd. Ingenting hämtas förrän kunden trycker på videorutan:
  // preload="none" och ingen src i sidan. Adressen sätts och play() anropas i
  // SAMMA tryck, eftersom iPhone bara spelar ljud när play() kommer direkt ur
  // kundens egen handling. Ett play() i en effekt efter renderingen hade nekats.
  const videoRef = useRef<HTMLVideoElement>(null);
  const videoRutaRef = useRef<HTMLButtonElement>(null);
  const [videoPa, setVideoPa] = useState(false);
  // En fil som inte går att spela tar bort rutan, hellre än en svart ruta med
  // ett felmeddelande.
  const [videoTrasig, setVideoTrasig] = useState(false);
  const harVideo = !!video && !videoTrasig;
  // Galleriets läge när videon startade. Väljer kunden en annan variant
  // (productview byter active eller bildlistan) stängs videon. Justeras under
  // renderingen, som glomVisad ovan, i stället för i en effekt.
  const videoLage = `${active}|${listNyckel}`;
  const [videoStartLage, setVideoStartLage] = useState<string | null>(null);
  if (videoPa && videoStartLage !== videoLage) {
    setVideoPa(false);
    setVideoStartLage(null);
  }
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    // Fokus till spelaren när den visas, så tangentbordet styr den direkt;
    // pausa när den döljs.
    if (videoPa) el.focus({ preventScroll: true });
    else el.pause();
  }, [videoPa]);
  const spelaVideo = () => {
    const el = videoRef.current;
    if (!el || !video) return;
    if (!el.getAttribute("src")) {
      // Rutans bredd i bildpunkter. Spelaren är dold men har sin storlek
      // (visibility, inte display), så clientWidth gäller redan nu.
      const behov = (el.clientWidth || gmainRef.current?.clientWidth || 0) * (window.devicePixelRatio || 1);
      const kalla = valjKalla(video.kallor, behov, skipSpeculative());
      if (!kalla) return;
      el.src = kalla.url;
    }
    setVideoStartLage(videoLage);
    setVideoPa(true);
    // Lagret syns först efter nästa rendering, men play() måste ske nu. Visa
    // det redan här, så att Safari aldrig startar en video som den räknar som
    // osynlig (React sätter samma klass och tar bort inert i renderingen).
    const lager = el.parentElement;
    lager?.classList.add("is-on");
    lager?.removeAttribute("inert");
    // Nekar webbläsaren att starta står spelaren kvar med sina kontroller, och
    // kunden trycker play själv. Inget fel att visa.
    void el.play().catch(() => {});
  };
  const stangVideo = () => {
    setVideoPa(false);
    setVideoStartLage(null);
  };
  // ✕ och Escape: stäng och lämna fokus på videorutan. Annars försvinner fokus
  // med den dolda spelaren, och den som använder tangentbordet hamnar överst på
  // sidan igen. En bildruta behåller själv fokus och går inte den här vägen.
  // Fokus flyttas bara för tangentbordet: ett tryck på ✕ med fingret ska inte
  // lämna en fokusring på rutan (Safari visar den vid flyttat fokus).
  const stangTillRutan = (tangentbord: boolean) => {
    stangVideo();
    if (tangentbord) videoRutaRef.current?.focus({ preventScroll: true });
  };

  // Subtil laddningsindikator: man har bytt till ett lager vars bild ännu inte
  // dekodats (det gamla ligger kvar tills det nya är redo — äkta crossfade). Utan
  // feedback upplevdes det som att "inget händer". Efter förladdningen ovan är
  // detta normalt aldrig sant (träffen är direkt); annars syns en mjuk spinner.
  const waiting = main !== shown && !loaded[main];

  // Mobilens bildrad: följ med när hjälten sveps, så den aktiva rutan syns.
  // Bara radens egen scroll (scrollTo på behållaren) — scrollIntoView hade
  // kunnat rulla hela sidan i höjdled.
  useEffect(() => {
    const row = tilesRef.current;
    if (!row || row.scrollWidth <= row.clientWidth + 1) return; // rutnät på dator
    const tile = row.querySelector<HTMLElement>(`.gtile[data-idx="${active}"]`);
    if (!tile) return;
    const left = tile.offsetLeft - row.offsetLeft;
    const right = left + tile.offsetWidth;
    if (left < row.scrollLeft || right > row.scrollLeft + row.clientWidth) {
      row.scrollTo({ left: Math.max(0, left - 16), behavior: "smooth" });
    }
  }, [active]);

  // Galleriets höjd som CSS-variabel. Desktop-galleriet är sticky, och med
  // bildrutorna kan det bli högre än fönstret; då räknar CSS:en fram ett
  // negativt top så galleriet rullar tills dess nederkant syns och först
  // därefter fastnar (se .pdp>.gallery i globals.css).
  useEffect(() => {
    const el = galleryRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const set = () => el.style.setProperty("--gal-h", `${Math.ceil(el.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const go = useCallback((dir: number) => {
    setView({ s: 1, x: 0, y: 0 }); // nollställ zoom vid bildbyte (inlinat → stabil dep-lista)
    setActive((a) => (a + dir + imgs.length) % imgs.length);
  }, [imgs.length, setActive]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(false);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    const slapp = lasSidan();
    return () => { window.removeEventListener("keydown", onKey); slapp(); };
  }, [lightbox, go]);

  // ── Inline hero: svep vänster/höger för att bläddra på mobil ────────────────
  // En enda <Image> byts på plats (LCP-vänligt — ingen scroll-container, ingen
  // scroll-jump vid variantbyte). Svep navigerar; en ren tap öppnar lightboxen.
  const heroTouch = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const heroSwiped = useRef(false);
  const onHeroTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    heroTouch.current = { x: t.clientX, y: t.clientY, moved: false };
  };
  const onHeroTouchMove = (e: React.TouchEvent) => {
    const s = heroTouch.current; if (!s) return;
    const t = e.touches[0];
    if (Math.abs(t.clientX - s.x) > 10 || Math.abs(t.clientY - s.y) > 10) s.moved = true;
  };
  const onHeroTouchEnd = (e: React.TouchEvent) => {
    const s = heroTouch.current; heroTouch.current = null; if (!s) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (imgs.length > 1 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      heroSwiped.current = true; // hindra att tap-handlern öppnar lightboxen
      go(dx < 0 ? 1 : -1);
    }
  };
  const onHeroClick = () => {
    if (heroSwiped.current) { heroSwiped.current = false; return; }
    resetView();
    setLightbox(true);
  };
  // Datorn: den skarpa zoomfilen börjar hämtas när muspekaren vilar på
  // huvudbilden, så att förstoringen redan är skarp när man klickar (mätt:
  // 0,1–0,6 s väntan annars). Bara en mus, bara efter att huvudbilden laddat
  // (LCP), aldrig i sparläge, och inte för en mus som bara passerar.
  // Rörelse räknas också: en pekare som redan vilade på bilden när sidan
  // laddade får aldrig någon pointerenter. En fil som redan är hämtad, eller
  // som felat, hämtas inte av musen (klicket försöker igen, se glomFel).
  const forvarmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slappForvarm = () => {
    if (forvarmTimer.current) { clearTimeout(forvarmTimer.current); forvarmTimer.current = null; }
  };
  const onHeroPekare = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || forvarmTimer.current || zoomFiler[main] || zoomLaddas.current.has(main)) return;
    if (!lcpDone || skipSpeculative()) return;
    const src = main;
    forvarmTimer.current = setTimeout(() => {
      forvarmTimer.current = null;
      laddaZoom(src, "high");
    }, FORVARM_ZOOM_MS);
  };
  useEffect(() => slappForvarm, []);

  // ── Lightbox: pinch-zoom + panorering + svep (pointer events) ───────────────
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<
    | { mode: "pinch"; startDist: number; startScale: number }
    | { mode: "pan"; sx: number; sy: number; bx: number; by: number; moved: boolean }
    | { mode: "swipe"; sx: number; sy: number; moved: boolean }
    | null
  >(null);
  const [gesturing, setGesturing] = useState(false);
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  const onStageDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setGesturing(true);
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      gesture.current = { mode: "pinch", startDist: dist(a, b) || 1, startScale: view.s };
      if (!skarpKlar) { glomFel(); setNypVantar(main); }
      laddaZoom(main, "high"); // i sparläge hämtas den skarpa först nu
    } else if (ptrs.current.size === 1) {
      gesture.current = view.s > 1
        ? { mode: "pan", sx: e.clientX, sy: e.clientY, bx: view.x, by: view.y, moved: false }
        : { mode: "swipe", sx: e.clientX, sy: e.clientY, moved: false };
    }
  };
  const onStageMove = (e: React.PointerEvent) => {
    if (!ptrs.current.has(e.pointerId)) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current; if (!g) return;
    if (g.mode === "pinch" && ptrs.current.size >= 2) {
      const [a, b] = [...ptrs.current.values()];
      // Aldrig mer än den skarpa filen räcker till (lib/zoom-bild.ts), och inte
      // alls när den inte räcker till en synlig zoom (som klicket). Innan den är
      // klar går det inte att nypa större än 1: då hade basen förstorats.
      const tak = zoomGrans((e.currentTarget as HTMLElement).getBoundingClientRect());
      const s = clamp(g.startScale * (dist(a, b) / g.startDist), 1, kanZooma(tak) ? tak : 1);
      setView((v) => ({ ...v, s }));
    } else if (g.mode === "pan") {
      // Klampa panoreringen så bildlagret ALLTID täcker scenen. Utan gräns kunde
      // man dra bilden hur långt som helst → den mörka lightbox-bakgrunden blottas
      // i kanterna ("grå bakgrund-rester på bilden", Leonards desktop-rapport). Vid
      // skala s får lagret dras max (s−1)·halva scenen åt varje håll (samma gräns
      // som toggleZoomAt:s hörn-zoom ger), annars glider en kant in i vyn.
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const maxX = ((view.s - 1) * r.width) / 2;
      const maxY = ((view.s - 1) * r.height) / 2;
      const nx = clamp(g.bx + (e.clientX - g.sx), -maxX, maxX);
      const ny = clamp(g.by + (e.clientY - g.sy), -maxY, maxY);
      setView({ s: view.s, x: nx, y: ny });
      // Räkna bara som "flyttad" över en liten tröskel. Annars markeras ett stilla
      // klick (0–några px muspekar-jitter) som en pan, och toggle-ut-zoomen nedan
      // körs aldrig → man fastnar inzoomad (Leonards desktop-buggrapport).
      if (Math.abs(e.clientX - g.sx) > 8 || Math.abs(e.clientY - g.sy) > 8) g.moved = true;
    } else if (g.mode === "swipe") {
      if (Math.abs(e.clientX - g.sx) > 8 || Math.abs(e.clientY - g.sy) > 8) g.moved = true;
    }
  };
  const onStageUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    ptrs.current.delete(e.pointerId);
    if (ptrs.current.size > 0) return; // vänta tills alla fingrar släppts
    setGesturing(false);
    gesture.current = null;
    if (!g) return;
    if (g.mode === "pinch") {
      if (view.s <= 1.05) resetView(); // snäpp tillbaka om man nästan zoomat ut
      return;
    }
    // pan: en riktig dragning panorerade redan under move → gör inget på up. Men ett
    // stilla klick (moved=false) medan man är inzoomad ska toggla UT zoomen igen
    // (toggleZoomAt nollställer när s>1.05) — annars går det bara att zooma in, aldrig ut.
    if (g.mode === "pan") { if (!g.moved) toggleZoomAt(e); return; }
    // swipe: ren tap → toggla zoom kring tap-punkten; annars navigera/stäng
    if (!g.moved) { toggleZoomAt(e); return; }
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
    if (dy > 90 && Math.abs(dy) > Math.abs(dx)) setLightbox(false);          // svep ned → stäng
    else if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1); // svep i sidled
  };
  const onStageCancel = (e: React.PointerEvent) => {
    ptrs.current.delete(e.pointerId);
    if (ptrs.current.size === 0) { setGesturing(false); gesture.current = null; }
  };
  // Toggla mellan 1× och så mycket den skarpa filen räcker till (högst 2,5×);
  // vid inzoom centreras tap-punkten. Är filen inte klar väntar zoomen på den
  // (snurra) i stället för att förstora basen. Ett klick till ångrar väntan.
  const toggleZoomAt = (e: React.PointerEvent) => {
    if (view.s > 1.05) { resetView(); return; }
    if (vantarZoom) { setVantarZoom(null); return; }
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const px = e.clientX - (r.left + r.width / 2);
    const py = e.clientY - (r.top + r.height / 2);
    if (!skarpKlar) {
      // Utan att ett gammalt "fel" tas bort hade väntan släppts direkt.
      glomFel();
      setVantarZoom({ src: main, px, py, b: r.width, h: r.height });
      laddaZoom(main, "high");
      return;
    }
    const s = zoomGrans(r);
    if (!kanZooma(s)) return;
    setView({ s, x: -px * (s - 1), y: -py * (s - 1) });
  };

  // Produkt utan bilder → visa en igenkännbar platshållare i stället för en tom
  // gräddvit ruta (Leonards rapport). Hela katalogen har i dag bild, men import-
  // brister kan ge enstaka bildlösa produkter; då vill vi ändå visa något vänligt.
  if (imgs.length === 0) {
    return (
      <div className="gallery">
        <div className="gmain gmain-empty" role="img" aria-label={`${alt} – bild kommer snart`}>
          <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <rect x="6" y="9" width="36" height="30" rx="4" stroke="currentColor" strokeWidth="2.2" />
            <circle cx="17" cy="20" r="3.5" stroke="currentColor" strokeWidth="2.2" />
            <path d="M9 35l10-10 7 7 5-4 8 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Bild kommer snart</span>
        </div>
      </div>
    );
  }

  // Grann-fönstret runt aktiv bild — styr både Fas 1-mounten (effekten ovan) och
  // fetchPriority-nivån "auto" i lager-rendern nedan. Samma rena funktion på båda
  // ställena → mount och prioritet kan aldrig glida isär.
  const near = nearWindow(active, imgs.length);

  // Med en video får bilderna en ruta mindre, så att raden aldrig blir längre än
  // MAX_TILES och "+N" hamnar sist som förut.
  const bildRutor = harVideo ? MAX_TILES - 1 : MAX_TILES;
  const videoRuta = harVideo ? (
    <button
      type="button"
      key="video"
      ref={videoRutaRef}
      className={`gtile gtile-video ${videoPa ? "active" : ""}`}
      onClick={spelaVideo}
      role="tab"
      aria-selected={videoPa}
      aria-label={`Spela produktvideon${video!.langdSek ? ` (${langdTal(video!.langdSek)})` : ""}`}
    >
      {video!.poster && (
        <Image
          src={video!.poster}
          loader={wixRutaLoader}
          alt=""
          fill
          placeholder="blur"
          blurDataURL={SHIMMER_BLUR}
          sizes={TILE_SIZES}
          fetchPriority="low"
          style={{ objectFit: "cover" }}
          draggable={false}
        />
      )}
      <span className="gtile-play" aria-hidden>
        <svg viewBox="0 0 24 24" focusable="false">
          <path d="M8 5.2v13.6L19 12z" fill="currentColor" />
        </svg>
      </span>
      {video!.langdSek > 0 && <span className="gtile-langd" aria-hidden data-text={langdText(video!.langdSek)} />}
    </button>
  ) : null;

  return (
    <div className="gallery" ref={galleryRef}>
      <button
        type="button"
        className={`gmain ${glomt ? "ghero-glomt" : ""}`}
        ref={gmainRef}
        onClick={onHeroClick}
        onPointerEnter={onHeroPekare}
        onPointerMove={onHeroPekare}
        onPointerLeave={slappForvarm}
        onTouchStart={onHeroTouchStart}
        onTouchMove={onHeroTouchMove}
        onTouchEnd={onHeroTouchEnd}
        // Det som syns ovanpå bilden (förstoringstecknet och "1 / 9") ritas av CSS:
        // knappens namn är det enda skärmläsaren och röststyrningen ska höra.
        aria-label={imgs.length > 1 ? `Förstora bild ${active + 1} av ${imgs.length}` : "Förstora bilden"}
        // Täckt av videon: varken klick eller tangentbord ska nå bilden under.
        inert={videoPa || undefined}
      >
        {/* Crossfade-lager: ett <Image> per bild som hunnit bli aktiv eller för-
            laddats. `is-shown` tonar in det lager vars bild laddat klart.
            fetchPriority i tre nivåer — initial (LCP) high+preload, aktivt lager
            high (hjälper thumb-hopp: färskt lager INITIERAS på high; en redan
            pågående fetch omprioriteras inte av webbläsaren), grann-fönstret auto
            (normal heuristik, svälts inte), övriga low. Prioritetsbyte på ett
            redan monterat lager är bara en attribut-uppdatering (samma key) —
            ingen refetch. */}
        {mounted.map((src) => {
          const isWix = src.includes("static.wixstatic.com");
          const isInitial = src === initialSrc;
          const i = imgs.indexOf(src);
          const isActive = src === main;
          // Kortets bild under det första lagret, annars bildrutans fil under
          // ett lager som visades innan dess stora fil kom.
          const underBild = isInitial && kortbild ? kortbild : forhand[src];
          return (
            <Image
              key={src}
              src={src}
              // Endast det AKTIVA lagret bär alt-text — de andra ligger kvar
              // osynliga (opacity 0) och skulle annars läsas upp som dubbletter.
              alt={isActive ? altForImage(src, active, alt, imageAlts) : ""}
              width={800}
              height={800}
              data-src={src}
              loader={isWix ? wixHjalteLoader : undefined}
              {...(isInitial
                ? { preload: true as const, fetchPriority: "high" as const }
                : {
                    loading: "eager" as const,
                    fetchPriority: (isActive ? "high" : i >= 0 && near.includes(i) ? "auto" : "low") as
                      | "high"
                      | "auto"
                      | "low",
                  })}
              // next/image lägger sin skimmer-bakgrund OVANPÅ style, så en egen
              // bakgrund kräver placeholder="empty".
              placeholder={underBild ? "empty" : "blur"}
              blurDataURL={isInitial ? (mainBlur || SHIMMER_BLUR) : SHIMMER_BLUR}
              // Bara tills lagrets egen fil kommit: den visas hel (contain), och
              // kortets kvadratiska fil hade annars synts i de vita kanterna.
              style={underBild && !loaded[src] ? somBakgrund(underBild) : undefined}
              sizes={HERO_SIZES}
              className={`ghero-layer ${isInitial ? "ghero-base" : ""} ${src === shown ? "is-shown" : ""}`}
              draggable={false}
              onLoad={() => setLoaded((l) => (l[src] ? l : { ...l, [src]: true }))}
              onError={() => setFelade((f) => (f[src] ? f : { ...f, [src]: true }))}
            />
          );
        })}
        {waiting && <span className="ghero-spin" aria-hidden />}
        <span className="gmain-zoom" aria-hidden />
        {/* Räknaren nere till höger följer vald bild (Leonard 2026-12-06).
            Bara när det finns fler än en bild. Dekorativ: bildraden bär redan
            vald bild för skärmläsaren (aria-selected). */}
        {imgs.length > 1 && (
          <span className="gmain-rakn" aria-hidden data-text={`${active + 1} / ${imgs.length}`} />
        )}
      </button>

      {/* Spelaren ligger över hjältebilden med samma ruta (globals.css,
          .gvideo), så ingenting flyttar när den visas. Ingen src och ingen
          poster förrän kunden tryckt: sidan hämtar inte en byte av videon i
          förväg. Nycklad på videons id, så att en annan produkt aldrig ärver
          förra produktens fil.
          Själva <video> har videons eget format och står mitt i rutan. Safari
          på iPhone lägger sina knappar (helskärm, ljud) i spelarens övre hörn;
          ✕ ligger då i det svarta fältet ovanför en liggande video, eller till
          höger om en stående, och aldrig över dem. */}
      {harVideo && (
        <div
          className={`gvideo ${videoPa ? "is-on" : ""}`}
          inert={!videoPa || undefined}
          onKeyDown={(e) => {
            // Escape i helskärm lämnar bara helskärmen, inte videon.
            if (e.key !== "Escape" || document.fullscreenElement) return;
            e.stopPropagation();
            stangTillRutan(true);
          }}
        >
          <video
            key={video!.id}
            ref={videoRef}
            className={`gvideo-el${video!.hojd > video!.bredd ? " is-staende" : ""}`}
            style={{ aspectRatio: `${video!.bredd} / ${video!.hojd}` }}
            controls
            playsInline
            preload="none"
            poster={videoPa && video!.poster ? tightFillUrl(video!.poster, 960, Math.round((960 * video!.hojd) / video!.bredd)) : undefined}
            aria-label={`Video: ${alt}`}
            onError={(e) => {
              const el = e.currentTarget;
              setVideoPa(false);
              setVideoStartLage(null);
              // Filen går inte att spela (eller har aldrig spelat): ta bort rutan.
              // Ett nätavbrott mitt i: behåll rutan och släpp filen, så att nästa
              // tryck hämtar den igen.
              if (el.error?.code === 4 || !el.currentTime) setVideoTrasig(true);
              else {
                el.removeAttribute("src");
                el.load();
              }
            }}
          />
          <button type="button" className="gvideo-stang" onClick={(e) => stangTillRutan(e.detail === 0)} aria-label="Stäng videon och visa bilderna">
            <Kryss storlek={18} />
          </button>
        </div>
      )}

      {/* Alla produktbilder som riktiga bilder i sidan från början: ett rutnät
          på dator och en svepbar rad på mobil. Ersätter 76-px-miniatyrerna och
          prickraden. Merchant Center (Butikskvalitet → "Bilder per produkt")
          räknar bilderna som syns på produktsidan, inte flödets; med en synlig
          hjältebild och frimärksstora miniatyrer landade vi på 1,4 per produkt
          (2026-09-30). Rutorna laddas lazy och med låg prioritet, så hjältebilden (LCP) går först. Ett
          klick visar bilden stort ovanför, som miniatyrerna gjorde. Över
          MAX_TILES bilder visar sista rutan "+N" och öppnar helskärmen. */}
      {(imgs.length > 1 || (behallRutor && imgs.length === 1) || harVideo) && (
        <div className="gtiles" ref={tilesRef} role="tablist" aria-label={harVideo ? "Alla produktbilder och videon" : "Alla produktbilder"}>
          {imgs.slice(0, bildRutor).map((g, i) => {
            const more = i === bildRutor - 1 && imgs.length > bildRutor ? imgs.length - i : 0;
            // Medan videon spelar är det videorutan som är vald, inte bilden under den.
            const vald = i === active && !videoPa;
            const ruta = (
              <button
                type="button"
                key={g + i}
                data-idx={i}
                className={`gtile ${vald ? "active" : ""} ${variantSet.has(i) ? "variant-owned" : ""}`}
                onClick={() => {
                  // En bildruta visar bilder igen, också den bild som redan
                  // låg under videon (då ändras inte active).
                  stangVideo();
                  // "+N" öppnar helskärmen på bilden som redan visas. setActive
                  // hade kunnat byta vald variant (productview styr active).
                  if (more) { resetView(); setLightbox(true); return; }
                  setActive(i);
                }}
                role="tab"
                aria-selected={vald}
                aria-label={more ? `Visa alla ${imgs.length} bilder` : `Visa bild ${i + 1} av ${imgs.length}${variantSet.has(i) ? " (vald variant)" : ""}`}
              >
                <Image
                  src={g}
                  loader={g.includes("static.wixstatic.com") ? wixRutaLoader : undefined}
                  alt={altForImage(g, i, alt, imageAlts)}
                  fill
                  placeholder="blur"
                  blurDataURL={SHIMMER_BLUR}
                  sizes={TILE_SIZES}
                  // Rutorna syns i första skärmen på mobil; låg prioritet så
                  // de inte konkurrerar med hjältebilden (LCP).
                  fetchPriority="low"
                  style={{ objectFit: "cover" }}
                  draggable={false}
                />
                {more > 0 && <span className="gtile-more" aria-hidden>+{more}</span>}
              </button>
            );
            // Videorutan som ANDRA ruta, direkt efter huvudbilden. På mobilen
            // syns två och en halv ruta, och en video sist i raden hittar ingen.
            return i === 0 && videoRuta ? [ruta, videoRuta] : ruta;
          })}
        </div>
      )}

      {/* Lightboxen PORTAS till <body>. Annars renderas den som barn till den
          sticky `.pdp>.gallery` (desktop) — och position:sticky bildar en egen
          stacking-context som FÅNGAR lightboxens z-index:300 lokalt. Då kan den
          inte lägga sig över gallerets PDP-syskon (rubrik-eyebrown "— FYNDPLATS —",
          titeln, antal-minusknappen), som målas ovanpå den inzoomade bilden
          (Leonards rapport: sidelement "följer med" in i zoomen). Via portal
          hamnar den i rot-kontexten och täcker allt (inget annat når z-index 300).
          Portalen når bara hit när lightbox===true, dvs efter klick på klienten,
          så document.body finns alltid — ingen SSR-/hydrerings-risk. */}
      {lightbox && createPortal(
        <div className="lightbox" onClick={() => setLightbox(false)} role="dialog" aria-modal="true" aria-label={alt}>
          <button className="lb-close" onClick={() => setLightbox(false)} aria-label="Stäng"><Kryss /></button>
          {imgs.length > 1 && (
            <button className="lb-nav lb-prev" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="Föregående bild">‹</button>
          )}
          <div
            ref={lbStageRef}
            className={`lb-stage ${view.s > 1 ? "zoomed" : ""} ${zoombar ? "" : "ingen-zoom"} ${vantarZoom ? "vantar" : ""}`}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={onStageDown}
            onPointerMove={onStageMove}
            onPointerUp={onStageUp}
            onPointerCancel={onStageCancel}
          >
            <div
              className="lb-imgwrap"
              style={{
                transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`,
                transition: gesturing ? "none" : "transform .28s cubic-bezier(.2,.7,.2,1)",
              }}
            >
              {/* Bas: hjältens exakta URL (cache-träff → syns direkt). Hela
                  bilden, som den skarpa, så bytet sker utan att bilden flyttar sig. */}
              <Image
                key={"b" + main}
                src={main}
                loader={main.includes("static.wixstatic.com") ? wixHjalteLoader : undefined}
                alt={altForImage(main, active, alt, imageAlts)}
                fill
                sizes={HERO_SIZES}
                className="lb-base"
                style={{ objectFit: "contain" }}
                loading="eager"
                draggable={false}
              />
              {/* Skarp: originalets egen storlek, hela bilden, q_90 (zoomAdress).
                  Visas först när den är hämtad och avkodad (laddaZoom), så den
                  ligger redan i minnet. unoptimized → adressen används ordagrant.
                  Tom alt: baslagret bär bildens alt-text. */}
              {skarpKlar && (
                <Image
                  key={"h" + main}
                  src={zoomAdress(main)}
                  unoptimized
                  alt=""
                  fill
                  loading="eager"
                  className="lb-hi"
                  style={{ objectFit: "contain" }}
                  draggable={false}
                />
              )}
            </div>
            {snurrar && <span className="lb-spin" aria-hidden />}
          </div>
          {imgs.length > 1 && (
            <button className="lb-nav lb-next" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="Nästa bild">›</button>
          )}
          {imgs.length > 1 && <div className="lb-count">{active + 1} / {imgs.length}</div>}
          <div className="lb-hint" aria-hidden>{zoombar ? "Nyp för att zooma · svep ned för att stänga" : "Svep ned för att stänga"}</div>
        </div>,
        document.body
      )}
    </div>
  );
}
