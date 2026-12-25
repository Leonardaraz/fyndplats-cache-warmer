import { describe, expect, it } from "vitest";
import { ORDLISTA_DK } from "./ordlista-dk";
import { ordbok, oversatt } from "./oversatt";

const poster = ORDLISTA_DK.split(/\s+/).filter(Boolean);

describe("ordlistan för danska", () => {
  it("har ä och ö bara på den svenska sidan", () => {
    expect(poster.filter((p) => /[äö]/i.test(p.slice(p.indexOf("=") + 1)))).toEqual([]);
  });

  it("har varje ord en gång", () => {
    const sv = poster.map((p) => p.split("=")[0]);
    expect(sv.filter((s, i) => sv.indexOf(s) !== i)).toEqual([]);
  });

  it("översätter vanliga tabellrader hela", () => {
    const bok = ordbok(ORDLISTA_DK);
    const rad = (s: string) => {
      const { da, saknas } = oversatt(s, bok);
      expect(saknas).toEqual([]);
      return da;
    };
    expect(rad("Största belastning")).toBe("største belastning");
    expect(rad("Rostfritt stål och härdat glas")).toBe("rustfrit stål og hærdet glas");
    expect(rad("Brottstyrka 142,3 kN")).toBe("brudstyrke 142,3 kN");
    expect(rad("Monteringsplatta")).toBe("monteringsplade");
  });
});
