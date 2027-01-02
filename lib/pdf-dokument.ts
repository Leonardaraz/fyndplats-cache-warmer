// lib/pdf-dokument.ts
//
// Ritar text och ångerblanketten som pdf (A4). Typsnitten är pdf:ens inbyggda
// Helvetica: de kan å, ä, ö, tankstreck och svenska citattecken, och filen blir
// liten eftersom inget typsnitt bakas in.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import type { Block, Del } from "./pdf-block.ts";
import type { Blankettrad } from "./angerblankett.ts";

const A4: [number, number] = [595.28, 841.89];
const KANT = 58;
const BOTTEN = 66;
const BREDD = A4[0] - 2 * KANT;

const SVART = rgb(0.1, 0.1, 0.1);
const GRA = rgb(0.42, 0.42, 0.42);
const LINJE = rgb(0.72, 0.7, 0.67);
const ORANGE = rgb(0.957, 0.478, 0.208);

/** ☠️ Tecken för tecken: widthOfTextAtSize på en hel text drar av kerning som drawText aldrig ritar. */
const bredd = (text: string, typsnitt: PDFFont, storlek: number) =>
  [...text].reduce((summa, tecken) => summa + typsnitt.widthOfTextAtSize(tecken, storlek), 0);

interface Ord { bitar: { text: string; typsnitt: PDFFont }[]; bredd: number }

/** Delar texten i ord. Bitar utan mellanslag emellan hör ihop: "<b>7 dagar</b>." */
function ordUr(delar: Del[], vanlig: PDFFont, fet: PDFFont, storlek: number): (Ord | "ny rad")[] {
  const ut: (Ord | "ny rad")[] = [];
  let ord: Ord | null = null;
  for (const del of delar) {
    const typsnitt = del.fet ? fet : vanlig;
    // Hårt mellanslag bryter inte raden, så bara vanligt mellanslag och radbyte delar.
    for (const bit of del.text.split(/([ \n])/)) {
      if (bit === " " || bit === "\n") {
        ord = null;
        if (bit === "\n") ut.push("ny rad");
      } else if (bit) {
        if (!ord) ut.push((ord = { bitar: [], bredd: 0 }));
        ord.bitar.push({ text: bit, typsnitt });
        ord.bredd += bredd(bit, typsnitt, storlek);
      }
    }
  }
  return ut;
}

interface Stil { storlek: number; rad: number; farg?: RGB; fet?: boolean; indrag?: number; streck?: boolean }

/** Butikens språk och sidfot i pdf:en. Sverige gäller när inget sägs. */
export interface Pdfbutik { sprak: string; sidfot: string; sida: (nr: number, antal: number) => string }
const SVENSK: Pdfbutik = { sprak: "sv-SE", sidfot: "Fyndplats · www.fyndplats.se", sida: (nr, antal) => `Sida ${nr} av ${antal}` };

