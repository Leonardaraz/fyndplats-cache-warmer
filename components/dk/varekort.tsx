import Link from "next/link";
import { bildAdress } from "../../lib/dk/billede";
import type { Kort } from "../../lib/dk/katalog";
import { kr } from "../../lib/dk/pris";
import { Foerpris } from "./foerpris";
import { Kortbilleder } from "./kortbilleder";
import { snitTekst } from "../../lib/dk/omtaler";
import { Stjerner } from "./stjerner";
import { Hjerte } from "./favoritter";
import { KortNamn } from "../kort-namn";

/** Så bred är bilden: fyra kort på dator, tre på surfplatta, två på mobil. Kortets ruta är
 *  247 punkter, som i Sverige: då ritas filen utan att skalas om. */
const BREDD = "(min-width: 1000px) 247px, (min-width: 700px) 31vw, 46vw";

export function Varekort({ k, forst = false }: { k: Kort; forst?: boolean }) {
  return (
    <div className="dk-kort">
    <Link className="prod" href={`/produkt/${k.adress}`} prefetch={false}>
      <div className="pimg">
        {!k.iLager && <span className="oos-badge">Udsolgt</span>}
        {k.kvar && <span className="low-stock-badge"><span className="kvar-endast">Kun </span>{k.kvar} tilbage</span>}
        {k.bild && <Kortbilleder billede={bildAdress(k.bild)} {...(k.bild2 ? { naeste: bildAdress(k.bild2) } : {})} bredde={BREDD} forst={forst} />}
      </div>
      <div className="pbody">
        <KortNamn namn={k.namn} />
        {k.omt && (
          <div className="prating">
            <span className="sr-only">
              {snitTekst(k.omt.snit)} af 5 stjerner, {k.omt.antal.toLocaleString("da-DK")} {k.omt.antal === 1 ? "bedømmelse" : "bedømmelser"}
            </span>
            <Stjerner snit={k.omt.snit} klasse="prating-stars" />
            <span className="prating-val" aria-hidden="true">
              {snitTekst(k.omt.snit)}
            </span>
            <span className="prating-count" aria-hidden="true">
              ({k.omt.antal.toLocaleString("da-DK")})
            </span>
          </div>
        )}
        <div className="prow">
          <span className="pprice">
            <span className="pprice-now">
              {k.fran ? "Fra " : ""}
              {kr(k.pris)}
              {k.foer && <Foerpris foer={k.foer} kort />}
            </span>
          </span>
          {/* Leveringen er gratis på alle varer i Danmark. En udsolgt vare kan ikke købes: dér siger linjen intet. */}
          {k.iLager && <span className="pfrakt fri">Gratis levering</span>}
        </div>
      </div>
    </Link>
    <Hjerte id={k.id} navn={k.namn} />
    </div>
  );
}
