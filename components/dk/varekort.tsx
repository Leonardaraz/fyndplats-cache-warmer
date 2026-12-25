import Image from "next/image";
import Link from "next/link";
import { bildAdress } from "../../lib/dk/billede";
import type { Kort } from "../../lib/dk/katalog";
import { kr } from "../../lib/dk/pris";
import { Foerpris } from "./foerpris";
import { snitTekst } from "../../lib/dk/omtaler";
import { Stjerner } from "./stjerner";
import { Hjerte } from "./favoritter";

/** Så bred är bilden: fyra kort på dator, tre på surfplatta, två på mobil. */
const BREDD = "(min-width: 1000px) 265px, (min-width: 700px) 31vw, 46vw";

export function Varekort({ k, forst = false }: { k: Kort; forst?: boolean }) {
  return (
    <div className="dk-kort">
    <Link className="prod" href={`/produkt/${k.adress}`} prefetch={false}>
      <div className="pimg">
        {!k.iLager && <span className="oos-badge">Udsolgt</span>}
        {k.kvar && <span className="low-stock-badge">Kun {k.kvar} tilbage</span>}
        {k.bild && <Image className="dk-kort-bild" src={bildAdress(k.bild)} alt="" fill sizes={BREDD} priority={forst} />}
        {k.bild2 && <Image className="dk-kort-bild dk-kort-bild2" src={bildAdress(k.bild2)} alt="" fill sizes={BREDD} loading="lazy" />}
      </div>
      <div className="pbody">
        <div className="pname">{k.namn}</div>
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
        </div>
      </div>
    </Link>
    <Hjerte id={k.id} navn={k.namn} />
    </div>
  );
}