async function nyttDokument(titel: string, butik: Pdfbutik) {
  const doc = await PDFDocument.create();
  doc.setTitle(titel, { showInWindowTitleBar: true });
  doc.setAuthor("Fyndplats");
  doc.setLanguage(butik.sprak);
  const vanlig = await doc.embedFont(StandardFonts.Helvetica);
  const fet = await doc.embedFont(StandardFonts.HelveticaBold);
  let sida: PDFPage = doc.addPage(A4);
  let y = A4[1] - KANT;

  /** Ny sida om det inte ryms så här mycket till. */
  const kraver = (hojd: number) => {
    if (y - hojd >= BOTTEN) return;
    sida = doc.addPage(A4);
    y = A4[1] - KANT;
  };

  const text = (delar: Del[], stil: Stil) => {
    const { storlek, rad, farg = SVART, indrag = 0 } = stil;
    const mellan = bredd(" ", vanlig, storlek);
    const rader: Ord[][] = [[]];
    let x = 0;
    for (const o of ordUr(delar, stil.fet ? fet : vanlig, fet, storlek)) {
      const full = o !== "ny rad" && x > 0 && x + o.bredd > BREDD - indrag;
      if (o === "ny rad" || full) { rader.push([]); x = 0; }
      if (o === "ny rad") continue;
      rader[rader.length - 1].push(o);
      x += o.bredd + mellan;
    }
    for (const r of rader) {
      kraver(rad);
      if (stil.streck) sida.drawRectangle({ x: KANT, y: y - rad, width: 3, height: rad, color: ORANGE });
      y -= rad;
      // Orden i samma typsnitt ritas som EN text med mellanslag i: jämna
      // mellanrum, och texten går att markera och kopiera.
      const foljd: Ord["bitar"] = [];
      r.forEach((o, i) => o.bitar.forEach((b, j) => {
        const mellanslag = i > 0 && j === 0 ? " " : "";
        const sista = foljd[foljd.length - 1];
        if (sista?.typsnitt === b.typsnitt) sista.text += mellanslag + b.text;
        else {
          if (sista) sista.text += mellanslag;
          foljd.push({ ...b });
        }
      }));
      let plats = KANT + indrag;
      for (const b of foljd) {
        sida.drawText(b.text, { x: plats, y: y + (rad - storlek) / 2 + 1, size: storlek, font: b.typsnitt, color: farg });
        plats += bredd(b.text, b.typsnitt, storlek);
      }
    }
  };

  const enkel = (t: string, stil: Stil) => text([{ text: t, fet: false }], stil);
  const luft = (hojd: number) => { y -= hojd; };
  const linje = () => { sida.drawLine({ start: { x: KANT, y }, end: { x: KANT + BREDD, y }, thickness: 0.7, color: LINJE }); };

  const rubrik = (t: string, under: string) => {
    sida.drawRectangle({ x: KANT, y: y - 4, width: 44, height: 4, color: ORANGE });
    luft(14);
    enkel(t, { storlek: 22, rad: 30, fet: true });
    enkel(under, { storlek: 9.5, rad: 14, farg: GRA });
    luft(10);
  };

  const klar = async () => {
    const sidor = doc.getPages();
    sidor.forEach((s, i) => {
      const nr = butik.sida(i + 1, sidor.length);
      s.drawText(butik.sidfot, { x: KANT, y: 36, size: 8.5, font: vanlig, color: GRA });
      s.drawText(nr, { x: A4[0] - KANT - bredd(nr, vanlig, 8.5), y: 36, size: 8.5, font: vanlig, color: GRA });
    });
    return doc.save();
  };

  return { text, enkel, luft, linje, kraver, rubrik, klar };
}

/** Rubriker och löpande text, till exempel köpvillkoren. */
export async function ritaText(titel: string, under: string, block: Block[], butik = SVENSK): Promise<Uint8Array> {
  const p = await nyttDokument(`${titel} – Fyndplats`, butik);
  p.rubrik(titel, under);
  for (const b of block) {
    if (b.typ === "rubrik") {
      // En rubrik får inte bli ensam längst ner på sidan.
      p.kraver(70);
      p.luft(8);
      p.text(b.delar, { storlek: 12.5, rad: 18, fet: true });
      p.luft(3);
    } else {
      const ruta = b.typ === "ruta";
      p.text(b.delar, { storlek: 9.8, rad: 14, indrag: ruta ? 14 : 0, streck: ruta });
      p.luft(6);
    }
  }
  return p.klar();
}

/** Ångerblanketten på en sida, med tomma rader att skriva på. */
export async function ritaBlankett(
  blankett: { rubrik: string; nar: string; rader: Blankettrad[]; fot: string },
  hjalp: string[],
  butik = SVENSK,
): Promise<Uint8Array> {
  const p = await nyttDokument(`${blankett.rubrik} – Fyndplats`, butik);
  p.rubrik(blankett.rubrik, blankett.nar);
  for (const r of blankett.rader) {
    p.enkel(r.text, { storlek: 10.5, rad: 15 });
    for (let i = 0; i < r.skrivrader; i++) { p.luft(24); p.linje(); }
    p.luft(16);
  }
  p.enkel(blankett.fot, { storlek: 9.5, rad: 14, farg: GRA });
  p.luft(18);
  for (const h of hjalp) { p.enkel(h, { storlek: 9.8, rad: 14, indrag: 14, streck: true }); }
  return p.klar();
}
