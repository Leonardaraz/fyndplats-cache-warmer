import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Broedkrummer, Schema } from "../../../../components/dk/broedkrummer";
import { Guidelinks } from "../../../../components/dk/guidelinks";
import { Omtaler } from "../../../../components/dk/omtaler";
import { Varekort } from "../../../../components/dk/varekort";
import { Varevisning } from "../../../../components/dk/varevisning";
import { NaboRaekke } from "../../../../components/dk/naboer";
import { MattBild } from "../../../../components/matt-sektion";
import { bildAdress } from "../../../../lib/dk/billede";
import { guiderOm } from "../../../../lib/dk/blog";
import { hamtaGuider, hamtaFund, hamtaInstallningar, hamtaKatalog, hamtaOmtaler, hamtaVara } from "../../../../lib/dk/data";
import { ELAFFALD, ELAFFALD_TITEL } from "../../../../lib/dk/elaffald";
import { medFund, trinNu, type Fund } from "../../../../lib/dk/fund";
import { variantPris } from "../../../../lib/dk/katalog";
import { tillatelser } from "../../../../lib/dk/lage";
import { kanTegnes, skitse } from "../../../../lib/dk/maalbillede";
import { naboer } from "../../../../lib/dk/nabo";
import { oenskelink } from "../../../../lib/dk/oenske";
import { returOpsummering } from "../../../../lib/dk/retur";
import { returfragtFor } from "../../../../lib/dk/returfragt";
import { sideMeta, sporgsmaalSchema, vareSchema } from "../../../../lib/dk/seo";
import { BRUGSANVISNING, hamtaProducent } from "../../../../lib/dk/sikkerhed";
import { spoergLink } from "../../../../lib/dk/spoerg";
import { mattFoto } from "../../../../lib/foto-matt";
import { kortLivslangd } from "../../../../lib/kort-livslangd";
// GoWish-ikonen i købsraden ser ud som i den svenske butik.
import "../../../produkt/[slug]/gowish.css";
import { erKort } from "../../../../lib/dk/tekst";
import { daNod } from "../../../../lib/dk/tekst-nod";

export const revalidate = 86400;
export const generateStaticParams = () => [];

type Props = { params: Promise<{ slug: string }> };

