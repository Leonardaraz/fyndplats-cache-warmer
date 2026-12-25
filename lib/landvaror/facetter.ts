// Färg och material till filtren på kategorisidan.

import type { Val } from "./bilder";
const FF: [string, RegExp][] = [["sort", /\bsort/], ["hvid", /hvid|elfenben/], ["grå", /grå|antracit|skifer/], ["sølv", /sølv|krom|rustfri/], ["brun", /brun|valnød|kaffe|espresso|mahogni|mørkt træ|mørk eg/], ["natur", /natur|lyst træ|lys eg|\beg\b|eg-look|egetræ|trælook|træfarve|fyr\b|bambus/], ["beige", /beige|creme|sand|kaki|khaki|champagne/], ["guld", /guld|messing/], ["grøn", /grøn|oliven/], ["blå", /blå|marine|petrol|turkis/], ["rød", /rød(?!me)|bordeaux/], ["rosa", /rosa|pink|lyserød/], ["gul", /\bgul|sennep/], ["orange", /orange|terrakotta|kobber/], ["lilla", /lilla|lavendel|violet/], ["gennemsigtig", /gennemsigtig|transparent|\bklar\b/], ["flerfarvet", /flerfarvet|regnbue|mønstret/]];
const MF: [string, RegExp][] = [["bambus", /bambus/], ["rattan", /rattan|flet/], ["kunstlæder", /kunstlæder|pu-læder|pvc-læder/], ["fløjl", /fløjl|velour/], ["stof", /polyester|hør|stof|chenille|bouclé|bomuld|teddy|fleece|plys|oxford|canvas/], ["glas", /glas(?!fiber)/], ["metal", /stål|jern|metal|aluminium|zink/], ["træ", /(?<!spån)(?<!lamel)træ|fyr\b|gran\b|akacie|teak|birk|poppel|krydsfiner|bøg\b/], ["mdf og spånplade", /mdf|spånplade|møbelplade|melamin/], ["plast", /plast|\bpp\b|\bpe\b|hdpe|\babs\b|pvc(?!-læder)|polycarbonat|polypropylen|polyethylen/], ["keramik", /keramik|porcelæn|stentøj/], ["sten", /marmor(?!look|mønster)|beton|natursten|\bmgo\b|magnesia/]];
const fam = (T: [string, RegExp][], s: string) => T.filter(([, r]) => r.test(s)).map(([n]) => n);

export function facetter(val: Val[], mal: [string, string][]): {
  farver: string[];
  mat: string[];
} {
  const rad = (r: RegExp) => mal.filter(([k]) => r.test(k)).map(([, v]) => v).join(", ").toLowerCase();
  const fv = val.filter((o) => /^farve/i.test(o.namn)).flatMap((o) => o.varden.map((w) => w.namn.toLowerCase()));
  const f = fam(FF, (fv.length ? fv.join(", ") : rad(/^farve$/i)).replace(/rustfrit/g, "rustfri"));
  return { farver: f.slice(0, 8), mat: fam(MF, rad(/^(materiale|betræk|stel|plade|stof|dug)$/i)).slice(0, 5) };
}
