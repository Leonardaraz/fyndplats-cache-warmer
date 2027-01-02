// Den danska butikens mejl. Samma utseende som de svenska (emails/_layout.tsx).
//
// ☠️ Orderbekräftelsen är kundens avtal på ett varaktigt medium (forbrugeraftaleloven
// § 13): betingelserne och fortrydelsesformularen följer med som pdf, och EU:s
// meddelande om den lagstadgade garantin står i mejlet.

import { Body, Column, Container, Head, Hr, Html, Img, Link, Preview, Row, Section, Text } from "@react-email/components";
import type { ReactNode } from "react";
import { bildIStorlek } from "../../lib/dk/billede";
import type { Beskedvare } from "../../lib/dk/besked";
import { absolut, adresselinje, bolag } from "../../lib/dk/butik";
import type { Forsendelse, Ordre, Ordrelinje } from "../../lib/dk/kasse/flow";
import { momsAf } from "../../lib/dk/kasse/wix-ordre";
import { BEKRAEFT_DAGE, type Tilmelding } from "../../lib/dk/nyhedsbrev";
import { kr } from "../../lib/dk/pris";
import { LOVENS_DAGE, returOpsummering } from "../../lib/dk/retur";
import { sporingslink } from "../../lib/dk/sporing";
import { daTekst } from "../../lib/dk/tekst";
import { hartNod } from "../../lib/hart-nod";
import { block, BRAND, text } from "../_layout";

const smaa = { fontSize: "13px", color: BRAND.muted, lineHeight: "1.5", margin: "4px 0" };
const link = { color: BRAND.cta, fontWeight: 600 };
const belob = (ore: number) => kr(ore / 100);
const ordreside = (o: Pick<Ordre, "_id" | "noegle">) => absolut(`/ordre?o=${o._id}&k=${o.noegle}`);

/** Hårde mellemrum som på siden, men uden det usynlige tegn: ældre mailprogrammer viser det som en firkant. */
const hel = (t: string) => daTekst(t).replaceAll("\u2060", "");
const Hel = ({ children }: { children: string }) => <span style={{ whiteSpace: "nowrap" }}>{hel(children)}</span>;

const nyhedsside = (handling: "bekraeft" | "afmeld", id: string) => absolut(`/nyhedsbrev?${handling}=${id}`);

