import type { Metadata } from "next";
import { TOTAL_SHORT, RETURLAGER, EJ_UTHAMTAT_KORT } from "../../lib/retur-policy";
import { BLANKETT } from "../../lib/angerblankett";
import { jsonLdString } from "../../lib/seo";
import { Ikon, Svg } from "../../components/villkor-ikoner";
import { VILLKOR_DATUM, Villkorstext } from "./villkorstext";
import s from "./kopvillkor.module.css";
import { hartNod } from "../../lib/hart-nod";

// Köpvillkor (2026-09-30). Samma designspråk som /omoss: hero, faktarad och
// det viktigaste i korthet överst, sedan villkoren med en innehållsförteckning.
// VILLKORSTEXTEN (punkt 1–12) står i ./villkorstext.tsx, som också blir pdf:en i
// orderbekräftelsen. Sammanfattningen överst säger inget som inte står i punkterna.

export const metadata: Metadata = {
  title: "Köpvillkor",
  description: "Fyndplats allmänna köpvillkor – priser, betalning, leverans, reklamation, ångerrätt, garanti och tvistelösning enligt svensk konsumentlagstiftning.",
  alternates: { canonical: "https://www.fyndplats.se/kopvillkor" },
  openGraph: { type: "website", locale: "sv_SE", siteName: "Fyndplats", url: "https://www.fyndplats.se/kopvillkor", title: "Köpvillkor", description: "Fyndplats allmänna köpvillkor – priser, betalning, leverans, reklamation, ångerrätt, garanti och tvistelösning enligt svensk konsumentlagstiftning.", images: ["https://static.wixstatic.com/media/b379ce_0e6a6260c9f243b3afd79cbaf147b67b~mv2.jpg/v1/fill/w_1200,h_630,al_c,q_85/file.jpg"] },
};

const breadcrumbLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Hem", item: "https://www.fyndplats.se/" },
    { "@type": "ListItem", position: 2, name: "Köpvillkor", item: "https://www.fyndplats.se/kopvillkor" },
  ],
};

/** Innehållsförteckningen. Ankarna sitter på rubrikerna i villkorstexten. */
const INNEHALL: { id: string; rubrik: string }[] = [
  { id: "saljare", rubrik: "1. Säljare" },
  { id: "priser", rubrik: "2. Priser och moms" },
  { id: "bestallning", rubrik: "3. Beställning och avtal" },
  { id: "betalning", rubrik: "4. Betalning" },
  { id: "leverans", rubrik: "5. Leverans och leveranstid" },
  { id: "ej-uthamtade", rubrik: "6. Ej uthämtade paket" },
  { id: "angerratt", rubrik: "7. Ångerrätt och öppet köp" },
  { id: "reklamation", rubrik: "8. Reklamation och garanti" },
  { id: "force-majeure", rubrik: "9. Force majeure" },
  { id: "personuppgifter", rubrik: "10. Personuppgifter" },
  { id: "tvistelosning", rubrik: "11. Tvistelösning" },
  { id: "andring", rubrik: "12. Ändring av villkor" },
  { id: "angerblankett", rubrik: "Ångerblankett" },
];

/** Det viktigaste i korthet. Varje punkt återger vad som står i villkoren. */
const KORTHET: { rubrik: string; text: React.ReactNode; punkt: string }[] = [
  {
    rubrik: "Avtalet",
    text: "Avtal ingås när vi bekräftat din beställning via e-post. Du ska vara minst 18 år, alternativt ha målsmans godkännande.",
    punkt: "bestallning",
  },
  {
    rubrik: "Priser",
    text: "Alla priser anges i svenska kronor inklusive moms (25 %). Fraktkostnader redovisas i kassan innan du slutför ditt köp.",
    punkt: "priser",
  },
  {
    rubrik: "Betalning",
    text: "Kort, Apple Pay och Google Pay via Stripe, eller Klarna.",
    punkt: "betalning",
  },
  {
    rubrik: "Leverans",
    text: "Normal leveranstid är 3–6 arbetsdagar. Frakten är 19 kr, och fri vid köp över 499 kr. Samtliga produkter skickas från lager inom EU.",
    punkt: "leverans",
  },
  {
    rubrik: "Ångerrätt och öppet köp",
    text: TOTAL_SHORT,
    punkt: "angerratt",
  },
  {
    rubrik: "Retur",
    text: `Returfrakten betalas av kunden. ${RETURLAGER} Vid felaktig eller skadad produkt vid leverans står Fyndplats för returkostnaden.`,
    punkt: "angerratt",
  },
  {
    rubrik: "Reklamation",
    text: "Tre års reklamationsrätt enligt konsumentköplagen (2022:260). Ett meddelande inom två månader räknas alltid som i rätt tid.",
    punkt: "reklamation",
  },
  {
    rubrik: "Ej uthämtade paket",
    text: EJ_UTHAMTAT_KORT,
    punkt: "ej-uthamtade",
  },
];

