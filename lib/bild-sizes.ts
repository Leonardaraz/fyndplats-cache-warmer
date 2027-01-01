// Bildernas `sizes`: hur bred bilden VISAS, så att webbläsaren väljer rätt fil
// ur srcset. Värdena följer layouten i app/globals.css och vaktas av
// lib/bild-sizes.test.ts, som räknar ut samma bredder ur layoutens tal.
//
// Fram till 2026-11-10 stod mobilens bredder som hela skärmens (100vw, 38vw,
// 50vw). Bilderna är smalare än så, eftersom sidan har 26 px marginal på var
// sida, och skillnaden avgör vilken fil som hämtas:
//
//   iPhone 390 px, 3x    hjältebilden  338 px visad   1200w → 1080w
//                        bildrutorna   122 px visade   640w →  384w
//   telefon 414 px, 2x   kortet        190 px visat    640w →  384w
//   dator 1920 px, 1x    kortet        267 px visat    640w →  384w
//
// Mätt på tio slumpade produktbilder (webp, q_72) väger 384w i snitt 5 kB mot
// 11 kB för 640w, och 1080w 25 kB mot 30 kB för 1200w. En detaljrik bild väger
// fem gånger mer (lasertag-setet: 164 kB i 1200w, 142 kB i 1080w). Bilden är
// lika skarp som förut: filen har fortfarande minst så många pixlar som rutan
// den visas i gånger skärmens täthet.
//
// ☠️ MELLANSLAGET I "calc( 50vw" ÄR MED FLIT. Next läser `sizes` med regexen
// (^|\s)(1?\d?\d)vw för att stryka de minsta kandidaterna ur srcset. Står
// talet direkt efter parentesen hittar den inget, och finns ingen annan
// vw-term i strängen skriver Next ut ALLA sexton bredder för varje bild. På en
// listsida med 48 kort är det 37 kB HTML till.

// ☠️ PÅ DATORN ÄR FILEN EXAKT SÅ BRED SOM RUTAN (2026-11-25).
//
// Leonard: "det ser suddigare ut på dator". Bilderna hade nog med pixlar, men
// aldrig RÄTT antal: kortets ruta på 265 px fick en fil på 384, produktsidans
// huvudbild på 542 px en på 640, och webbläsaren skalade om dem. Mätt på åtta
// produktbilder (kantskärpa i det som ritas, 100 % = dagens bild):
//
//   filen 2 % bredare än rutan            58 %  (97 % med skärpning)
//   dagens fil, 1,2–1,4 gånger rutan     100 %
//   samma fil med Wix skärpning          150 %
//   filen EXAKT rutans bredd, skärpt     205–226 %, och 10–30 % lättare
//
// En fil som nästan passar är alltså sämre än en som är klart för stor. Därför
// står rutornas exakta mått här, och samma tal står i srcset (imageSizes och
// deviceSizes i next.config.ts): 247 för kortet (1x), 542 och 1084 för
// huvudbilden (1x och 2x). På en telefon och i mellanbredderna följer rutan
// fönstret, och där väljer webbläsaren närmaste större fil som förut.
//
// Kortets ruta var 265 px till 2026-12-30, när kortet fick luft runt fotot.
// Mätt samma dag på tio kort i en ruta på 247 px, i 1x: 247-filen 100 %, 265
// 82 %, 384 90 %. Bildrutorna under hjälten har kvar sin 265-fil (rutansFil).
//
// ☠️ Ändrar du rutnätets mellanrum, kortets luft eller sidans bredd i
// app/globals.css ändras måtten. lib/bild-sizes.test.ts räknar ut dem ur
// CSS-filen och fäller då. Rätta talen HÄR och i next.config.ts samtidigt.
//
// ☠️ Två nästan lika breda FILER av samma foto går inte ihop. Chrome
// återanvänder en bredare fil som redan ligger i minnet i stället för att
// hämta den som passar, och 247 px i en ruta på 241 är just den fil som nästan
// passar. Därför finns bara EN kortbredd för datorn i listan, 247 px, också för
// /alla-produkter och /rea, där rutnätet är luftigare (28 px mellanrum) och
// bildrutan 241 px bred. Där skalas bilden inte ned till rutan: den ritas i
// sin egen storlek, 247 × 247, och rutan skär bort 3 px i varje kant
// (.alla-prod .prodgrid i app/globals.css). `sizes` är därför samma sträng på
// de sidorna, och den säger exakt hur brett bilden ritas.
//
// Ingen bild som har exakt storlek får förstoras vid hover: en zoom på 4,5 %
// tog skärpan från 205 % till 86 %. Kortets och huvudbildens hover-zoom är
// därför borttagen (app/globals.css). Hela mätningen står i CLAUDE.md,
// "Bildernas skärpa på datorn".

