import { CartButton } from "./cart";
import { ForetagFotLank, KontoFotLank, KontoLank } from "./konto-lank";
import { ProfilRemsa } from "./profil-remsa";
import { HemLank } from "./hem-lank";
import { WishlistButton } from "./wishlist";
import { SearchBox } from "./searchbox";
import { HuvudGom } from "./huvud-gom";
import { CookieSettingsLink } from "./cookie-settings-link";
import { TillToppenLank } from "./till-toppen-lank";
import { MobileNav } from "./mobilenav";
import { MegaNav } from "./meganav";
import { copyrightAr } from "../lib/copyright";
import { sidhuvudsdata } from "../lib/sidhuvud-data";
import { getPosts } from "../lib/blog";
import { TrustBox } from "./trustpilot";
import { TRUSTBOX_TEMPLATES } from "../lib/trustpilot-profil";
import { getSocialProof } from "../lib/social-proof-live";
import { PaymentMarks } from "./payment-marks";
import { GoogleG } from "./google-g";
import { Mark } from "./mark";

export { GoogleG };


export function Social({ className }: { className?: string }) {
  return (
    <span className={`social ${className || ""}`}>
      <a className="soc-ig" href="https://www.instagram.com/fyndplats/" target="_blank" rel="noopener noreferrer" aria-label="Fyndplats på Instagram">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" fillRule="evenodd" clipRule="evenodd" aria-hidden><path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm5 3.2a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6Zm0 2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Zm5.4-3.3a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3Z" /></svg>
      </a>
      <a className="soc-fb" href="https://www.facebook.com/profile.php?id=100089607278056" target="_blank" rel="noopener noreferrer" aria-label="Fyndplats på Facebook">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden><path d="M13.4 22v-8.4h2.8l.4-3.3h-3.2V8.2c0-.95.32-1.6 1.7-1.6h1.8V3.65c-.3-.04-1.34-.13-2.55-.13-2.52 0-4.25 1.54-4.25 4.36v2.42H7.3v3.3h2.8V22h3.3Z" /></svg>
      </a>
    </span>
  );
}

// Loggan (components/mark.tsx): delas med kassans sidhuvud.
export { Mark };

// Hjältens entré spelas en gång per flik, och bara när startsidan är den första
// sidan: skriptet sätter data-entre="vantar" på <html> innan hjälten ritas
// (app/globals.css, "studion vaknar"), och components/hero-entre.tsx startar
// entrén när sidan är lugn. Aldrig för den som bett om mindre rörelse. Går
// något fel här sätts ingenting, och sidan är hel och stilla.
const INTRO_EN_GANG =
  "try{var d=document.documentElement,m=window.matchMedia;" +
  "if(!sessionStorage.getItem('fp-intro')&&location.pathname==='/'&&!(m&&m('(prefers-reduced-motion:reduce)').matches))d.setAttribute('data-entre','vantar');" +
  "sessionStorage.setItem('fp-intro','1')}catch(e){}";

