// En bild från Wix som inte laddar hämtas en gång till (2026-12-06).
//
// Wix svarar ibland 400 första gången en storlek av en bild begärs, och 200
// sekunden efter. Mätt samma kväll tre gånger på två timmar: w_266 (en fit),
// w_530 (ett produktkorts andra bild under "Liknande produkter") och w_265
// (måttfigurens foto). Webbläsaren visade då sin ikon för trasig bild i kortet.
//
// Skriptet lyssnar på bildfel i fångstfasen, så att också fel som kommer innan
// sidan hydrerats fångas (React spelar inte upp dem, se components/
// ProductReviews.tsx). Ett fel på en Wix-bild i ett produktkort (.pimg), i
// galleriets bildrad (.gtile) eller i galleriets stora visning (.lightbox, inte
// omdömenas) ger ett nytt försök efter 400 ms med `fp=1` på adressen (Wix
// svarar samma bild, kontrollerat), i src och i srcset. Fallerar också det
// döljs bilden (visibility), så att ingen trasig ikon syns; laddar en ny
// adress senare i samma element syns den igen.
//
// ☠️ Bara ett fel på adressen med fp=1 räknas som det andra felet (2026-12-07).
// next/image sätter `img.src = img.src` när bilden monteras efter hydreringen,
// för att fånga fel som kom före den (bara när bilden har onError, som
// måttfiguren). Det laddar samma adress en gång till, och den felade igen
// innan det nya försöket hunnit göras. Förut räknades det som det andra felet
// och bilden doldes; mätt på förhandsbygget: figuren försvann fast fp=1 hade
// laddat. Ett fel på samma adress utan fp=1 medan ett försök står på tur
// lämnas nu utan åtgärd.
//
// Bilder med egen felhantering är inte med: galleriets stora bild (lagren byter
// själva), omdömenas foton (byter till originalet) och Google-omdömena.
//
// Måttfiguren är med sedan 2026-12-07 (Leonard: "Det är ganska ofta den där
// nya måttbilden inte laddas upp"). Dess foto har en egen storlek hos Wix
// (fit, q_80) som ingen annan bild på sidan begär, så första besöket på en
// vara är en kall begäran, och ett nej dolde förut hela figuren direkt. Nu
// döljer figuren sig först när också det nya försöket fallerat, alltså när
// data-fp-dold står på fotot (components/matt-sektion.tsx).
//
// Gamla Safari: ingen pilfunktion, inget let/const.

/** Var en bild får ett nytt försök: produktkort, galleriets bildrad och stora visning, och måttfiguren. */
export const IGEN_INOM = ".pimg, .gtile, .lightbox:not(.rev-lightbox), .pdp-matt-foto";
/** Väntan före det nya försöket. */
export const IGEN_MS = 400;

/** Adressen med `fp=1`, för Wix-bilder; andra adresser lämnas. */
export function igenUrl(u: string): string {
  if (u.indexOf("static.wixstatic.com") < 0 || /[?&]fp=1(&|$)/.test(u)) return u;
  return u + (u.indexOf("?") < 0 ? "?" : "&") + "fp=1";
}

/** Adressen utan `fp=1`: samma bild, för att känna igen ett andra fel. */
export function utanIgen(u: string): string {
  return u.replace(/([?&])fp=1(&|$)/, (_, a: string, b: string) => (b ? a : "")).replace(/[?&]$/, "");
}

export const WIX_BILD_IGEN_SKRIPT =
  "(function(){if(!window.addEventListener)return;" +
  "function ny(u){if(!u||u.indexOf('static.wixstatic.com')<0||/[?&]fp=1(&|$)/.test(u))return u;return u+(u.indexOf('?')<0?'?':'&')+'fp=1';}" +
  "function bas(u){return (u||'').replace(/([?&])fp=1(&|$)/,function(m,a,b){return b?a:'';}).replace(/[?&]$/,'');}" +
  "window.addEventListener('error',function(e){var im=e.target;" +
  "if(!im||im.tagName!=='IMG'||!im.closest||!im.closest('" + IGEN_INOM + "'))return;" +
  "var u=im.currentSrc||im.src||'';if(u.indexOf('static.wixstatic.com')<0)return;" +
  "var b=bas(u),forsok=im.getAttribute('data-fp')===b;" +
  // Det nya försöket (fp=1) felade också: dölj. Samma adress utan fp=1 medan försöket står på tur: vänta.
  "if(/[?&]fp=1(&|$)/.test(u)){if(forsok){im.style.visibility='hidden';im.setAttribute('data-fp-dold','');}return;}" +
  "if(forsok)return;" +
  "im.setAttribute('data-fp',b);" +
  "setTimeout(function(){var s=im.getAttribute('srcset');" +
  "if(s)im.setAttribute('srcset',s.replace(/https:\\/\\/static\\.wixstatic\\.com\\/[^\\s]+/g,ny));" +
  "var a=im.getAttribute('src');if(a)im.setAttribute('src',ny(a));}," + IGEN_MS + ");},true);" +
  "window.addEventListener('load',function(e){var im=e.target;" +
  "if(im&&im.tagName==='IMG'&&im.hasAttribute&&im.hasAttribute('data-fp-dold')){im.style.visibility='';im.removeAttribute('data-fp-dold');}},true);" +
  "})();";
