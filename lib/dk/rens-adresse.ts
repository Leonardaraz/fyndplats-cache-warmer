// Google sætter ?srsltid=… på adressen fra Shopping. Den siger kunden intet og følger med, når
// siden deles, så den fjernes, før React starter. Butikken her har intet Google-mærke, der skal
// nå at læse den. ☠️ Kommer der et, skal den i stedet vente som i den svenske (lib/srsltid.ts).
//
// Delene sættes sammen i hånden: URLSearchParams koder de andre om. Gammel Safari: ingen let
// eller pilefunktion.
export const RENS_ADRESSE_SKRIPT =
  "(function(){try{var s=location.search;if(!/[?&]srsltid=/.test(s))return;" +
  "var k=s.slice(1).split('&').filter(function(d){return d&&d.split('=')[0]!=='srsltid'}).join('&');" +
  "history.replaceState(history.state,'',location.pathname+(k?'?'+k:'')+location.hash)}catch(e){}})()";
