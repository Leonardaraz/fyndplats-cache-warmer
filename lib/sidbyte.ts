// lib/sidbyte.ts
//
// Laddningslinjen överst vid sidbyte (.sidbyte i app/globals.css), och signalerna till
// lib/sidminne.ts: ett tryck på en länk, bakåt och framåt. Skriptet ligger i sidramen hos
// båda butikerna (app/layout.tsx och app/layout.dk.tsx) och körs innan React har startat.

export const SIDBYTE_SKRIPT =
  // Tillståndet ligger på linjen själv, inte på <html>: vid en mjuk navigering
  // skriver React om <html>-klassen och linjen släcktes innan den syntes.
  // Den släcks när adressen bytts (mjuk navigering) eller sidan visats (hel).
  "(function(){var t,i,u0,lt;function el(){return document.querySelector('.sidbyte')}" +
  // ☠️ BAKÅT OCH OMLADDNING STÄLLER PLATSEN DIREKT, UTAN GLID (2026-11-20). Sidan
  // har scroll-behavior:smooth, och då glider webbläsaren mjukt mot platsen den
  // minns, från sidans topp. Listan ställer tillbaka sina kort och hoppar till
  // rätt plats under tiden (lib/sidminne.ts), och hoppet mitt i glidet hamnade
  // 49–109 px fel (mätt i Chromium, audit/loggan-spar.cjs). Glidet stängs av
  // medan platsen ställs tillbaka: 1,2 s efter ett steg i historiken, och från
  // att ett dokument laddats med bakåt eller om till 1,2 s efter att det är
  // färdigladdat. Fingrets rullning påverkas inte.
  "function lugn(){var h=document.documentElement;h.style.scrollBehavior='auto';clearTimeout(lt);lt=setTimeout(function(){h.style.scrollBehavior=''},1200)}" +
  "try{var nv=performance.getEntriesByType('navigation')[0];if(nv&&(nv.type==='back_forward'||nv.type==='reload')){lugn();addEventListener('load',lugn)}}catch(f){}" +
  "function av(){var b=el();if(b)b.removeAttribute('data-pa');clearTimeout(t);clearInterval(i)}" +
  "document.addEventListener('click',function(e){if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;" +
  "var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a||a.target&&a.target!=='_self'||a.hasAttribute('download'))return;" +
  // Hjärtat på produktkortet är en knapp inne i kortets länk. React stoppar
  // navigeringen först efter den här lyssnaren, så linjen lyste i 8 s.
  "var k=e.target.closest('button,[role=button],input,select,textarea');if(k&&a.contains(k))return;" +
  "var u=new URL(a.href,location.href);if(u.origin!==location.origin)return;" +
  "if(u.pathname===location.pathname&&u.search===location.search)return;" +
  // Signalerna till lib/sidminne.ts: ett tryck mot en sökväg, och bakåt/framåt.
  "window.__fpKlick={p:u.pathname,t:Date.now()};" +
  // Samma signal för en länk som laddar om hela sidan (LANDA_SKRIPT).
  "try{sessionStorage.setItem('fp-klick',JSON.stringify(window.__fpKlick))}catch(f){}" +
  "var b=el();if(!b)return;b.removeAttribute('data-pa');void b.offsetWidth;b.setAttribute('data-pa','1');" +
  "clearTimeout(t);clearInterval(i);u0=location.href;t=setTimeout(av,8000);" +
  "i=setInterval(function(){if(location.href!==u0)setTimeout(av,150)},100)});" +
  // Bakåt och framåt: när, och vilken adress steget landade på.
  "addEventListener('pageshow',av);addEventListener('popstate',function(){window.__fpTrav=Date.now();window.__fpTravTill=location.pathname+location.search;lugn();av()});" +
  // En ny post i historiken: kunden har gått vidare, också när det inte var
  // ett tryck på en länk (sökrutans knappar, chips och Enter). Next och Googles
  // tagg lägger sig runt samma metod efter oss och anropar den här.
  "try{var ps=history.pushState;history.pushState=function(){window.__fpNy=Date.now();return ps.apply(this,arguments)}}catch(f){}" +
  // Sidan dokumentet laddades på: ett dokument som laddats med bakåt har
  // kommit med historiken bara till den adressen.
  "window.__fpStart=location.pathname+location.search})()";