export async function SiteHeader() {
  // Menyn (utan antal) och REA-knappen. REA-knappen döljs tills något faktiskt
  // ÄR nedsatt och i lager, annars leder den till en tom lista. En varm instans
  // bygger dem ur katalogen; en kall läser den färdiga menyn, för en sida som
  // byggs vid besöket (kassan, /tack, Mina sidor) väntade förr in hela
  // katalogen, 21–34 s (lib/sidhuvud-data.ts).
  const [{ tree, hasSale }, poster] = await Promise.all([sidhuvudsdata(), getPosts()]);
  const hasBlog = poster.length > 0; // dölj blogg-länk tills det finns inlägg
  return (
    <>
      {/* Startsidans inledningsanimation bara första sidan i besöket. Kom
          kunden tillbaka till startsidan spelades den igen, och rubriken och
          knapparna tonades in en gång till (2026-10-01). Skriptet står före
          sidhuvudet och körs alltså innan startsidan ritas. */}
      <script dangerouslySetInnerHTML={{ __html: INTRO_EN_GANG }} />
      {/* Ett eget landmärke: remsan ligger utanför sidhuvudet, och innehåll
          utanför landmärken hoppar en skärmläsare över när den går mellan dem. */}
      <aside className="promo" aria-label="Frakt och betalning">
        <div className="container promorow">
          <ProfilRemsa>
            <span className="promotext"><span className="promo-ikon" aria-hidden="true">🚚 </span>Fri frakt över <b>499 kr</b> · Betala med <b className="klarna-mark">Klarna</b></span>
          </ProfilRemsa>
          <Social className="promo-social" />
        </div>
      </aside>
      {/* Mobilens sidhuvud följer fingret: ner med sidan när man scrollar ner,
          tillbaka när man scrollar upp (components/huvud-gom.tsx). Omslaget
          .huvudspar är det sidhuvudet sitter fast i; på datorn och utan
          skript finns det inte för layouten (display:contents). */}
      <HuvudGom />
      <div className="huvudspar">
      <header className="sidhuvud">
        {/* Datorn: loggan, sökrutan, hjärtat och kundvagnen på första raden, och
            menyn på en egen rad under (.hnav). Mobilen: loggan, hjärtat,
            kundvagnen och menyknappen, och sökrutan på en egen rad. Menyn låg
            förr i samma rad som loggan och fick inte plats; se .hnav i
            app/globals.css. */}
        <div className="container hrow">
          <HemLank className="brand"><Mark />Fyndplats</HemLank>
          <SearchBox bred />
          <KontoLank />
          <WishlistButton />
          <CartButton />
          <MobileNav tree={tree} hasBlog={hasBlog} hasSale={hasSale} />
        </div>
        {/* Egen sökrad på mobil — alltid synlig högt upp, utan att öppna menyn.
            `helskarm`: sökningen tar över skärmen medan man söker, med varorna
            i ett rutnät (components/searchbox.tsx, RUTNAT). */}
        <div className="hsearch-mobile">
          <div className="container"><SearchBox helskarm /></div>
        </div>
        <div className="container hnav">
          {/* Trädet utan antal: siffrorna hämtas i webbläsaren, annars blir varje
              sida "ny" så fort ett antal ändras (lib/meny-antal.ts). */}
          <MegaNav tree={tree} hasBlog={hasBlog} hasSale={hasSale} />
        </div>
      </header>
      </div>
    </>
  );
}

