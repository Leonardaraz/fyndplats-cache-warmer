// Tar bort frågan "Vad visas på bilderna?" ur en produkttext (Leonard 2026-12-24).
// Svaret beskrev bilderna som redan syns högst upp på sidan.
// Ren JavaScript utan moduler: samma text körs i Wix (bygg-anrop.cjs klistrar in den).
const FRAGAN = 'Vad visas på bilderna?';
const NY_FRAGA = 'Vad ingår inte?';
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** `eget`: ett svar skrivet för hand (egna-svar.cjs). null = ta bara bort frågan. */
function utanBildfragan(html, eget) {
  const orord = (vad) => ({ html, vad, gammalt: null, nytt: null });
  const antal = html.split(FRAGAN).length - 1;
  if (!antal) return orord('orord');
  const m = /<p[^>]*>\s*<(span|strong|b)\b[^>]*>\s*Vad visas på bilderna\?\s*<\/\1>\s*<\/p>\s*<p[^>]*>((?:(?!<\/?p\b)[\s\S])*)<\/p>/.exec(html);
  if (antal !== 1 || !m) return orord('okand');
  const efter = html.slice(m.index + m[0].length); const svar = text(m[2]);
  // Efter svaret ska nästa fråga, nästa rubrik eller slutet komma. Annars vet vi inte var svaret slutar.
  if (!svar || /^<(?:span|strong|b)\b[^>]*>[\s\S]*<\/(?:span|strong|b)>$/.test(m[2].trim()) || !/^\s*(?:$|<h2\b|<p[^>]*>\s*<(?:span|strong|b)\b)/.test(efter)) return orord('okand');
  // Alla 3 400 svar är lästa: bara de i egna-svar.cjs säger att något inte ingår. Dyker ett nytt upp lämnas det till en människa.
  if (eget === undefined && /(?<![a-zåäö])ingår\s+(?:inte|ej)(?![a-zåäö])/i.test(svar)) return orord('okand');
  const nytt = eget !== undefined ? eget : null;
  if (nytt && html.includes(NY_FRAGA)) return orord('okand');
  let fore = html.slice(0, m.index);
  const block = nytt ? m[0].replace(FRAGAN, () => NY_FRAGA).replace(m[2], () => nytt.replace(/&/g, '&amp;')) : '';
  if (!nytt && /^\s*(?:$|<h2\b)/.test(efter)) fore = fore.replace(/<h2[^>]*>\s*Vanliga frågor\s*<\/h2>\s*$/, '');
  // `plats` och `gammaltHtml` räcker för att lägga tillbaka frågan där den stod (aterstall.cjs).
  return { html: fore + block + efter, vad: nytt ? 'ersatt' : 'bort', gammalt: svar, nytt, plats: m.index, gammaltHtml: m[0] };
}

module.exports = { utanBildfragan, FRAGAN, NY_FRAGA };
