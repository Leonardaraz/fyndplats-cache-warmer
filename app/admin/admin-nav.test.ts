import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MENY, arAktiv } from "./admin-nav";

describe("adminens meny", () => {
  it("Översikten är markerad bara på själva /admin, inte på undersidorna", () => {
    expect(arAktiv("/admin", "/admin")).toBe(true);
    expect(arAktiv("/admin", "/admin/queue")).toBe(false);
  });

  it("en undersida är markerad på sin sökväg och allt under den, men inte på en granne med samma början", () => {
    expect(arAktiv("/admin/queue", "/admin/queue")).toBe(true);
    expect(arAktiv("/admin/queue", "/admin/queue/nagot")).toBe(true);
    expect(arAktiv("/admin/reviews", "/admin/reviews-gammal")).toBe(false);
  });

  it("länken till verktygen på översikten markeras aldrig", () => {
    expect(arAktiv("/admin#verktyg", "/admin")).toBe(false);
  });

  // En menypost mot en sida som flyttats eller tagits bort ger en 404 först när
  // någon klickar. Här fäller den i stället.
  it("varje menypost pekar på en sida som finns", () => {
    for (const { href } of MENY) {
      const sokvag = href.split("#")[0];
      const fil = join(process.cwd(), "app", sokvag, "page.tsx");
      expect(existsSync(fil), `${href} saknar ${fil}`).toBe(true);
    }
  });
});
