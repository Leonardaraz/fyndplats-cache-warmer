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
// Bilder med egen felhantering är inte med: galleriets stora bild (lagren byter
// själva), omdömenas foton (byter till originalet), Google-omdömena och
// måttfiguren (döljer fotot).
//
// Gamla Safari: ingen pilfunktion, inget let/const.

/** Var en bild får ett nytt försök: produktkort, galleriets bildrad och stora visning. */
export const IGEN_INOM = ".pimg, .gtile, .lightbox:not(.rev-lightbox)";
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
  "var b=bas(u);" +
  "if(im.getAttribute('data-fp')===b){im.style.visibility='hidden';im.setAttribute('data-fp-dold','');return;}" +
  "im.setAttribute('data-fp',b);" +
  "setTimeout(function(){var s=im.getAttribute('srcset');" +
  "if(s)im.setAttribute('srcset',s.replace(/https:\\/\\/static\\.wixstatic\\.com\\/[^\\s]+/g,ny));" +
  "var a=im.getAttribute('src');if(a)im.setAttribute('src',ny(a));}," + IGEN_MS + ");},true);" +
  "window.addEventListener('load',function(e){var im=e.target;" +
  "if(im&&im.tagName==='IMG'&&im.hasAttribute&&im.hasAttribute('data-fp-dold')){im.style.visibility='';im.removeAttribute('data-fp-dold');}},true);" +
  "})();";