/** Sidans marginal (.container, --sidkant i app/globals.css): 26 px på var sida. */
const MARGINAL = 52;
/** På en telefon (upp till 600 px) är kanten 16 px (Leonard 2026-11-29: mindre död yta på iPhone). */
const MARGINAL_MOBIL = 32;

/** Från den här fönsterbredden är sidan fast 1180 px bred (.container). */
export const FAST_FRAN = 1180;

/** Luften mellan kortets kant och fotot, på var sida (.prod i app/globals.css). */
const KORT_LUFT = 10;
/** Kortets bild på datorn: fyra kort med 20 px mellanrum, minus luften på 10 px. */
export const KORT_DATOR = 247;
/** Kortets fil på en telefon i 3x: rutan är 138–173 px, alltså 414–519 px. */
export const KORT_TELEFON = 530;
/** Produktsidans huvudbild på datorn: halva sidan minus 40 px mellanrum och ramen. */
export const HJALTE_DATOR = 542;

// ☠️ ZOOM OCH SKALNING: DÄR SKA FILEN VARA 1,5–2 GÅNGER RUTAN (2026-12-09).
//
// Leonard: "det ser lite suddigare ut på bilderna på datorn, det blir klarare
// när man klickar". Hans Chrome stod på 90 % zoom. Då är kortets ruta 238,5
// skärmpixlar, och srcset gav 265-filen: 11 % för bred, alltså just en fil
// som nästan passar. Exakt bredd går inte att träffa där (en halv pixel blir
// kvar och bilden skalas ändå om). Mätt på www, kantskärpa i det som ritas,
// median av åtta kort och sex huvudbilder, 100 % = filen srcset gav:
//
//   zoom 90 %, kortet          1,00x 94 %  1,61x 143 %  1,78x 163 %  2,22x 79 %
//   zoom 90 %, huvudbilden     1,00x 73 %  1,54x 152 %  1,70x 167 %  2,22x 87 %
//   skalning 125 %, kortet     1,00x 86 %  1,28x 125 %  1,60x 159 %  1,93x 184 %
//   skalning 125 %, huvudbild  1,00x 86 %  1,60x 160 %  1,77x 177 %  2,83x 105 %
//   skalning 150 %, huvudbild  1,02x 100 % 1,48x 130 %  1,85x 152 %  2,36x 99 %
//   zoom 100 %, kortet         1,00x 100 % 1,45x 73 %   1,60x 88 %   2,00x 82 %
//
// (Kortets ruta var 265 px när tabellen mättes.)
//
// Vid exakt 1x och 2x är filen i rutans bredd bäst, som förut. Vid alla andra
// tätheter ska filen vara 1,5–2 gånger det som ritas. Över 2 gånger byter
// Chrome till ett grövre nedskalningsfilter och bilden blir mjuk igen.
// `sizes` säger därför rutans bredd bara i de tätheter som har en exakt fil
// (huvudbilden i 1x och 2x, kortet i 1x), och annars en större bredd, så att
// webbläsaren väljer en
// större fil ur samma srcset. Inga nya bredder: 384, 530, 640, 750, 828, 1084
// och 1200 finns redan i srcset. Bilden RITAS i rutans storlek som förut
// (CSS), det är bara filen som väljs annorlunda.
//
// ☠️ Varma är de inte alla. Wix gör en fil vid första hämtningen (0,2–0,6 s)
// och glömmer den efter 30 dagar utan besök. Mätt 2026-12-09 på 24 kort:
// 828 kall för 14, 1084 för 6, 1200 för 9. Första kunden med zoom eller
// skalning på en sida kan alltså vänta lite längre på bilden, en gång.
//
// Safari före 16 känner inte `resolution` i en mediefråga. Ett villkor den
// inte förstår räknas som falskt, och då hade den fått den större filen också
// vid 1x och 2x. Därför står samma villkor en gång till som
// -webkit-device-pixel-ratio, som alla webbläsare förstår.
//
// Kortet ber om 375 px (1,52 × 247): 90 % zoom får 384 (1,73x), 110 % 530
// (1,95x), 125 % skalning 530 (1,72x), 150 % 640 (1,73x), 175 % 750 (1,74x)
// och en Mac i 2x 750 (1,52x). Mätt 2026-12-30 på tio kort i 2x: 750 har 95 %
// av den exakta filens kantskärpa, 530 bara 83 %. Exakta 494 px står inte i
// listan: då hade varje telefon valt den i stället för 530, som de redan hämtar.
// Huvudbilden ber om 868 px (1,6 × 542) upp till 1,45 dppx: 90 % får 828
// (1,70x), 110 % 1084 (1,82x), 125 % 1200 (1,77x). Mellan 1200 och 1920 finns
// ingen bredd, så från 1,45 dppx ber den om 800 px: 150 % får 1200 (1,48x) i
// stället för 1920 (2,36x). Kvar utanför bandet: 67 % zoom, 160–175 % och 3x
// på datorn (provet listar dem). Lägg inte till en bredd för dem utan att mäta:
// varje bredd skrivs ut i varje bilds srcset.
/** Kortets bredd i `sizes` på datorn i varje täthet utom exakt 1x. */
export const KORT_OMSKALAD = 375;
/** Huvudbildens bredd i `sizes` vid zoom och skalning under 1,45 dppx. */
export const HJALTE_OMSKALAD = 868;
/** Huvudbildens bredd i `sizes` från 1,45 dppx (utom 2x), så att 150 % får 1200-filen. */
export const HJALTE_OMSKALAD_HOG = 800;
/** `sizes` på datorn: rutan i de tätheter där det finns en exakt fil, annars en
 *  större fil (se ovan). Kortet har en för 1x, huvudbilden för 1x och 2x. */
