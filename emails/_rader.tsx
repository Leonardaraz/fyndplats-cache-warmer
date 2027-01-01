// Mejlens gemensamma rader: varan, och uppgifterna i den ljusa rutan.
//
// Varuraden fanns i fem kopior som hade glidit isär. Bilden var 48, 52 eller 56 px och låg
// 6, 10 eller 16 px från texten, beroende på mejl (granskningen 2027-01-01). Uppgifterna
// stod ibland bredvid varandra och ibland under, och i ångerkvittot krockade ärendenumret
// med datumet i en telefon. Nu ser raderna likadana ut i alla mejl.
import { Column, Img, Row, Text } from "@react-email/components";
import { hartMellanslag } from "../lib/hart-mellanslag";
import { BRAND } from "./_layout";

export interface VaruradProps {
  namn: string;
  /** "Antal: 2", eller "Antal: 2 · 1 749,00 kr / st". */
  antal: string;
  variant?: string;
  bild?: string | null;
  /** Lämna plats för bilden fast den saknas, när en annan rad i listan har en. */
  bildplats?: boolean;
  /** Radens pris, längst till höger. */
  pris?: string;
}

/** Mått och tal på en rad, som i butiken. Utan det osynliga tecknet U+2060: äldre mejlprogram
 *  ritar det som en ruta. */
export const mejltext = (text: string): string => hartMellanslag(text).replaceAll("\u2060", "");
/** "tis 5 januari – fre 8 januari" får bara brytas vid strecket. */
export const leveransdagar = (text: string): string => text.split(" – ").map((dag) => dag.replaceAll(" ", "\u00a0")).join(" – ");

const BILD = 56;
const LITEN = { fontSize: "12px", color: BRAND.muted, margin: "2px 0 0 0", lineHeight: "1.5" } as const;
const NAMN = { fontSize: "14px", fontWeight: 700, margin: 0, color: BRAND.ink, lineHeight: "1.4" } as const;

export function Varurad({ namn, antal, variant, bild, bildplats, pris }: VaruradProps) {
  const harBild = Boolean(bild) || Boolean(bildplats);
  const ruta = { display: "block" as const, borderRadius: "8px", border: `1px solid ${BRAND.line}` };
  return (
    <Row>
      {harBild ? (
        <Column style={{ width: `${BILD + 2}px`, verticalAlign: "top" }}>
          {bild ? (
            <Img src={bild} alt={namn} width={String(BILD)} height={String(BILD)} style={{ ...ruta, objectFit: "cover" }} />
          ) : (
            <div style={{ ...ruta, width: `${BILD}px`, height: `${BILD}px`, background: BRAND.warm }} />
          )}
        </Column>
      ) : null}
      <Column style={{ verticalAlign: "top", ...(harBild ? { paddingLeft: "12px" } : {}) }}>
        <Text style={NAMN}>{mejltext(namn)}</Text>
        {variant ? <Text style={LITEN}>{variant}</Text> : null}
        <Text style={LITEN}>{antal}</Text>
      </Column>
      {pris ? (
        <Column align="right" style={{ width: "92px", verticalAlign: "top" }}>
          <Text style={{ ...NAMN, whiteSpace: "nowrap" }}>{pris}</Text>
        </Column>
      ) : null}
    </Row>
  );
}

/** Har någon vara i listan en bild? Då får alla rader plats för en. */
export const harBilder = (varor: { imageUrl?: string | null }[]): boolean => varor.some((v) => Boolean(v.imageUrl));

export interface Uppgift {
  etikett: string;
  varde: string;
  /** Beloppet som mejlet handlar om: större och orange. */
  stor?: boolean;
}

/** Etiketten till vänster, värdet till höger, en rad per uppgift. */
export function Uppgifter({ rader }: { rader: (Uppgift | null | false | undefined)[] }) {
  return (
    <>
      {rader.filter((r): r is Uppgift => Boolean(r)).map((r, i) => (
        <Row key={r.etikett}>
          <Column style={{ verticalAlign: "middle", padding: i > 0 ? "8px 12px 0 0" : "0 12px 0 0" }}>
            <Text style={{ fontSize: "13px", color: BRAND.muted, margin: 0, lineHeight: "1.5" }}>{r.etikett}</Text>
          </Column>
          <Column align="right" style={{ verticalAlign: "middle", padding: i > 0 ? "8px 0 0 0" : 0 }}>
            <Text
              style={{
                fontSize: r.stor ? "18px" : "14px",
                fontWeight: r.stor ? 800 : 700,
                color: r.stor ? BRAND.cta : BRAND.ink,
                margin: 0,
                lineHeight: "1.5",
              }}
            >
              {r.varde}
            </Text>
          </Column>
        </Row>
      ))}
    </>
  );
}