export async function SiteFooter() {
  const hasBlog = (await getPosts()).length > 0;
  // Trustpilot Mini TrustBox — bara när Leonard fyllt i business unit-ID:t i
  // Vercel. Tom env → ingen widget, inget Trustpilot-script (noll extra request).
  const trustpilotBU = (process.env.TRUSTPILOT_BUSINESS_UNIT_ID || "").trim();
  // Google-betyget: live när Business Profile-API:t svarar, annars reserven.
  // Cachat ett dygn och delat med startsidan/omdömessidan → inget extra anrop
  // trots att sidfoten renderas på varje sida.
  const proof = await getSocialProof();
  return (
    <footer>
      {/* Mobilen (upp till 760 px) har en egen ordning sedan 2026-12-06 (Leonard):
          loggan och betyget överst, fyra stora hjälpknappar, Handla och Mer hjälp
          i två kolumner med Kontakt under Mer hjälp, sist betalmärkena. Datorn är
          som förut: hjälpknapparna är dolda där, och Hjälp-spalten har kvar alla
          sina länkar. Se "Sidfoten på mobilen" i app/globals.css. */}
      <div className="container fgrid">
        <div className="fbrandblock">
          <div className="fbrand"><Mark size={30} idPrefix="fpmk-fot" />Fyndplats</div>
          <p style={{ fontSize: 14, color: "#a39c93", maxWidth: "30ch" }}>Trygg svensk e-handel med ett brett sortiment till låga priser.</p>
          {/* Betyget går till omdömessidan där siffran kan granskas. En påstådd
              4,9 som inte går att klicka på är ett påstående; en som går att
              klicka på är ett belägg. Ärver sidfotens färg i stället för
              länkblått — betygsraden ska läsa som en uppgift, inte som en
              menypost bland de andra länkarna i footern. */}
          {/* Inget aria-label: det upplästa namnet ska innehålla texten som syns
              (WCAG 2.5.3). Förut löd det "Google-betyg 4,9 av 5 – läs omdömena"
              medan raden visade "4,9" och "Omdömen på Google", och den som
              styr med rösten kunde inte säga det hen såg. Nu läses raden som
              "Betyg 4,9 av 5. Omdömen på Google". */}
          <a className="grat" href="/omdomen">
            <span className="g-logo" aria-hidden="true"><GoogleG size={22} /></span>
            <span className="g-txt">
              <span className="g-top"><span className="sr-only">Betyg </span><b className="g-score">{proof.rating}</b><span className="sr-only"> av 5. </span><span className="star" aria-hidden="true">★★★★★</span></span>
              <span className="g-sub">Omdömen på Google</span>
            </span>
          </a>
          {trustpilotBU && (
            <TrustBox
              businessUnitId={trustpilotBU}
              templateId={TRUSTBOX_TEMPLATES.mini}
              height="150px"
              className="footer-trustbox"
            />
          )}
          <div className="fsocial">
            <span className="fsocial-rubrik">Följ oss</span>
            <Social className="footer-social" />
          </div>
        </div>
        {/* Mobilens fyra stora hjälpknappar. På datorn dolda: där står samma
            länkar i Hjälp-spalten, som på mobilen i stället döljer dem. */}
        <nav className="fhjalp" aria-label="Hjälp">
          <div className="fhead">Hjälp</div>
          <div className="fhjalp-rutnat">
            <a className="fhjalp-knapp" href="/sparning">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 8l-9-5-9 5 9 5 9-5z" /><path d="M3 8v8l9 5 9-5V8" /><path d="M12 13v8" /></svg>
              Spåra paket
            </a>
            <a className="fhjalp-knapp" href="/returer">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 5 5v1" /></svg>
              Returer &amp; ångerrätt
            </a>
            <a className="fhjalp-knapp" href="/kontaktaoss">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.8-.9L3 20l1.1-4.5A8.4 8.4 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5z" /></svg>
              Kontakta oss
            </a>
            <a className="fhjalp-knapp" href="/vanliga-fragor">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.4-2.5 4" /><path d="M12 17.2h.01" /></svg>
              Vanliga frågor
            </a>
          </div>
        </nav>
        <div className="fcol fcol-handla"><div className="fhead">Handla</div><a href="/butik">Butik</a><a href="/fyndauktion">Fyndauktionen</a><KontoFotLank /><ForetagFotLank /><a href="/omoss">Om oss</a><a href="/omdomen">Omdömen</a>{hasBlog && <a href="/blogg">Blogg</a>}</div>
        <div className="fcol fcol-hjalp">
          <div className="fhead"><span className="fhead-dator">Hjälp</span><span className="fhead-mobil">Mer hjälp</span></div>
          <a className="fhjalp-dubbel" href="/vanliga-fragor">Vanliga frågor</a><a className="fhjalp-dubbel" href="/returer">Returer &amp; ångerrätt</a><a href="/angra-kop">Ångra köp</a><a href="/eu-lager-garanti">EU-lager &amp; tull</a><a href="/kopvillkor">Köpvillkor</a><a className="fhjalp-dubbel" href="/sparning">Spåra paket</a><a className="fhjalp-dubbel" href="/kontaktaoss">Kontakta oss</a><a href="/kundtjanst">Kundtjänst</a>
        </div>
        <div className="fcol fcol-kontakt">
          <div className="fkontakt">
            <div className="fhead"><span className="fhead-dator">Kontakt &amp; betalning</span><span className="fhead-mobil">Kontakt</span></div>
            <a href="mailto:info@fyndplats.com">
              <svg className="fkontakt-ikon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>
              info@fyndplats.com
            </a>
            <a href="tel:+46736630990">
              <svg className="fkontakt-ikon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" /></svg>
              +46 73 663 09 90
            </a>
          </div>
          <div className="fpay"><span className="fsocial-rubrik">Betala tryggt</span><PaymentMarks /></div>
        </div>
      </div>
      {/* Två led: uppgiften och länkarna. På mobilen står de på var sin rad och
          länkarna skiljs åt med luft i stället för prickar. Förut bröts raden mitt
          i och lämnade en ensam prick sist på första raden. */}
      <div className="fbar">
        <span className="fbar-info" suppressHydrationWarning>© {copyrightAr()} Fyndplats · Trygg svensk e-handel</span>
        <span className="fbar-prick" aria-hidden="true"> · </span>
        <span className="fbar-lankar">
          <a href="/kopvillkor">Köpvillkor</a><span className="fbar-prick" aria-hidden="true"> · </span>
          <a href="/sekretesspolicy">Sekretesspolicy</a><span className="fbar-prick" aria-hidden="true"> · </span>
          <a href="/vara-butikspolicyer">Butikspolicyer</a><span className="fbar-prick" aria-hidden="true"> · </span>
          <CookieSettingsLink />
          <TillToppenLank />
        </span>
      </div>
    </footer>
  );
}