async function hent(slug: string) {
  const [butik, inst, alleFund] = await Promise.all([hamtaKatalog(), hamtaInstallningar(), hamtaFund()]);
  const id = butik.adresser.get(slug);
  // Hela raden, med alla bilder. Kan den inte läsas visas ingen halv sida.
  const vare = id ? await hamtaVara(id) : null;
  if (!vare?.aktiv) return null;
  const nu = Date.now();
  const normal = butik.priser.get(vare._id);
  const fundet = (alle: Fund[]) => alle.find((f) => f.vare === vare._id && trinNu(f, nu) !== null);
  // Et fund kan være solgt for et øjeblik siden, og prisen falder hver time: læs det på ny,
  // og lad siden gælde i fem minutter, hvis jobbet, der bygger den om, skulle udeblive.
  const fund = fundet(alleFund) && fundet(await hamtaFund(true));
  const pris = normal && medFund(normal, fund, nu);
  if (pris?.fund) await kortLivslangd();
  return { butik, inst, vare, pris, kort: butik.kort.get(vare._id) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const x = await hent((await params).slug);
  if (!x) return {};
  return sideMeta({ sti: `/produkt/${x.vare.adress}`, titel: x.vare.titel, beskrivelse: x.vare.beskrivning, lage: x.inst.lage, vis: Boolean(x.kort), bild: x.vare.bilder[0], svensk: x.kort && x.vare.svenskAdress ? `/produkt/${x.vare.svenskAdress}` : undefined });
}

export default async function Vareside({ params }: Props) {
  const x = await hent((await params).slug);
  if (!x) notFound();
  const { butik, inst, vare, pris } = x;
  const tekst = vare.text;
  const maal = kanTegnes(vare.namn, vare.val.map((v) => v.namn)) ? skitse(vare.text.mal) : null;
  const [producent, omtaler, maalfoto, guider] = await Promise.all([hamtaProducent(vare._id), hamtaOmtaler(vare._id), maal && mattFoto("", bildAdress(vare.bilder[0]), maal), hamtaGuider()]);
  const kategori = butik.kategorier.get(vare.kategori);
  const afdeling = kategori?.avdelning ? butik.kategorier.get(kategori.avdelning) : undefined;
  const { kop } = tillatelser(inst.lage);
  const lignende = (butik.listor.get(vare.kategori) ?? []).filter((k) => k.id !== vare._id && k.iLager).slice(0, 4);
  const led = [
    ...(afdeling ? [{ navn: afdeling.namn, sti: `/kategori/${afdeling._id}` }] : []),
    ...(kategori ? [{ navn: kategori.namn, sti: `/kategori/${kategori._id}` }] : []),
    { navn: vare.namn },
  ];
  return daNod(
    <div className="container dk-vareside">
      <Broedkrummer led={led} klasse="crumbs crumbs-pdp" />
      {kategori && <NaboRaekke naboer={naboer(butik.listor.get(vare.kategori) ?? [], vare._id)} hylde={{ navn: kategori.namn, adresse: kategori._id }} />}
      <Schema data={vareSchema(vare, pris, inst)} />
      <Varevisning
        vare={{ id: vare._id, navn: vare.namn, val: vare.val, varianter: vare.varianter, bilder: vare.bilder, film: vare.film, priser: vare.varianter.map((v) => variantPris(pris, v.id)), ...(pris?.fund ? { fund: { til: pris.fund.til, naeste: pris.fund.naeste } } : {}) }}
        omt={x.kort?.omt}
        noegle={tekst.punkter.slice(0, 4)}
        kop={kop}
        oppnar={inst.oppnar}
        leveranstid={inst.leveranstid}
        returdage={inst.returdage}
        returfragt={returfragtFor(vare.paket)}
        oenske={oenskelink(vare.adress)}
      />
      <div className="pdp-detail">
        {tekst.mal.length > 0 && (
          <section className="pdp-section pdp-matt">
            <h2>Mål og materialer</h2>
            {maal && maalfoto && <MattBild foto={maalfoto} vagrat={maal.forsta.text} lodrat={maal.hojd.text} />}
            <dl className="pdp-matt-tabell">
              {tekst.mal.map(([navn, vaerdi]) => (
                <div key={navn}>
                  <dt>{navn}</dt>
                  <dd>{vaerdi}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        <section className="pdp-section pdp-om">
          <h2>Om varen</h2>
          <div className="pdp-desc">
            <p>{tekst.intro}</p>
            {tekst.stycken && (
              <div className={erKort(tekst.stycken) ? "dk-fordele" : undefined}>
                {tekst.stycken.map(([overskrift, afsnit]) => (
                  <div key={overskrift}>
                    <h3>{overskrift}</h3>
                    <p>{afsnit}</p>
                  </div>
                ))}
              </div>
            )}
            {tekst.punkter.length > 4 && (
              <ul>
                {tekst.punkter.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
          </div>
          <div className="pdp-flikar">
            {tekst.skotsel && (
              <details className="pdp-flik">
                <summary>Brug og vedligeholdelse</summary>
                <div className="pdp-flik-body">
                  <p>{tekst.skotsel}</p>
                </div>
              </details>
            )}
            {tekst.fragor.length > 0 && (
              <details className="pdp-flik">
                <summary>Spørgsmål og svar</summary>
                <div className="pdp-flik-body">
                  {tekst.fragor.map(([q, a]) => (
                    <p key={q}>
                      <strong>{q}</strong>
                      <br />
                      {a}
                    </p>
                  ))}
                </div>
              </details>
            )}
            <details className="pdp-flik">
              <summary>Produktsikkerhed</summary>
              <div className="pdp-flik-body">
                {producent && (
                  <p>
                    <strong>Producent og ansvarlig i EU:</strong>
                    <br />
                    {producent.navn}
                    {producent.linjer.map((l) => (
                      <span key={l}>
                        <br />
                        {l}
                      </span>
                    ))}
                    <br />
                    E-mail: {producent.mejl}
                  </p>
                )}
                <p>
                  <strong>Produkt:</strong> {vare.namn}
                </p>
                <ul>
                  {[...tekst.sakerhet, BRUGSANVISNING].map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            </details>
            {vare.el && (
              <details className="pdp-flik">
                <summary>{ELAFFALD_TITEL}</summary>
                <div className="pdp-flik-body">
                  <ul>
                    {ELAFFALD.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
              </details>
            )}
            <details className="pdp-flik">
              <summary>Levering og returnering</summary>
              <div className="pdp-flik-body">
                <p>
                  Leveringen er gratis og tager normalt {inst.leveranstid}. Vi leverer til hele Danmark undtagen Bornholm, Grønland og Færøerne.
                </p>
                <p>
                  {returOpsummering(inst.returdage)} Du betaler selv for at sende den retur. {returfragtFor(vare.paket) ?? "Varen kan sendes som almindelig pakke."}{" "}
                  <a href="/returnering">Læs om fortrydelse og returnering</a>
                </p>
              </div>
            </details>
            <details className="pdp-flik">
              <summary>Spørg om varen</summary>
              <div className="pdp-flik-body">
                <p>Er du i tvivl om noget, så skriv til os. Vi svarer normalt inden for 1–2 hverdage.</p>
                <p>
                  <a href={spoergLink(vare.adress)}>Stil et spørgsmål om varen</a>
                </p>
              </div>
            </details>
          </div>
        </section>
        <Guidelinks guider={guiderOm(guider, [vare.kategori], vare.adress)} />
        {tekst.fragor.length > 0 && <Schema data={sporgsmaalSchema(tekst.fragor)} />}
      </div>
      {x.kort?.omt && <Omtaler omtaler={omtaler} sum={x.kort.omt} />}
      {lignende.length > 0 && (
        <section className="pdp-section dk-lignende">
          <h2>Lignende varer</h2>
          <div className="prodgrid listgrid">
            {lignende.map((k) => (
              <Varekort key={k.id} k={k} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
