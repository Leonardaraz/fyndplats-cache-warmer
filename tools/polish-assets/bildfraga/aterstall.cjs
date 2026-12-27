// Lägger tillbaka frågan "Vad visas på bilderna?" där den stod, ur en rad i gamla-svar.jsonl.
const { NY_FRAGA } = require('./regel.cjs');
/** Den gamla texten, eller null när texten ändrats sedan dess så att platsen inte längre är säker. */
function laggTillbaka(html, rad) {
  const { gammaltHtml, nytt } = rad; let h = html;
  if (nytt) { // Den nya frågan och svaret står där den gamla stod.
    const i = h.indexOf(NY_FRAGA); if (i < 0) return null;
    const start = h.lastIndexOf('<p', i); const slut = h.indexOf('</p>', h.indexOf('</p>', i) + 4) + 4;
    return h.slice(0, start) + gammaltHtml + h.slice(slut);
  }
  const passar = (n) => n <= h.length && /(?:<\/p>|<\/ul>|<\/h2>|^)$/.test(h.slice(0, n)) && /^(?:$|<p|<h2)/.test(h.slice(n));
  if (passar(rad.plats) && /<h2[^>]*>\s*Vanliga frågor\s*<\/h2>(?:(?!<h2)[\s\S])*$/.test(h.slice(0, rad.plats))) return h.slice(0, rad.plats) + gammaltHtml + h.slice(rad.plats);
  const rubrik = '<h2>Vanliga frågor</h2>'; const n = rad.plats - rubrik.length; // Frågan var ensam, så rubriken togs också bort.
  if (n >= 0 && passar(n) && !/<h2[^>]*>\s*Vanliga frågor\s*<\/h2>/.test(h)) return h.slice(0, n) + rubrik + gammaltHtml + h.slice(n);
  return null;
}
module.exports = { laggTillbaka };
