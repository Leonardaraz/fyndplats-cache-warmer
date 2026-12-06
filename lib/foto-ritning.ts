// Måttbilden som ritning (Leonard 2026-12-06: "mer som i ritnings"): varans
// huvudbild ritad som streck, med måttlinjerna ovanpå (components/matt-sektion).
//
// Två lager, båda vektorer i bildens egna bildpunkter:
//   - Konturen: gränsen mellan den vita botten och varan, ur en lätt suddad
//     mask med marching squares. Fångar ytterkanten och öppningarna i en ram
//     (garderobens fack, bänkens ben).
//   - De inre linjerna: Canny-kanter i ljusheten inne i varan (lådornas
//     springor, dörrar, handtag), som kedjor av kantpunkter.
// Båda förenklas med Ramer–Douglas–Peucker till raka sträckor.
//
// Prov på de 25 varor som fick måttlinjer 2026-12-06: 18 blev rena ritningar.
// Sju blev röriga — blommor i odlingslådor, kläder på klädstället, skor på
// skobänken, växthusets plast, grönsaksskärarens delar och trädgårdsskåpets
// spjälor — och känns igen på många korta kedjor eller många kedjor över
// huvud taget. Där är svaret null och figuren visar fotot med linjer som förut.
//
// ☠️ Krämvit lack på vit botten: ljusa ytor inne i varan räknades först som
// botten och konturen ritade fläckar över byråns lådor. En ljus yta som inte
// når bildens kant är bara botten om den är kritvit som fotots botten
// (öppningarna i en ram är det); annars hör den till varan.
//
// Ren modul utan importer: node --test kör den direkt.

export type Linjeritning = {
  /** Bildens bredd och höjd i bildpunkter: banornas koordinatsystem. */
  w: number;
  h: number;
  /** SVG-bana för konturen (slutna slingor). */
  kontur: string;
  /** SVG-bana för de inre linjerna (öppna kedjor), kan vara tom. */
  inre: string;
};

type Punkt = [number, number];

/** Ljusare än så här i alla tre kanalerna är vit botten (som lib/foto-matt-analys.ts). */
const VIT = 236;
/** En innesluten ljus yta är botten bara om dess mörkaste kanal i snitt är minst så här ljus. */
const KRITVIT = 251;
/** Fläckar och hål mindre än denna andel av bilden tas bort ur masken. */
const MIN_YTA = 0.0004;
const MASK_SUDD = 0.6;
/**
 * Var konturen går i den suddade masken. Under hälften, så att ett snett ben
 * som bara är en bildpunkt brett kommer med i ritningen (med suddningen 0,8 och
 * nivån 0,5 försvann det helt).
 */
const ISO = 0.35;
const KANT_SUDD = 1.4;
/** Cannys trösklar, i ljushetssteg (0–255) per bildpunkt. */
const HOG = 16;
const LAG = 7;
/** Inre kanter närmare botten än så här (bildpunkter) hör till konturen. */
const KONTURZON = 3;
const MIN_KONTUR = 14;
const MIN_INRE = 10;
const EPS_KONTUR = 0.45;
const EPS_INRE = 0.7;
/**
 * Spärren mot röriga ritningar, mätt på en bild som är 400 bildpunkter åt det
 * längre hållet: de röriga hade 23–155 korta kedjor eller 129 kedjor och fler,
 * de rena högst 12 korta och 58 kedjor.
 */
export const RORIG = { korta: 20, kortLangd: 20, kedjor: 100, punkter: 4000 } as const;

function sudda(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const r = Math.ceil(sigma * 3);
  const k = new Float32Array(2 * r + 1);
  let s = 0;
  for (let i = -r; i <= r; i++) s += k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma));
  for (let i = 0; i < k.length; i++) k[i] /= s;
  const mellan = new Float32Array(w * h);
  const ut = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (let i = -r; i <= r; i++) v += src[y * w + Math.min(w - 1, Math.max(0, x + i))] * k[i + r];
      mellan[y * w + x] = v;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (let i = -r; i <= r; i++) v += mellan[Math.min(h - 1, Math.max(0, y + i)) * w + x] * k[i + r];
      ut[y * w + x] = v;
    }
  }
  return ut;
}

