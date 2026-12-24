// Handelsbetingelserne och fortrydelsesformularen som pdf, bifogade i orderbekräftelsen.
import { createElement } from "react";
import { VILKAAR_DATO, Vilkaarstekst } from "../../components/dk/vilkaarstekst";
import { pdfBlock } from "../pdf-block";
import { ritaBlankett, ritaText, type Pdfbutik } from "../pdf-dokument";
import { adresselinje, bolag } from "./butik";
import type { Installningar } from "./lage";

const DANSK: Pdfbutik = { sprak: "da-DK", sidfot: "Fyndplats · www.fyndplats.dk", sida: (nr, antal) => `Side ${nr} af ${antal}` };

export const betingelserPdf = (inst: Pick<Installningar, "leveranstid" | "returdage">) =>
  ritaText("Handelsbetingelser", `Senest ændret: ${VILKAAR_DATO}`, pdfBlock(createElement(Vilkaarstekst, { inst }), "www.fyndplats.dk"), DANSK);

/** Lagens standardformular (forbrugeraftaleloven, bilag 3), med rader att skriva på. */
export const formularPdf = () => {
  const b = bolag();
  return ritaBlankett(
    {
      rubrik: "Standardfortrydelsesformular",
      nar: "(denne formular udfyldes og returneres kun, hvis fortrydelsesretten gøres gældende)",
      rader: [
        { text: `Til ${b.namn}, Fyndplats, ${adresselinje() ?? "[adressen mangler]"}, ${b.mejl}:`, skrivrader: 0 },
        { text: "Jeg/vi (*) meddeler herved, at jeg/vi (*) ønsker at gøre fortrydelsesretten gældende i forbindelse med min/vores (*) købsaftale om følgende varer (*)", skrivrader: 3 },
        { text: "Bestilt den (*)/modtaget den (*)", skrivrader: 1 },
        { text: "Forbrugerens navn (Forbrugernes navne)", skrivrader: 1 },
        { text: "Forbrugerens adresse (Forbrugernes adresse)", skrivrader: 2 },
        { text: "Forbrugerens underskrift (Forbrugernes underskrifter) (kun hvis formularens indhold meddeles på papir)", skrivrader: 1 },
        { text: "Dato", skrivrader: 1 },
      ],
      fot: "(*) Det ikke relevante udstreges",
    },
    [`Send formularen til ${b.mejl} eller med post. Skriv gerne dit ordrenummer.`, "Du kan også fortryde direkte på www.fyndplats.dk/fortryd-aftale."],
    DANSK,
  );
};

export interface Bilag {
  filename: string;
  content: string;
  contentType: string;
}
const bilag = (filename: string, pdf: Uint8Array): Bilag => ({ filename, content: Buffer.from(pdf).toString("base64"), contentType: "application/pdf" });

export async function ordrebilag(inst: Pick<Installningar, "leveranstid" | "returdage">): Promise<Bilag[]> {
  const [v, f] = await Promise.all([betingelserPdf(inst), formularPdf()]);
  return [bilag("Handelsbetingelser-Fyndplats.pdf", v), bilag("Fortrydelsesformular-Fyndplats.pdf", f)];
}
