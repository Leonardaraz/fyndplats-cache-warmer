// Tar bort frågan "Vad visas på bilderna?" ur en produkttext (Leonard 2026-12-24).
// Svaret beskrev bilderna som redan syns högst upp på sidan. Säger det att något på
// bilderna inte ingår blir det i stället svaret på "Vad ingår inte?".
// Ren JavaScript utan moduler: samma text körs i Wix (bygg-anrop.cjs klistrar in den).
const FRAGAN = 'Vad visas på bilderna?';
const NY_FRAGA = 'Vad ingår inte?';
// Det ingen kund tror följer med: människor, djur, fordon och platser.
const SJALVKLART = new Set((
  'kvinnan|kvinnorna|mannen|männen|personen|personerna|personen i bakgrunden|den andra personen|de andra personerna|människan|människorna|modellen|modellerna|barnet|barnen|flickan|flickorna|pojken|pojkarna|paret|familjen|handen|händerna|mekanikern|smeden|spelaren|spelarna'
  + '|djuret|djuren|hunden|hundarna|valpen|valparna|katten|katterna|kattungen|kattungarna|hönan|hönorna|hönsen|kycklingarna|ankorna|gässen|fågeln|fåglarna|hästen|hästarna|kaninen|kaninerna|fisken|fiskarna|korna|fåren|getterna'
  + '|bilen|bilarna|fordonet|fordonen|lastbilen|lastbilarna|pickupen|skåpbilen|motorcykeln|motorcyklarna|husvagnen|husbilen|båten|båtarna|traktorn|släpvagnen'
  + '|trädet|träden|grenen|grenarna|rummet|rummen|lobbyn|salen|galleriet|garaget|verkstaden|trädgården|huset|husen|byggnaden|byggnaderna|gräsmattan|gräset|golvet|väggen|väggarna|tegelväggen|bakgrunden|bakgrund|kabinen|styrhytten|poolen|marken|jorden|köket|sovrummet|vardagsrummet|badrummet|terrassen|uteplatsen|altanen|landskapet|naturen|sjön|havet|stranden'
).split('|'));
const EJ = /\s+ingår\s+(?:inte|ej)(?:\s+(?:i|med)\s+[^.]*)?$/i;
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const stor = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Kvinnan och kartongen ingår inte" → "Kartongen på bilderna ingår inte.", null när inget värt att säga är kvar. */
function ingarInte(mening) {
  let m = mening.replace(/[.!]\s*$/, '').trim();
  if (!EJ.test(m)) return null;
  // "En bild visar sätet på en pelare, och pelaren ingår inte": bara slutet är beskedet.
  const slut = /^.*\b(?:visar|visas|syns|står|sitter|ligger|hänger)\b.*,\s+(?:och|men)\s+(.+)$/i.exec(m); if (slut) m = slut[1];
  const saker = m.replace(EJ, '').split(/,\s*|\s+och\s+(?!(?:[^,]*)\bsom syns$)/).map((x) => x.trim()).filter(Boolean);
  const kvar = saker.filter((x) => !SJALVKLART.has(x.toLowerCase()));
  if (!kvar.length) return null;
  const rad = kvar.length === saker.length ? m.replace(EJ, '') : kvar.length === 1 ? kvar[0] : kvar.slice(0, -1).join(', ') + ' och ' + kvar[kvar.length - 1];
  return stor(rad) + (/\spå\s/.test(rad) ? '' : ' på bilderna') + ' ingår inte.';
}

/** `eget`: ett svar skrivet för hand (egna-svar.cjs). null = ta bara bort frågan. Utelämnat = regeln avgör. */
function utanBildfragan(html, eget) {
  const orord = (vad) => ({ html, vad, gammalt: null, nytt: null });
  const antal = html.split(FRAGAN).length - 1;
  if (!antal) return orord('orord');
  const m = /<p[^>]*>\s*<(span|strong|b)\b[^>]*>\s*Vad visas på bilderna\?\s*<\/\1>\s*<\/p>\s*<p[^>]*>((?:(?!<\/?p\b)[\s\S])*)<\/p>/.exec(html);
  if (antal !== 1 || !m) return orord('okand');
  const efter = html.slice(m.index + m[0].length); const svar = text(m[2]);
  // Efter svaret ska nästa fråga, nästa rubrik eller slutet komma. Annars vet vi inte var svaret slutar.
  if (!svar || /^<(?:span|strong|b)\b[^>]*>[\s\S]*<\/(?:span|strong|b)>$/.test(m[2].trim()) || !/^\s*(?:$|<h2\b|<p[^>]*>\s*<(?:span|strong|b)\b)/.test(efter)) return orord('okand');
  const besked = svar.split(/(?<=[.!?])\s+(?=[A-ZÅÄÖ])/).map(ingarInte).filter(Boolean);
  const nytt = eget !== undefined ? eget : besked.length ? besked.join(' ') : null;
  if (nytt && html.includes(NY_FRAGA)) return orord('okand');
  let fore = html.slice(0, m.index);
  const block = nytt ? m[0].replace(FRAGAN, () => NY_FRAGA).replace(m[2], () => nytt.replace(/&/g, '&amp;')) : '';
  if (!nytt && /^\s*(?:$|<h2\b)/.test(efter)) fore = fore.replace(/<h2[^>]*>\s*Vanliga frågor\s*<\/h2>\s*$/, '');
  // `plats` och `gammaltHtml` räcker för att lägga tillbaka frågan där den stod (aterstall.cjs).
  return { html: fore + block + efter, vad: nytt ? 'ersatt' : 'bort', gammalt: svar, nytt, plats: m.index, gammaltHtml: m[0] };
}

module.exports = { utanBildfragan, ingarInte, SJALVKLART, FRAGAN, NY_FRAGA };