/**
 * Går igenom maskens sammanhängande ytor av värdet `val` och låter `beslut`
 * avgöra om ytan ska byta värde. `beslut` får ytans pixlar och om ytan når
 * bildens kant. Varan hänger ihop med åtta grannar (ett tunt snett ben är en
 * yta, inte lösa prickar), botten med fyra.
 */
function ytor(mask: Uint8Array, w: number, h: number, val: number, beslut: (yta: number[], kant: boolean) => boolean): void {
  const atta = val === 1;
  const sedd = new Uint8Array(w * h);
  const ko: number[] = [];
  for (let s = 0; s < w * h; s++) {
    if (mask[s] !== val || sedd[s]) continue;
    const yta: number[] = [];
    let kant = false;
    sedd[s] = 1;
    ko.push(s);
    while (ko.length) {
      const p = ko.pop()!;
      yta.push(p);
      const x = p % w;
      const y = (p - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) kant = true;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((!dx && !dy) || (!atta && dx && dy)) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const q = ny * w + nx;
          if (mask[q] === val && !sedd[q]) {
            sedd[q] = 1;
            ko.push(q);
          }
        }
      }
    }
    if (beslut(yta, kant)) for (const p of yta) mask[p] = 1 - val;
  }
}

/** Slutna iso-kurvor (marching squares) runt det som är större än `iso`. */
function konturer(f: Float32Array, w: number, h: number, iso: number): Punkt[][] {
  const W = w + 2;
  const H = h + 2;
  const g = new Float32Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[(y + 1) * W + x + 1] = f[y * w + x];
  const pt = new Map<number, Punkt>();
  const gr = new Map<number, number[]>();
  const lank = (a: number, b: number) => {
    let la = gr.get(a);
    if (!la) gr.set(a, (la = []));
    let lb = gr.get(b);
    if (!lb) gr.set(b, (lb = []));
    la.push(b);
    lb.push(a);
  };
  // Rutnätet har en ram av nollor runt bilden; punkten (x, y) i rutnätet är
  // bildpunkten (x - 1, y - 1), vars mitt ligger på (x - 0.5, y - 0.5).
  const punkt = (id: number, x: number, y: number) => {
    if (!pt.has(id)) pt.set(id, [x - 0.5, y - 0.5]);
    return id;
  };
  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W - 1; x++) {
      const a = g[y * W + x];
      const b = g[y * W + x + 1];
      const c = g[(y + 1) * W + x + 1];
      const d = g[(y + 1) * W + x];
      const fall = (a > iso ? 8 : 0) | (b > iso ? 4 : 0) | (c > iso ? 2 : 0) | (d > iso ? 1 : 0);
      if (fall === 0 || fall === 15) continue;
      const topp = () => punkt(2 * (y * W + x), x + (iso - a) / (b - a), y);
      const hoger = () => punkt(2 * (y * W + x + 1) + 1, x + 1, y + (iso - b) / (c - b));
      const botten = () => punkt(2 * ((y + 1) * W + x), x + (iso - d) / (c - d), y + 1);
      const vanster = () => punkt(2 * (y * W + x) + 1, x, y + (iso - a) / (d - a));
      switch (fall) {
        case 1: case 14: lank(vanster(), botten()); break;
        case 2: case 13: lank(botten(), hoger()); break;
        case 3: case 12: lank(vanster(), hoger()); break;
        case 4: case 11: lank(topp(), hoger()); break;
        case 6: case 9: lank(topp(), botten()); break;
        case 7: case 8: lank(vanster(), topp()); break;
        default: {
          // Sadel (5 eller 10): rutans mitt avgör vilka hörn som hänger ihop.
          if ((fall === 5) === ((a + b + c + d) / 4 > iso)) {
            lank(vanster(), topp());
            lank(botten(), hoger());
          } else {
            lank(topp(), hoger());
            lank(vanster(), botten());
          }
        }
      }
    }
  }
  const sedd = new Set<number>();
  const slingor: Punkt[][] = [];
  for (const start of gr.keys()) {
    if (sedd.has(start)) continue;
    const s: Punkt[] = [];
    let forra = -1;
    let nu: number | undefined = start;
    while (nu !== undefined && !sedd.has(nu)) {
      sedd.add(nu);
      s.push(pt.get(nu)!);
      const g2: number[] = gr.get(nu)!;
      const nasta: number | undefined = g2[0] !== forra ? g2[0] : g2[1];
      forra = nu;
      nu = nasta;
    }
    s.push(s[0]);
    slingor.push(s);
  }
  return slingor;
}