export default function Kopvillkor() {
  return hartNod(
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbLd) }} />

      <section className="om-hero">
        <div className={`container ${s.hero}`}>
          <div className="eyebrow">Information</div>
          <h1>Köpvillkor</h1>
          <p className="om-lede">
            Dessa allmänna villkor gäller när du som konsument handlar hos Fyndplats. Villkoren följer svensk konsumentlagstiftning, däribland konsumentköplagen (2022:260), lagen om distansavtal och avtal utanför affärslokaler (2005:59) samt e-handelslagen (2002:562).
          </p>
          <div className="om-cta">
            <a className="btn btn-primary" href="#villkoren">Läs villkoren</a>
            <a className="btn btn-ghost" href="/kontaktaoss">Kontakta oss</a>
          </div>
        </div>
      </section>

      <section className="om-fakta" aria-label="Köpvillkoren i siffror">
        <div className="container om-fakta-grid">
          <a className="om-fakta-kort" href="#leverans">
            <b>3–6<small> arbetsdagar</small></b>
            <span>Normal leveranstid</span>
          </a>
          <a className="om-fakta-kort" href="#leverans">
            <b>0 kr</b>
            <span>Frakt vid köp över 499 kr</span>
          </a>
          <a className="om-fakta-kort" href="#angerratt">
            <b>30 dagar</b>
            <span>Totalt att ångra eller returnera</span>
          </a>
          <a className="om-fakta-kort" href="#reklamation">
            <b>3 år</b>
            <span>Reklamationsrätt på fel</span>
          </a>
        </div>
      </section>

      <section className="om-sektion">
        <div className="container">
          <div className="om-rubrikrad">
            <div>
              <div className="eyebrow">Sammanfattning</div>
              <h2>Det viktigaste i korthet</h2>
            </div>
            <a className="btn-quiet" href="#villkoren">Hela villkoren</a>
          </div>
          <ul className={s.korthet}>
            {KORTHET.map((k) => (
              <li key={k.rubrik}>
                <span className={s.bock}><Svg d={Ikon.bock} /></span>
                <div>
                  <h3>{k.rubrik}</h3>
                  <p>{k.text} <a className="ihop" href={`#${k.punkt}`}>Se punkt {INNEHALL.findIndex((i) => i.id === k.punkt) + 1}</a></p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${s.villkorsek} ${s.anker}`} id="villkoren">
        <div className={`container ${s.layout}`}>
          <nav className={s.toc} aria-labelledby="innehall-rubrik">
            <h2 className={s.tocRubrik} id="innehall-rubrik">Innehåll</h2>
            <ol>
              {INNEHALL.map((i) => (
                <li key={i.id}><a href={`#${i.id}`}>{i.rubrik}</a></li>
              ))}
            </ol>
          </nav>

          <article className={`prose ${s.brodtext}`}>
            {/* Anropad, inte ritad som komponent: hartNod når bara sidans egna element. */}
            {Villkorstext({ ankare: s.anker })}

            <h2 id="angerblankett" className={s.anker}>Ångerblankett</h2>
            <p>Du kan ångra köpet direkt på sidan <a href="/angra-kop">Ångra köp</a>. Vill du hellre använda en blankett finns den här, som <a href="/angerblankett.pdf">pdf att skriva ut</a> och i din orderbekräftelse.</p>
            <div className="callout">
              <p><strong>{BLANKETT.rubrik}</strong><br />{BLANKETT.nar}</p>
              <ul>
                {BLANKETT.rader.map((r) => <li key={r.text}>{r.text}</li>)}
              </ul>
              <p>{BLANKETT.fot}</p>
            </div>

            <h2 id="relaterade" className={s.anker}>Relaterade sidor</h2>
            <ul className={s.relaterade}>
              <li><a href="/returer">Returer &amp; ångerrätt</a></li>
              <li><a href="/sekretesspolicy">Sekretesspolicy</a></li>
              <li><a href="/vara-butikspolicyer">Våra butikspolicyer</a></li>
              <li><a href="/vanliga-fragor">Vanliga frågor</a></li>
              <li><a href="/kontaktaoss">Kontakta oss</a></li>
            </ul>

            <p style={{ fontSize: 14, color: "var(--soft)", marginTop: 24 }}>Senast uppdaterad: {VILLKOR_DATUM}</p>
          </article>
        </div>
      </section>

      <section className="om-slut">
        <div className={`container om-slut-inner ${s.slut}`}>
          <h2>Frågor om villkoren?</h2>
          <p>Har du frågor är du alltid välkommen att <a href="/kontaktaoss">kontakta oss</a>.</p>
          <div className="om-cta">
            <a className="btn btn-primary" href="/kontaktaoss">Kontakta oss</a>
            <a className="btn om-btn-ljus" href="/returer">Returer &amp; ångerrätt</a>
          </div>
        </div>
      </section>
    </>
  );
}