/** `afmeld` er samtykkets id, i mails, som er reklame. */
function Skal({ forhaand, afmeld, children }: { forhaand: string; afmeld?: string; children: ReactNode }) {
  const b = bolag();
  return (
    <Html lang="da">
      <Head />
      <Preview>{forhaand}</Preview>
      <Body style={{ background: BRAND.warm, margin: 0, padding: 0, color: BRAND.ink, fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif" }}>
        <Container style={{ padding: "20px 12px" }}>
          <Section style={{ maxWidth: "600px", margin: "0 auto", background: "#ffffff", borderRadius: "16px", overflow: "hidden" }}>
            <Section style={{ background: BRAND.char, padding: "20px 28px", textAlign: "center" }}>
              <Img src={absolut("/email-logo")} alt="Fyndplats" width="189" height="44" style={{ display: "block", margin: "0 auto", border: 0 }} />
            </Section>
            <div style={{ height: "6px", background: BRAND.orange }} />
            <Section style={{ padding: "32px 28px 8px 28px" }}>{hartNod(children, hel)}</Section>
            <Section style={{ background: "#fafafa", padding: "28px", textAlign: "center", borderTop: `1px solid ${BRAND.line}` }}>
              <Text style={{ ...smaa, fontWeight: 700, color: BRAND.ink }}>Har du brug for hjælp?</Text>
              <Text style={smaa}>
                Skriv til{" "}
                <Link href={`mailto:${b.mejl}`} style={link}>
                  {b.mejl}
                </Link>{" "}
                eller ring <Hel>{b.telefon}</Hel>
              </Text>
              <Hr style={{ borderColor: BRAND.line, margin: "18px 0 14px 0" }} />
              <Text style={{ ...smaa, fontSize: "12px" }}>
                {b.namn}
                {adresselinje() ? ` · ${adresselinje()}` : ""} · <Hel>{b.registrering}</Hel> · <Hel>{b.moms}</Hel>
              </Text>
              <Text style={{ ...smaa, fontSize: "12px" }}>
                <Link href={absolut("/")} style={link}>
                  www.fyndplats.dk
                </Link>
              </Text>
              {afmeld && (
                <Text style={{ ...smaa, fontSize: "12px" }}>
                  Du får denne mail, fordi du er tilmeldt nyhedsbrevet.{" "}
                  <Link href={nyhedsside("afmeld", afmeld)} style={link}>
                    Afmeld nyhedsbrevet
                  </Link>
                </Text>
              )}
            </Section>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

const Knap = ({ href, children }: { href: string; children: ReactNode }) => (
  <Section style={{ textAlign: "center", margin: "22px 0" }}>
    <Link href={href} style={block.ctaButton}>
      {children}
    </Link>
  </Section>
);

const Ordrekort = ({ o, dato, etiket }: { o: Ordre; dato: string; etiket: string }) => (
  <Section style={block.card}>
    <Row>
      <Column>
        <Text style={{ ...text.muted, margin: 0 }}>Ordrenummer</Text>
        <Text style={{ fontSize: "16px", fontWeight: 800, margin: "2px 0 0 0" }}>{o._id}</Text>
      </Column>
      <Column align="right">
        <Text style={{ ...text.muted, margin: 0 }}>{etiket}</Text>
        <Text style={{ fontSize: "14px", fontWeight: 600, margin: "2px 0 0 0" }}>{dato}</Text>
      </Column>
    </Row>
  </Section>
);

function Linjer({ o }: { o: Pick<Ordre, "linjer"> }) {
  return (
    <>
      {o.linjer.map((l) => (
        <Section key={`${l.v}${l.t}`} style={{ borderBottom: `1px solid ${BRAND.line}`, padding: "12px 0" }}>
          <Row>
            {l.billede && (
              <Column style={{ width: "68px", verticalAlign: "top" }}>
                <Img src={bildIStorlek({ id: l.billede }, 112)} alt="" width="56" height="56" style={{ borderRadius: "8px", border: `1px solid ${BRAND.line}` }} />
              </Column>
            )}
            <Column style={{ verticalAlign: "top" }}>
              <Text style={{ fontSize: "14px", fontWeight: 700, lineHeight: "1.4", margin: 0 }}>{hel(l.navn)}</Text>
              {l.val.length > 0 && <Text style={{ ...smaa, fontSize: "12px", margin: "2px 0 0 0" }}>{l.val.join(", ")}</Text>}
              <Text style={{ ...smaa, fontSize: "12px", margin: "2px 0 0 0" }}>
                Antal: {l.antal}
                {l.antal > 1 && <> · <Hel>{`${belob(l.prisOre)} pr. stk.`}</Hel></>}
              </Text>
            </Column>
            <Column align="right" style={{ width: "100px", verticalAlign: "top" }}>
              <Text style={{ fontSize: "14px", fontWeight: 700, margin: 0 }}>{belob(l.prisOre * l.antal)}</Text>
            </Column>
          </Row>
        </Section>
      ))}
    </>
  );
}

const Raekke = ({ navn, vaerdi, stor = false }: { navn: string; vaerdi: string; stor?: boolean }) => (
  <Row style={{ padding: "4px 0" }}>
    <Column>
      <Text style={{ margin: 0, fontSize: stor ? "16px" : "14px", fontWeight: stor ? 800 : 400 }}>{navn}</Text>
    </Column>
    <Column align="right">
      <Text style={{ margin: 0, fontSize: stor ? "18px" : "14px", fontWeight: stor ? 800 : 400, color: stor ? BRAND.cta : BRAND.ink }}>{vaerdi}</Text>
    </Column>
  </Row>
);

const Adresse = ({ o }: { o: Ordre }) => (
  <Text style={{ fontSize: "14px", margin: 0, lineHeight: "1.5" }}>
    {o.kunde.fornavn} {o.kunde.efternavn}
    <br />
    {o.kunde.adresse}
    <br />
    {o.kunde.adresse2 && (
      <>
        {o.kunde.adresse2}
        <br />
      </>
    )}
    {o.kunde.postnr} {o.kunde.by}
  </Text>
);

export function Ordrebekraeftelse({ o, dato }: { o: Ordre; dato: string }) {
  const moms = o.linjer.reduce((s, l) => s + momsAf(l.prisOre * l.antal), 0);
  return (
    <Skal forhaand={`Tak for din ordre ${o._id}. Vi skriver igen, når den er sendt.`}>
      <Text style={text.h1}>Tak for din ordre, {o.kunde.fornavn}!</Text>
      <Text style={text.body}>Vi har modtaget din ordre og gør den klar. Leveringen tager normalt {o.leveranstid}, og du får en e-mail med et nummer til at følge pakken, når den er sendt.</Text>
      <Ordrekort o={o} dato={dato} etiket="Dato" />
      <Text style={text.h2}>Din ordre</Text>
      <Linjer o={o} />
      <Section style={{ marginTop: "12px" }}>
        <Raekke navn="Varer" vaerdi={belob(o.sumOre)} />
        <Raekke navn="Levering" vaerdi="Gratis" />
        <Hr style={{ borderColor: BRAND.line, margin: "10px 0" }} />
        <Raekke navn="I alt" vaerdi={belob(o.sumOre)} stor />
        <Raekke navn="Heraf moms, 25 %" vaerdi={belob(moms)} />
      </Section>
      <Text style={text.h2}>Leveringsadresse</Text>
      <Adresse o={o} />
      <Text style={text.h2}>Betaling</Text>
      <Text style={{ ...text.body, fontSize: "14px" }}>
        {o.metode ?? "Betaling"}: {belob(o.sumOre)} er reserveret. Vi trækker først pengene, når hele ordren er sendt.
      </Text>
      <Knap href={ordreside(o)}>Se din ordre</Knap>
      <Text style={text.h2}>Fortrydelse og reklamation</Text>
      <Text style={{ ...text.body, fontSize: "14px" }}>
        {returOpsummering(o.returdage)} Brug{" "}
        <Link href={absolut("/fortryd-aftale")} style={link}>
          Fortryd aftale
        </Link>{" "}
        på siden, skriv til os, eller brug den vedhæftede formular. Du skal sende varen tilbage senest {LOVENS_DAGE} dage efter, at du har fortrudt, og du betaler selv returfragten til vores returlager i EU.
      </Text>
      <Text style={{ ...text.body, fontSize: "14px" }}>Du har 2 års reklamationsret efter købeloven. Handelsbetingelserne og fortrydelsesformularen er vedhæftet. Gem denne mail. Den er din kvittering og dit købsbevis.</Text>
      <Link href="https://europa.eu/youreurope/garantier">
        <Img src={absolut("/dk/retlig-garanti.jpg")} width="544" alt="Retlig garanti på mindst to år for varer, der sælges i Den Europæiske Union. Læs mere på europa.eu/youreurope/garantier." style={{ width: "100%", maxWidth: "544px", height: "auto", border: `1px solid ${BRAND.line}`, borderRadius: "10px", margin: "12px 0 24px" }} />
      </Link>
    </Skal>
  );
}

export function Sendt({ o, f, dato }: { o: Ordre; f: Forsendelse; dato: string }) {
  return (
    <Skal forhaand={`Din ordre ${o._id} er på vej.`}>
      <Text style={text.h1}>Din pakke er på vej, {o.kunde.fornavn}!</Text>
      <Text style={text.body}>Pakken er sendt fra vores lager. Der kan gå en dag, før transportøren viser, hvor den er.</Text>
      <Ordrekort o={o} dato={dato} etiket="Sendt" />
      <Text style={text.h2}>Følg pakken</Text>
      <Text style={{ ...text.body, fontSize: "14px" }}>
        {f.transportoer ? `${f.transportoer}, nummer ` : "Nummer "}
        <strong>{f.nummer}</strong>
      </Text>
      <Knap href={sporingslink(f)}>Følg pakken</Knap>
      <Text style={text.h2}>Leveringsadresse</Text>
      <Adresse o={o} />
      <Text style={{ ...text.body, fontSize: "14px", marginTop: "18px" }}>
        Har du bestilt flere varer, kan de komme i hver sin pakke. Vi trækker pengene, når den sidste er sendt. Er pakken skadet, når den kommer, så tag et billede og skriv til os.
      </Text>
    </Skal>
  );
}

export function Leveret({ o }: { o: Ordre }) {
  return (
    <Skal forhaand={`Din ordre ${o._id} er leveret.`}>
      <Text style={text.h1}>Din pakke er leveret</Text>
      <Text style={text.body}>Hej {o.kunde.fornavn}. Transportøren melder, at din ordre {o._id} er leveret. Vi håber, du bliver glad for den.</Text>
      <Text style={text.body}>Kan du ikke finde pakken, så se efter ved døren, hos naboen og i pakkeboksen. Skriv til os, hvis den stadig mangler, eller hvis noget er skadet.</Text>
      <Knap href={ordreside(o)}>Se din ordre</Knap>
      <Text style={{ ...text.body, fontSize: "14px" }}>
        {returOpsummering(o.returdage)}{" "}
        <Link href={absolut("/returnering")} style={link}>
          Sådan returnerer du
        </Link>
      </Text>
    </Skal>
  );
}

export function PaaLager({ v }: { v: Beskedvare }) {
  return (
    <Skal forhaand={`${v.navn} er på lager igen.`}>
      <Text style={text.h1}>Varen er på lager igen</Text>
      <Text style={text.body}>
        Du bad om besked, når {v.navn}
        {v.valg ? ` (${v.valg})` : ""} kom på lager. Nu kan du købe den.
      </Text>
      <Knap href={absolut(`/produkt/${v.adresse}`)}>Se varen</Knap>
      <Text style={{ ...text.body, fontSize: "14px" }}>Vi har slettet din adresse fra listen og skriver ikke til dig igen om den her vare.</Text>
    </Skal>
  );
}

export function Loginkode({ kode, token }: { kode: string; token: string }) {
  return (
    <Skal forhaand={`Din kode er ${kode}. Den gælder i 15 minutter.`}>
      <Text style={text.h1}>Din kode er {kode}</Text>
      <Text style={text.body}>Skriv koden på siden, hvor du er ved at logge ind, eller tryk på knappen her. Begge dele gælder i 15 minutter.</Text>
      <Knap href={absolut(`/konto?t=${token}`)}>Log ind</Knap>
      <Text style={{ ...text.body, fontSize: "14px" }}>Har du ikke bedt om en kode? Så skal du ikke gøre noget. Ingen kan logge ind uden den.</Text>
    </Skal>
  );
}

export function Annulleret({ o }: { o: Ordre }) {
  return (
    <Skal forhaand={`Din ordre ${o._id} er annulleret. Der er ikke trukket penge.`}>
      <Text style={text.h1}>Din ordre er annulleret</Text>
      <Text style={text.body}>
        Hej {o.kunde.fornavn}. Din ordre {o._id} er annulleret, og reservationen på {belob(o.sumOre)} er ophævet. Der er ikke trukket penge. Det kan tage nogle dage, før reservationen forsvinder hos din bank.
      </Text>
      <Text style={text.h2}>Ordren</Text>
      <Linjer o={o} />
      <Text style={{ ...text.body, marginTop: "18px" }}>Har du ikke bedt om det, eller har du spørgsmål, så skriv til os.</Text>
    </Skal>
  );
}

export function Tilbagebetaling({ o, ore }: { o: Ordre; ore: number }) {
  return (
    <Skal forhaand={`Vi har betalt ${belob(ore)} tilbage for ordre ${o._id}.`}>
      <Text style={text.h1}>Vi har betalt {belob(ore)} tilbage</Text>
      <Text style={text.body}>
        Hej {o.kunde.fornavn}. Beløbet gælder din ordre {o._id} og går tilbage samme vej, som du betalte{o.metode ? ` (${o.metode})` : ""}. Der går normalt <Hel>5–10 hverdage</Hel>, før du kan se det på din konto.
      </Text>
      <Knap href={ordreside(o)}>Se din ordre</Knap>
    </Skal>
  );
}

export interface Fortrydelse {
  nummer: string;
  navn: string;
  mejl: string;
  ordre: string;
  varer: string;
  /** "24. december 2026 kl. 14.05" */
  tidspunkt: string;
}

/** Kvittot på ångern (forbrugeraftaleloven § 20 a, stk. 4): innehållet, datumet och tidpunkten. */
export function Fortrydelseskvittering({ f }: { f: Fortrydelse }) {
  return (
    <Skal forhaand={`Vi har modtaget din fortrydelse for ordre ${f.ordre}.`}>
      <Text style={text.h1}>Vi har modtaget din fortrydelse</Text>
      <Text style={text.body}>Hej {f.navn}. Det her er din kvittering. Du behøver ikke gøre mere for at fortryde aftalen.</Text>
      <Section style={block.card}>
        <Raekke navn="Modtaget" vaerdi={f.tidspunkt} />
        <Raekke navn="Sagsnummer" vaerdi={f.nummer} />
        <Raekke navn="Ordrenummer" vaerdi={f.ordre} />
        <Raekke navn="Navn" vaerdi={f.navn} />
        <Raekke navn="E-mail" vaerdi={f.mejl} />
        <Raekke navn="Varer" vaerdi={f.varer} />
      </Section>
      <Text style={text.h2}>Hvad sker der nu?</Text>
      <Text style={text.body}>Er varen ikke sendt, annullerer vi ordren og ophæver reservationen. Så skal du ikke gøre noget.</Text>
      <Text style={text.body}>
        Har du fået varen, sender vi dig returadressen på e-mail inden for 1 hverdag. Send ikke varen før. Du skal sende den senest {LOVENS_DAGE} dage efter i dag, og du betaler selv fragten til vores returlager i EU. Brug et nummer, der
        kan spores, og gem kvitteringen.
      </Text>
      <Text style={text.body}>Vi betaler tilbage senest {LOVENS_DAGE} dage efter i dag. Vi kan vente, til vi har fået varen, eller til du har vist, at den er sendt.</Text>
      <Text style={{ ...text.body, fontSize: "14px" }}>
        <Link href={absolut("/returnering")} style={link}>
          Læs mere om fortrydelse og returnering
        </Link>
      </Text>
    </Skal>
  );
}

export function Bekraeft({ t }: { t: Tilmelding }) {
  return (
    <Skal forhaand="Tryk på knappen, så er du tilmeldt nyhedsbrevet.">
      <Text style={text.h1}>Bekræft din tilmelding</Text>
      <Text style={text.body}>Tryk på knappen, så er du tilmeldt nyhedsbrevet fra Fyndplats. Den virker i {BEKRAEFT_DAGE} dage.</Text>
      <Knap href={nyhedsside("bekraeft", t._id)}>Bekræft tilmelding</Knap>
      <Text style={text.h2}>Det har du sagt ja til</Text>
      <Text style={{ ...text.body, fontSize: "14px" }}>{t.tekst}</Text>
      <Text style={{ ...text.body, fontSize: "14px" }}>Har du ikke bedt om mailen, skal du ikke gøre noget. Så er du ikke tilmeldt, og vi sletter din adresse.</Text>
    </Skal>
  );
}

export function Afmeldt() {
  return (
    <Skal forhaand="Vi sender dig ikke flere nyhedsbreve.">
      <Text style={text.h1}>Du er afmeldt</Text>
      <Text style={text.body}>Vi har modtaget din afmelding og sender dig ikke flere nyhedsbreve. Har du en ordre hos os, skriver vi stadig til dig om den.</Text>
    </Skal>
  );
}

export function Kurvpaamindelse({ linjer, link: kurven, samtykkeId }: { linjer: Ordrelinje[]; link: string; samtykkeId: string }) {
  return (
    <Skal forhaand="Varerne er stadig på lager." afmeld={samtykkeId}>
      <Text style={text.h1}>Du har varer i kurven</Text>
      <Text style={text.body}>Vil du stadig have dem? Priserne er med moms og levering, og de gjaldt, da vi sendte mailen.</Text>
      <Linjer o={{ linjer }} />
      <Knap href={kurven}>Gå til kurven</Knap>
    </Skal>
  );
}