/** Ramer–Douglas–Peucker: behåll bara punkter som ligger mer än `eps` från sträckan. */
function forenkla(p: Punkt[], eps: number): Punkt[] {
  if (p.length < 3) return p;
  const behall = new Uint8Array(p.length);
  behall[0] = behall[p.length - 1] = 1;
  const stack: [number, number][] = [[0, p.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop()!;
    const [x1, y1] = p[i];
    const [x2, y2] = p[j];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l = Math.hypot(dx, dy);
    let max = -1;
    let k = -1;
    for (let m = i + 1; m < j; m++) {
      const dist = l < 1e-9 ? Math.hypot(p[m][0] - x1, p[m][1] - y1) : Math.abs(dy * p[m][0] - dx * p[m][1] + x2 * y1 - y2 * x1) / l;
      if (dist > max) {
        max = dist;
        k = m;
      }
    }
    if (max > eps) {
      behall[k] = 1;
      stack.push([i, k], [k, j]);
    }
  }
  return p.filter((_, i) => behall[i]);
}

export function langd(p: Punkt[]): number {
  let s = 0;
  for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return s;
}

/** Cannys kantpunkter i ljusheten `l`, bara inne i varan och utanför konturzonen. */
function kantpunkter(l: Float32Array, vara: Uint8Array, w: number, h: number): Uint8Array {
  const g = sudda(l, w, h, KANT_SUDD);
  const styrka = new Float32Array(w * h);
  const riktning = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1] - (g[i - w - 1] + 2 * g[i - 1] + g[i + w - 1]);
      const gy = g[i + w - 1] + 2 * g[i + w] + g[i + w + 1] - (g[i - w - 1] + 2 * g[i - w] + g[i - w + 1]);
      styrka[i] = Math.hypot(gx, gy) / 4;
      const v = ((Math.atan2(gy, gx) * 180) / Math.PI + 180) % 180;
      riktning[i] = v < 22.5 || v >= 157.5 ? 0 : v < 67.5 ? 1 : v < 112.5 ? 2 : 3;
    }
  }
  let nara = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) nara[i] = vara[i] ? 0 : 1;
  for (let k = 0; k < KONTURZON; k++) {
    const ny = nara.slice();
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (!nara[i] && (nara[i - 1] || nara[i + 1] || nara[i - w] || nara[i + w])) ny[i] = 1;
      }
    }
    nara = ny;
  }
  const tunn = new Float32Array(w * h);
  const steg: Punkt[] = [[1, 0], [1, 1], [0, 1], [-1, 1]];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (nara[i]) continue;
      const [ox, oy] = steg[riktning[i]];
      const m = styrka[i];
      if (m >= styrka[i + oy * w + ox] && m > styrka[i - oy * w - ox]) tunn[i] = m;
    }
  }
  const kant = new Uint8Array(w * h);
  const ko: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (tunn[i] >= HOG) {
      kant[i] = 1;
      ko.push(i);
    }
  }
  while (ko.length) {
    const p = ko.pop()!;
    const x = p % w;
    const y = (p - x) / w;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (!kant[q] && tunn[q] >= LAG) {
          kant[q] = 1;
          ko.push(q);
        }
      }
    }
  }
  return kant;
}

