// Ord för ord ur ordlistan i Wix. En rad med ett ord som saknas utelämnas, så att ingen svenska slinker med.

export interface Ordbok {
  ord: Map<string, string>;
  /** Fraser på flera ord, färdiga att söka med. */
  fras: [RegExp, string][];
}

/** "sv=da" skilt med blanktecken, "_" i stället för mellanslag. Ett ord utan "=" är likadant på danska. */
export function ordbok(t: string): Ordbok {
  const ord = new Map<string, string>();
  const fras: [RegExp, string][] = [];
  for (const x of t.split(/\s+/)) {
    if (!x) continue;
    const i = x.indexOf("=");
    const sv = i < 0 ? x : x.slice(0, i);
    const da = (i < 0 ? x : x.slice(i + 1)).replace(/_/g, " ");
    if (sv.includes("_")) fras.push([new RegExp(`(^|[^a-zåäö])${sv.replace(/_/g, " ")}(?![a-zåäö])`, "gi"), da]);
    else ord.set(sv, da);
  }
  return { ord, fras };
}

const LIKA: Record<string, string> = { sko: "sko", dem: "dem" };

/** Bestämd form efter ett adjektiv blir obestämd: "øverste hylden" är inte danska. */
const OBEST: Record<string, string> = { skuffen: "skuffe", hylden: "hylde", rummet: "rum", pladen: "plade", skabet: "skab", klappen: "klap", kurven: "kurv", krogen: "krog", hylderne: "hylder", skufferne: "skuffer", rummene: "rum", skabene: "skabe", bordet: "bord", bordpladen: "bordplade", stolen: "stol", stolene: "stole", puden: "pude", døren: "dør", siden: "side", benene: "ben", toppen: "top", bunden: "bund", tøjstangen: "tøjstang", skohylden: "skohylde", lommen: "lomme", sædet: "sæde", platformen: "platform", låget: "låg", sækken: "sæk", bakken: "bakke", overskabet: "overskab", underskabet: "underskab", arbejdsfladen: "arbejdsflade", kassen: "kasse", trinnet: "trin", niveauet: "niveau", klapperne: "klapper", dørene: "døre", forlængelserne: "forlængelser", gårdene: "gårde", hulen: "hule", træningstårnet: "træningstårn", enden: "ende", etagen: "etage", etagerne: "etager", stangen: "stang", stængerne: "stænger", højdepositionen: "højde", stolpen: "stolpe", stolperne: "stolper", benet: "ben", gulvet: "gulv", spanden: "spand", spandene: "spande", delen: "del", åbningen: "åbning", åbningerne: "åbninger", lågen: "låge", lågerne: "låger", sengen: "seng", hylderummet: "hylderum", kurvene: "kurve", platformene: "platforme", taget: "tag", dugen: "dug", overfladen: "overflade", blokken: "blok", gitterhylden: "gitterhylde", nettet: "net" };
const DOBBELT = new RegExp(`(^|[^a-zæøå])(store|lille|små|øverste|nederste|åbne|midterste|justerbare|faste|høje|lave|brede|smalle|venstre|højre|hvide|sorte|grønne|indvendige|største|mindste|fri|begge|to|tre|fire|skjulte|kompakte|ene|andre|første|tredje|fjerde|femte|større|mindre|lange|korte|inderste|yderste|forreste|bageste|nedre|øvre) (${Object.keys(OBEST).join("|")})(?![a-zæøå])`, "gi");
const putsa = (t: string) => t.replace(/km\/h/g, "km/t").replace(/flødehvid/g, "cremehvid").replace(/Flødehvid/g, "Cremehvid").replace(/rustikt brun/g, "rustik brun").replace(/knoglehvid/gi, "knækket hvid").replace(/marmorhvid/gi, "hvid marmor").replace(/(\d) x (?=\d)/g, "$1 × ").replace(DOBBELT, (_, f, a, n) => `${f}${a} ${OBEST[n.toLowerCase()]}`).replace(/(^|[^a-zæøå])([Aa])ndre (etage|plade|højde|hylde|skuffe|stang|side|låge|dør|del|platform|kurv|ende)(?![a-zæøå])/g, "$1$2nden $3").replace(/(^|[^a-zæøå])([Aa])ndre (trin|niveau|ben|rum|skab|bord|sæde)(?![a-zæøå])/g, "$1$2ndet $3").replace(/(pr\.|hver) (fast|justerbar|åben|løs)t? hylder/gi, "$1 $2 hylde").replace(/pr\. justerbart(?! )/gi, "pr. justerbar").replace(/samling (i|på) væggen/gi, "montering $1 væggen").replace(/^uv-/i, "UV-").replace(/^kræves,/i, "Skal samles,").replace(/med en låg/gi, "med et låg");
const WORD = /[a-zåäöéü]+(?:-[a-zåäö]+)*/gi;

/** `saknas` är orden som inte finns i ordlistan. Är den inte tom ska raden inte visas. */
export function oversatt(s: string, bok: Ordbok): { da: string; saknas: string[] } {
  let t = ` ${s} `;
  const spar: string[] = [];
  const saknas: string[] = [];
  // Fraserna byts mot platshållare, så att orden i dem inte översätts en gång till.
  for (const [re, da] of bok.fras) {
    t = t.replace(re, (_, f: string) => {
      spar.push(da);
      return `${f}\u0001${spar.length - 1}\u0002`;
    });
  }
  t = t.replace(WORD, (w) => {
    const litet = w.toLowerCase();
    const d = w.length === 1 && !/[åi]/i.test(w) ? w : (bok.ord.get(litet) ?? LIKA[litet]);
    if (d === undefined) {
      saknas.push(w);
      return w;
    }
    const forkortning = /^[A-ZÅÄÖ]{1,4}$/.test(w) && w.length > 1 && d === litet;
    const bokstav = /^[A-ZÅÄÖ]$/.test(w) && d.length === 1;
    return forkortning || bokstav ? w : d;
  });
  t = t.replace(/\u0001(\d+)\u0002/g, (_, i: string) => spar[Number(i)]).trim();
  return { da: putsa(t.replace(/\.\.+/g, ".").replace(/\s+/g, " ")), saknas };
}

export const stor = (s: string) => s.replace(/^([a-zæøå])/, (c) => c.toUpperCase());
