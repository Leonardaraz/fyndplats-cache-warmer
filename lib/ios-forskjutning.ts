// iOS 26.0: allt som är fäst mot skärmen hamnar för högt efter tangentbordet
// (2026-12-06, ett klipp från en kunds iPhone).
//
// Köpraden stod mitt på skärmen så fort Safaris verktygsfält fälldes ihop, och
// varukorgen som öppnades visade bara sin nedre halva: ungefär 370 px för högt,
// lika mycket som ett tangentbord. Det är Safaris fel, inte butikens: efter
// att tangentbordet stängts (till exempel efter en sökning) nollställs inte
// visualViewport.offsetTop, och position:fixed räknas sedan från en ruta som
// ligger lika mycket ovanför det kunden ser. WebKit bugg 297779; Apples
// utvecklare skrev att felet sitter i en systemkomponent och rättades i iOS
// 26.1. Det sitter kvar i Safari tills appen startas om, också över
// omladdningar och i andra flikar.
//
// Skriptet läser förskjutningen och flyttar ned de fasta elementen lika mycket
// (html[data-vv-ned] och --vv-ned i app/globals.css, egenskapen translate så
// att elementens egna transform står kvar). Bara när ingen textruta har fokus
// (då är förskjutningen tangentbordets egen och ska vara kvar) och sidan inte
// är inzoomad (då hör förskjutningen till zoomen). Värdet läses en stund
// efter att rörelsen slutat, så en studs i sidans kant inte flyttar något.
// När tangentbordet stängs puttas sidan dessutom med en rullning till samma
// läge, som ibland får Safari att räkna om. I alla andra webbläsare och i
// en frisk Safari är förskjutningen 0, och då sätts ingenting.
//
// Gamla Safari: ingen pilfunktion, inget let/const.

/** Förskjutningen som ska kompenseras, i hela px. 0 = ingenting görs. */
export function nedForskjutning(offsetTop: number, scale: number, skriver: boolean): number {
  if (skriver || !(Math.abs(scale - 1) < 0.01)) return 0;
  const d = Math.round(offsetTop);
  return d >= 1 ? d : 0;
}

/** Fält som öppnar tangentbordet. En kryssruta eller knapp med fokus gör det inte. */
export const SKRIVFALT = /^(INPUT|TEXTAREA|SELECT)$/;
export const INTE_SKRIV = /^(checkbox|radio|button|submit|reset|range|color|file|image|hidden)$/i;

export const IOS_FORSKJUTNING_SKRIPT =
  "(function(){var v=window.visualViewport;if(!v||!v.addEventListener)return;" +
  "var r=document.documentElement,satt=0,vakt=0;" +
  "function skriver(){var a=document.activeElement;if(!a)return false;if(a.isContentEditable)return true;" +
  `if(!${SKRIVFALT}.test(a.tagName))return false;return !(a.tagName==='INPUT'&&${INTE_SKRIV}.test(a.type||''))}` +
  "function d(){if(skriver()||!(Math.abs(v.scale-1)<0.01))return 0;var n=Math.round(v.offsetTop);return n>=1?n:0}" +
  "function mat(){vakt=0;var n=d();if(n===satt)return;satt=n;" +
  "if(n){r.style.setProperty('--vv-ned',n+'px');r.setAttribute('data-vv-ned','')}" +
  "else{r.style.removeProperty('--vv-ned');r.removeAttribute('data-vv-ned')}}" +
  "function snart(ms){if(vakt)clearTimeout(vakt);vakt=setTimeout(mat,ms)}" +
  "v.addEventListener('resize',function(){snart(120)});v.addEventListener('scroll',function(){snart(120)});" +
  "document.addEventListener('focusin',function(){snart(0)});" +
  "document.addEventListener('focusout',function(){if(vakt)clearTimeout(vakt);vakt=setTimeout(function(){" +
  "if(d())window.scrollTo(window.scrollX,window.scrollY);mat()},350)});" +
  "window.addEventListener('pageshow',function(){snart(0)});mat()})()";