/** Kantpunkterna som kedjor: från varje ände först, sedan det som är kvar (slingor). */
function kedjor(kant: Uint8Array, w: number, h: number): Punkt[][] {
  const sedd = new Uint8Array(w * h);
  const grannar = (p: number) => {
    const x = p % w;
    const y = (p - x) / w;
    const ut: number[] = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && kant[ny * w + nx]) ut.push(ny * w + nx);
    }
    return ut;
  };
  const folj = (s: number) => {
    const k = [s];
    sedd[s] = 1;
    let nu = s;
    for (;;) {
      const n = grannar(nu).find((q) => !sedd[q]);
      if (n === undefined) break;
      sedd[n] = 1;
      k.push(n);
      nu = n;
    }
    return k;
  };
  const ut: number[][] = [];
  for (let p = 0; p < w * h; p++) if (kant[p] && !sedd[p] && grannar(p).length === 1) ut.push(folj(p));
  for (let p = 0; p < w * h; p++) if (kant[p] && !sedd[p]) ut.push(folj(p));
  return ut.map((k) => k.map((p): Punkt => [(p % w) + 0.5, Math.floor(p / w) + 0.5]));
}

const tal = (n: number) => String(Math.round(n * 10) / 10);

/** Linjerna som SVG-bana: M följt av punktpar, Z för slutna slingor. */
export function bana(linjer: Punkt[][], sluten: boolean): string {
  return linjer
    .map((s) => {
      const p = sluten ? s.slice(0, -1) : s;
      return `M${p.map(([x, y]) => `${tal(x)} ${tal(y)}`).join(" ")}${sluten ? "Z" : ""}`;
    })
    .join("");
}

/**
 * Bildens pixlar (RGB eller RGBA, rad för rad, lagda mot vitt) → ritningen,
 * eller null när den blir rörig eller inte visar någon vara.
 */
export function linjeritning(data: Uint8Array, w: number, h: number, kanaler: number): Linjeritning | null {
  const n = w * h;
  const vara = new Uint8Array(n);
  const ljus = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * kanaler;
    const tackt = kanaler < 4 || data[p + 3] > 16;
    vara[i] = tackt && Math.min(data[p], data[p + 1], data[p + 2]) < VIT ? 1 : 0;
    ljus[i] = tackt ? 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2] : 255;
  }
  const minYta = Math.round(n * MIN_YTA);
  ytor(vara, w, h, 1, (yta) => yta.length < minYta);
  ytor(vara, w, h, 0, (yta, kant) => {
    if (yta.length < minYta) return true;
    if (kant) return false;
    let sum = 0;
    for (const p of yta) sum += Math.min(data[p * kanaler], data[p * kanaler + 1], data[p * kanaler + 2]);
    return sum / yta.length < KRITVIT;
  });
  const kontur = konturer(sudda(Float32Array.from(vara), w, h, MASK_SUDD), w, h, ISO)
    .filter((s) => langd(s) >= MIN_KONTUR)
    .map((s) => forenkla(s, EPS_KONTUR));
  if (!kontur.length) return null;
  const rakedjor = kedjor(kantpunkter(ljus, vara, w, h), w, h).filter((k) => langd(k) >= MIN_INRE);
  const korta = rakedjor.filter((k) => langd(k) < RORIG.kortLangd).length;
  if (korta >= RORIG.korta || rakedjor.length >= RORIG.kedjor) return null;
  const inre = rakedjor.map((k) => forenkla(k, EPS_INRE));
  const punkter = [...kontur, ...inre].reduce((s, k) => s + k.length, 0);
  if (punkter > RORIG.punkter) return null;
  return { w, h, kontur: bana(kontur, true), inre: bana(inre, false) };
}