const datornsSizes = (ruta: number, exakta: readonly number[], omskalad: string) =>
  [...exakta.map((d) => `(resolution:${d}dppx) ${ruta}px`), ...exakta.map((d) => `(-webkit-device-pixel-ratio:${d}) ${ruta}px`), omskalad].join(", ");

/**
 * Bredderna i srcset, samma tal som i next.config.ts (provet jämför dem).
 * Nexts egna 256 är utbytt mot kortets ruta och 1080 mot huvudbildens i 2x.
 */
export const BILD_BREDDER_SMA = [32, 48, 64, 96, 128, KORT_DATOR, 384, KORT_TELEFON, HJALTE_DATOR] as const;
export const BILD_BREDDER_STORA = [640, 750, 828, 2 * HJALTE_DATOR, 1200, 1920, 2048, 3840] as const;

/** Hjältebilden på produktsidan. Två spalter från 761 px, fast bredd från 1180. */
export const HERO_SIZES = `(max-width:600px) calc( 100vw - ${MARGINAL_MOBIL}px), (max-width:760px) calc( 100vw - ${MARGINAL}px), (max-width:${FAST_FRAN - 1}px) calc( 50vw - 48px), ${datornsSizes(HJALTE_DATOR, [1, 2], `(min-resolution:1.45dppx) ${HJALTE_OMSKALAD_HOG}px, ${HJALTE_OMSKALAD}px`)}`;

/** Filen för bildrutorna under hjälten. 247w kom till för kortets skull
 *  (2026-12-30); rutorna får 265 px som förut. Den är 2 % skarpare i en ruta på
 *  173 px och ligger redan färdig hos Wix för varje vara. */
export const rutansFil = (bredd: number) => (bredd === KORT_DATOR ? 265 : bredd);

/** Bildrutorna under hjälten: 35 % av galleriets bredd på en telefon och 36 %
 *  upp till 760 px i mobilens svepbara rad (.gtile), tre i bredd på dator (172,67 px: de går inte jämnt ut, så
 *  filen kan inte bli exakt och 180 px får stå kvar). */
export const TILE_SIZES = `(max-width:600px) calc(( 100vw - ${MARGINAL_MOBIL}px) * 0.35), (max-width:760px) calc(( 100vw - ${MARGINAL}px) * 0.36), (max-width:1180px) 15vw, 180px`;

/**
 * Produktkortets bild (components/card-gallery.tsx).
 *
 *   upp till 540 px   två kort i bredd inom sidans marginal (16 px på en
 *                     telefon, .listgrid: 12 px mellanrum), eller ett kort i
 *                     full bredd
 *   upp till 600 px   två kort, 20 px mellanrum, 16 px kant
 *   upp till 900 px   två kort, 20 px mellanrum
 *   upp till 1179 px  fyra kort, 20 px mellanrum
 *   bredare           fyra kort i den 1180 px breda sidan: 247 px
 *
 * I varje bredd står fotot 10 px in från kortets kant på var sida.
 *
 * /alla-produkter och /rea har tre kort i bredd mellan 761 och 900 px och 28 px
 * mellanrum mellan fyra kort från 901 px, och rutan är då några pixlar smalare
 * än strängen säger. Där väljs en något större fil än rutan behöver; det
 * viktiga är att den aldrig blir för liten. Från 1180 px ritas bilden där i
 * exakt 247 px och beskärs av rutan (se ovan), så strängen stämmer på pixeln.
 */
export function kortSizes(tvaKolumner: boolean): string {
  // Fönstrets andel minus kanten, mellanrummen och luften på var sida om fotot.
  const luft = 2 * KORT_LUFT;
  const mobil = tvaKolumner ? `calc( 50vw - ${22 + luft}px)` : `calc( 100vw - ${MARGINAL_MOBIL + luft}px)`;
  return `(max-width:540px) ${mobil}, (max-width:600px) calc( 50vw - ${26 + luft}px), (max-width:900px) calc( 50vw - ${36 + luft}px), (max-width:${FAST_FRAN - 1}px) calc( 25vw - ${28 + luft}px), ${datornsSizes(KORT_DATOR, [1], `${KORT_OMSKALAD}px`)}`;
}
