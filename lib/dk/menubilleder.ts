// Hvilken vare viser en kategori i menuen og i listerne over kategorier.
//
// Billederne tegnes så små som 30 px. Den første vare i listen er derfor ofte et dårligt
// valg: et hvidt bord på hvid baggrund kan ikke ses, "Pavilloner" viste en tagplade og
// "Sminkeborde" en stol. Alle 358 billeder er set igennem i den størrelse (2026-12-31).
//
// Rækkefølgen (menyBilder i menu.ts):
//   1. afdelingens eget valg herunder,
//   2. vores egne valg til kategorier, hvor de svenske ikke slår til,
//   3. de svenske valg (lib/meny-bild-val.ts), set igennem én for én,
//   4. ellers den første vare på lager, hvis billede ingen anden bruger.
// Et valg, der er udsolgt eller væk, falder tilbage på det næste. Adresserne er varernes
// svenske, så listen siger ikke mere, end den svenske butik allerede viser.

import { MENY_BILD_VAL } from "../meny-bild-val.ts";

export interface Menuvalg {
  /** Afdelingens adresse → varens svenske adresse. */
  afdelinger: Readonly<Record<string, string>>;
  /** Varer med et godt lille billede, det bedste sæt først. */
  gode: readonly ReadonlySet<string>[];
}

const AFDELINGER: Menuvalg["afdelinger"] = {
  moebler: "fatolj-petrolbla-manchester-fotpall",
  badevaerelse: "spegelskap-56x65-brun-traton-oppen-hylla",
  koekken: "koksmaskin-1400w-7-liter-svart",
  bolig: "konstvaxt-monstera-180-cm-kruka",
  have: "loungeset-rotting-4-delar-l-form-191-cm",
  kaeledyr: "hundkoja-tra-oppningsbart-tak-fonster",
  "sport-og-fritid": "basketkorg-vaggmontering-46-cm-nat",
  byg: "trappracke-smidesjarn-2-steg-svart",
  "bil-og-garage": "pallbockar-bil-par-sparrstang-lasstift",
  vaerktoej: "momentnyckelsats-klick-bits-och-hylsor",
  erhverv: "sackvagn-aluminium-tvahjuligt-fyrhjuligt-lage",
};

const EGNE: ReadonlySet<string> = new Set([
  "akustikpaneler-tralameller-valnot-fyra-stycken",
  "badrumsskap-bambu-120-cm-hyllor",
  "balkongset-akaciatra-rottingsitsar-runt-bord-60-74",
  "bilsatesoverdrag-framsaten-konstlader-beige-halvslutna",
  "bokhylla-metallram-fem-plan",
  "buljonggryta-11-4-liter-glaslock",
  "chefsstol-svart-konstlader-73-cm-rygg",
  "cykelkarra-hund-20-tum-universalkoppling",
  "epdm-takduk-gummi-svart",
  "fallbar-paviljong-natvaggar-hojdjustering",
  "fjarrstyrt-parkeringslas-kallvalsat-stal",
  "golvlampa-trebensstativ-vit-tygskarm",
  "gummiramper-trottoarkant-127mm-2-pack",
  "hamsterbur-tva-torn-sex-plan-rorsystem-58-x-36-cm",
  "hopfallbar-sackkarra-aluminium-teleskophandtag",
  "hopfallbar-tva-stegsstege-stal-ledstang-halkfritt-oversta-steg",
  "husbilsoverdrag-24-27-fot-klass-a",
  "klostrad-200-cm-sex-nivaer",
  "koksskap-180-cm-tra-svart-arbetsyta",
  "konststensskydd-brun-hdpe-400-x-350-x-280-mm",
  "kontorsstol-cognac-mikrofiber-rutstickad",
  "matvarmare-glasvitrin-tre-hyllor-ledbelysning",
  "nattduksbord-ekfarg-lada-oppet-fack-svarta-ben",
  "slangvinda-automatisk-indragning-vaggfaste-fem-langder-tjugo-till-fyrtio-meter",
  "trappracke-utetrappa-smidesjarn",
]);

export const MENUVALG: Menuvalg = { afdelinger: AFDELINGER, gode: [EGNE, new Set(Object.values(MENY_BILD_VAL))] };
