import { describe, expect, it } from "vitest";
import { FA_KVAR, andringSyns } from "./synlig-andring";

const post = (id: string, quantity?: number) => ({ id, quantity });
const skrivet = (rader: Record<string, number>) => new Map(Object.entries(rader));

describe("andringSyns — ser kunden skillnad på produktsidan?", () => {
  it("gränsen är butikens: sidan skriver antalet när högst fem är kvar", () => {
    expect(FA_KVAR).toBe(5);
  });

  it("☠️ 2 kvar som blir 5, och 2 som blir 1: sidan skriver ut talet", () => {
    expect(andringSyns([post("a", 2)], skrivet({ a: 5 }))).toBe(true);
    expect(andringSyns([post("a", 2)], skrivet({ a: 1 }))).toBe(true);
  });

  it("raden kommer när lagret sjunker till fem, och försvinner när det fylls på", () => {
    expect(andringSyns([post("a", 40)], skrivet({ a: 5 }))).toBe(true);
    expect(andringSyns([post("a", 5)], skrivet({ a: 6 }))).toBe(true);
    expect(andringSyns([post("a", 2)], skrivet({ a: 300 }))).toBe(true);
  });

  it("slut och tillbaka i lager syns", () => {
    expect(andringSyns([post("a", 40)], skrivet({ a: 0 }))).toBe(true);
    expect(andringSyns([post("a", 0)], skrivet({ a: 40 }))).toBe(true);
  });

  it("☠️ många som blir många syns inte: sidan ska inte byggas om för det", () => {
    // Nästan alla lagerändringar är sådana. En ombyggd sida kostar pengar.
    expect(andringSyns([post("a", 300)], skrivet({ a: 298 }))).toBe(false);
    expect(andringSyns([post("a", 7)], skrivet({ a: 6 }))).toBe(false);
  });

  it("samma saldo är ingen ändring", () => {
    expect(andringSyns([post("a", 3)], skrivet({ a: 3 }))).toBe(false);
    expect(andringSyns([post("a", 0)], skrivet({ a: 0 }))).toBe(false);
  });

  it("ett negativt saldo är slut, precis som noll", () => {
    expect(andringSyns([post("a", -2)], skrivet({ a: 0 }))).toBe(false);
  });

  it("en färg av flera räcker, och en rad som inte skrevs räknas inte", () => {
    expect(andringSyns([post("svart", 40), post("gra", 3)], skrivet({ svart: 38, gra: 2 }))).toBe(true);
    expect(andringSyns([post("svart", 40), post("gra", 3)], skrivet({ svart: 38 }))).toBe(false);
  });

  it("☠️ ett saldo som inte gick att läsa är okänt, aldrig oförändrat", () => {
    expect(andringSyns([post("a", undefined)], skrivet({ a: 40 }))).toBe(true);
    expect(andringSyns([post("a", undefined)], skrivet({}))).toBe(false);
  });
});
