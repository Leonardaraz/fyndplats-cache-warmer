// Hoppet till recensionerna (Leonard 2026-12-07: "När jag trycker på omdömes
// knappen väldigt fort kommer jag jätte långt ner i sidan ibland; långt under
// recensionerna").
//
// Länken "N omdömen →" var en vanlig ankarlänk (#recensioner), och html har
// scroll-behavior:smooth. Då gör webbläsaren hela färden själv, och Safari
// (WebKit) håller dessutom fast vid ankaret medan sidan ritas om. Ett andra
// tryck medan glidet pågår, eller något ovanför som ändrar höjd under färden,
// kan då lämna sidan på fel ställe: Safari har ingen scroll anchoring som
// håller innehållet still. I Chromium gick felet inte att återskapa (mätt
// 2026-12-07 på www med strypt telefon, tryck före och efter hydreringen,
// från en lista och med scroll anchoring avstängd): sidan landade rätt varje
// gång, men med rubriken under sidhuvudet.
//
// Skriptet tar över länkar med data-hopp. Trycket blir ett eget glid till
// målet, ett tryck till medan glidet pågår gör ingenting, och när sidan står
// still mäts målet igen och läget rättas direkt (högst HOPP_RATTA gånger,
// också en stund efter framkomsten om något ovanför ändrar höjd, och aldrig
// efter att kunden själv rört sidan). Målet hamnar HOPP_LUFT px under
// sidhuvudet. På telefonen glider sidhuvudet undan när sidan går ner och fram
// när den går upp (components/huvud-gom.tsx, .huvudspar[data-spar]); det
// räknas med här, så att rubriken aldrig hamnar bakom det. Adressen får inget
// #recensioner: inget fragment, ingen färd som webbläsaren gör själv.
//
// Skriptet ligger i layouten (app/layout.tsx): trycket fångas redan före
// hydreringen, och det gäller också efter mjuka sidbyten, där React inte kör
// skript som det själv lägger in.
//
// Gamla Safari: ingen pilfunktion, inget let/const.

/** Avståndet mellan sidhuvudet (eller skärmens överkant) och målets överkant. */
export const HOPP_LUFT = 16;
/** Så här nära räknas som framme. */
export const HOPP_TOL = 4;
/** Högst så här många rättningar per tryck. */
export const HOPP_RATTA = 3;
/** Så länge efter framkomsten bevakas målet, om något ovanför ändrar höjd. */
export const HOPP_VAKT_MS = 1200;
/** Längre än så bevakas inget tryck. */
export const HOPP_MAX_MS = 6000;
/** Så långt måste fingret flytta sig för att räknas som att kunden själv rullar.
 *  Ett tryck darrar några pixlar, och ett dubbeltryck ska inte stoppa rättningen. */
export const HOPP_FINGER_PX = 10;

export const ANKARE_HOPP_SKRIPT =
  "(function(){if(!document.addEventListener)return;" +
  "var aktiv=false,sedan=0,mal=null,rort=false;" +
  // Hur långt sidan ska gå för att målet ska stå HOPP_LUFT px under sidhuvudet.
  // Glider sidhuvudet (telefonen) försvinner det på väg ner och kommer fram helt på väg upp.
  "function steg(el){var top=el.getBoundingClientRect().top,e=document.querySelector('header'),v=0,h=0;" +
  "if(e){var r=e.getBoundingClientRect();h=r.height;v=r.bottom>0?r.bottom:0;}" +
  "if(!document.querySelector('.huvudspar[data-spar]')){var d=top-v-" + HOPP_LUFT + ";return Math.abs(d)<=" + HOPP_TOL + "?0:d;}" +
  "if(top>v+" + (HOPP_LUFT + HOPP_TOL) + ")return top-" + HOPP_LUFT + ";" +
  "if(top<v+" + (HOPP_LUFT - HOPP_TOL) + ")return top-h-" + HOPP_LUFT + ";return 0;}" +
  "function till(el){var y=window.pageYOffset+steg(el),max=document.documentElement.scrollHeight-window.innerHeight;" +
  "return Math.max(0,Math.round(Math.min(y,max)));}" +
  "function direkt(y){var s=document.documentElement.style,b=s.scrollBehavior;s.scrollBehavior='auto';window.scrollTo(0,y);s.scrollBehavior=b;}" +
  "function glid(y){if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches){direkt(y);return;}" +
  "try{window.scrollTo({top:y,behavior:'smooth'});}catch(x){window.scrollTo(0,y);}}" +
  "function rorde(){if(aktiv)rort=true;}var ty=null;" +
  "window.addEventListener('wheel',rorde,{passive:true});window.addEventListener('keydown',rorde);" +
  "window.addEventListener('touchstart',function(e){var t=e.touches&&e.touches[0];ty=t?t.clientY:null;},{passive:true});" +
  "window.addEventListener('touchmove',function(e){var t=e.touches&&e.touches[0];" +
  "if(t&&ty!==null&&Math.abs(t.clientY-ty)>" + HOPP_FINGER_PX + ")rorde();},{passive:true});" +
  "document.addEventListener('click',function(e){" +
  "var a=e.target&&e.target.closest?e.target.closest('a[data-hopp]'):null;" +
  "if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;" +
  "var el=document.getElementById((a.getAttribute('href')||'').slice(1));if(!el)return;" +
  "e.preventDefault();var nu=Date.now();" +
  // Ett tryck till medan glidet mot samma mål pågår gör ingenting.
  "if(aktiv&&mal===el&&nu-sedan<" + HOPP_MAX_MS + ")return;" +
  "aktiv=true;sedan=nu;mal=el;rort=false;var start=window.pageYOffset;glid(till(el));" +
  "var forra=start,stilla=0,flyttat=false,ratt=0,framme=-1;" +
  "function koll(){if(rort||mal!==el){if(mal===el)aktiv=false;return;}var t=Date.now(),y=window.pageYOffset;" +
  "if(Math.abs(y-forra)<1)stilla++;else{stilla=0;flyttat=true;}forra=y;" +
  "if(stilla>=3&&(flyttat||t-nu>700)){var ska=till(el);" +
  "if(Math.abs(ska-y)>1&&ratt<" + HOPP_RATTA + "){ratt++;direkt(ska);forra=window.pageYOffset;stilla=0;framme=-1;}" +
  "else if(framme<0)framme=t;else if(t-framme>" + HOPP_VAKT_MS + "){aktiv=false;return;}}" +
  "if(t-nu>" + HOPP_MAX_MS + "){aktiv=false;return;}setTimeout(koll,100);}" +
  "setTimeout(koll,100);},true);})();";
