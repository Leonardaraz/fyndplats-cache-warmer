#!/usr/bin/env python3
"""Bygger Wix-steget för runda S17 ur koppling.json (eller en senare rundas, med --runda).

    python3 -I bygg_skapa.py torrt  [--utan-dieselvarmare]   bara vakterna, inget skrivs
    python3 -I bygg_skapa.py skarpt [--utan-dieselvarmare]   skapar och kopplar
    python3 -I bygg_skapa.py las    [--utan-dieselvarmare]   läser tillbaka, eget anrop

Tillval för stora rundor: --korta och --hoppa-dolda (nedan).

Svaret är en JavaScript-funktion till ExecuteWixAPI. Skarpt körs bara efter
Leonards ja, utanför synkfönstren.

Fem egenskaper som inte ska tas bort:

1. Alla vakter går före första skrivningen, i samma anrop. Faller en vakt
   skrivs ingenting.
2. Trädet läses med de dolda kategorierna. Ett upptaget namn stoppar, så en
   omkörning kan inte skapa samma kategori två gånger.
3. Kopplingarna är additiva: produkterna ligger kvar där de låg.
4. Bulk-svaret räknas per produkt, och facit är återläsningen, inte svaret.
5. Högst 100 produkter per anrop. Wix tar emot 1 000 men svarar med högst 100
   rader (metodens schema, 2026-12-22), och motorn delar upp på samma sätt
   (KOPPLA_PER_ANROP). Växthus har 106: i ett enda anrop hade kategorin kunnat
   skapas utan att varorna följde med.

Med --korta skickas bara de åtta första tecknen av varje id, så att en plan med
hundratals varor blir en femtedel så lång. Hela id:t slås upp bland avdelningarnas
varor, och kontrollsumman räknas på de hela. Saknas en vara, eller börjar två
likadant, stämmer den inte och då skrivs ingenting.

Med --hoppa-dolda (kräver --korta) kopplas resten även om några varor har blivit
dolda eller försvunnit sedan planen gjordes. Det händer när en annan chatt slår ihop
färger samma kväll: 2026-12-27 försvann fjorton varor på en halvtimme. De som hoppas
över står i svaret. Är de fler än tio och mer än var tjugonde koppling stoppas allt.
Kontrollsumman räknas då på de korta id:na.
"""
import json
import pathlib
import sys

HAR = pathlib.Path(__file__).resolve().parent
# En senare runda kör samma skript mot sin egen plan i stället för en kopia:
#     python3 -I bygg_skapa.py torrt --runda ../runda-s18-vaxthus
RUNDA = pathlib.Path(sys.argv[sys.argv.index("--runda") + 1]).resolve() if "--runda" in sys.argv else HAR

JS = r"""async function() {
  const PLAN = __PLAN__;
  const KORTA = __KORTA__;
  const HOPPA = __HOPPA__;
  const VANTAD = __SUMMA__;
  const LAGE = "__LAGE__";
  const BAS = "https://www.wixapis.com";
  const TRAD = { appNamespace: "@wix/stores", treeKey: null };
  const STORES = "215238eb-22a5-4c36-9e7b-e7c08025e04e";
  const post = async (sokvag, body) => {
    const r = await wix.request({ method: "POST", url: BAS + sokvag, body });
    return r.data || r;
  };
  const adress = (s) => s.toLowerCase().replace(/[åä]/g, "a").replace(/ö/g, "o")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const summa = (rader) => {
    const s = rader.map(([slug, ids]) => slug + ":" + [...ids].sort().join(",")).join("|");
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  };
  const lasTrad = async () => {
    const ut = [];
    let markor = null;
    for (let i = 0; i < 20; i++) {
      const cursorPaging = markor ? { limit: 100, cursor: markor } : { limit: 100 };
      const d = await post("/categories/v1/categories/query", { query: { cursorPaging }, treeReference: TRAD, returnNonVisibleCategories: true });
      ut.push(...(d.categories || []));
      markor = d.pagingMetadata && d.pagingMetadata.cursors && d.pagingMetadata.cursors.next;
      if (!markor || !(d.categories || []).length) return ut;
    }
    throw new Error("kategoriträdet tog inte slut");
  };
  const trad = await lasTrad();
  // medUnder: en vara kan ligga bara i underkategorin och saknas då i avdelningens egen lista.
  // Det gällde nio av 784 varor 2026-12-27. Alla nio syntes i butiken.
  const varorI = async (id, medUnder = false) => {
    const ids = [];
    let markor = null;
    for (let i = 0; i < 60; i++) {
      const cursorPaging = markor ? { limit: 100, cursor: markor } : { limit: 100 };
      const d = await post("/categories/v1/categories/" + id + "/list-items", { cursorPaging, treeReference: TRAD, includeItemsFromSubcategories: medUnder });
      ids.push(...(d.items || []).map((x) => x.catalogItemId));
      markor = d.pagingMetadata && d.pagingMetadata.cursors && d.pagingMetadata.cursors.next;
      if (!markor || !(d.items || []).length) return ids;
    }
    throw new Error("kategorins varor tog inte slut");
  };
  for (const k of PLAN) if (KORTA) k.produkter = k.produkter.match(/.{8}/g);
  const kortaSumman = summa(PLAN.map((k) => [k.slug, k.produkter]));
  if (KORTA && LAGE !== "las") {
    // En avdelning har en parentCategory i svaret, men dess id pekar inte på någon kategori (läst 2026-12-27).
    const kand = new Set(trad.map((c) => c.id));
    const avdelningar = trad.filter((c) => !kand.has((c.parentCategory || {}).id) && c.visible !== false && c.name !== "All Products");
    const alla = new Set((await Promise.all(avdelningar.map((c) => varorI(c.id, true)))).flat());
    const hela = new Map();
    for (const id of alla) hela.set(id.slice(0, 8), hela.has(id.slice(0, 8)) ? "två varor börjar på " + id.slice(0, 8) : id);
    for (const k of PLAN) k.produkter = k.produkter.map((kort) => hela.get(kort) || kort);
  }

  if (LAGE === "las") {
    const rader = [];
    const ut = [];
    const saknas = [];
    for (const k of PLAN) {
      const c = trad.find((x) => x.name === k.namn);
      if (!c) { ut.push({ slug: k.slug, fel: "finns inte" }); continue; }
      const ids = await varorI(c.id);
      rader.push([k.slug, ids]);
      const plan = new Set(k.produkter);
      const finns = new Set(ids.map((x) => (KORTA ? x.slice(0, 8) : x)));
      saknas.push(...k.produkter.filter((x) => !finns.has(x)));
      ut.push({ slug: k.slug, wixSlug: c.slug, id: c.id, synlig: c.visible, foralder: c.parentCategory && c.parentCategory.id === k.foralderId, antal: ids.length, plan: k.produkter.length, extra: ids.filter((i) => !plan.has(KORTA ? i.slice(0, 8) : i)).length });
    }
    if (!HOPPA) return { rader: ut, lika: summa(rader) === VANTAD, kategorier: trad.length };
    // En vara som saknas ska vara dold eller borta. Är den synlig glömdes den.
    const kand = new Set(trad.map((c) => c.id));
    const avdelningar = trad.filter((c) => !kand.has((c.parentCategory || {}).id) && c.visible !== false && c.name !== "All Products");
    const alla = [...new Set((await Promise.all(avdelningar.map((c) => varorI(c.id, true)))).flat())].filter((id) => saknas.includes(id.slice(0, 8)));
    const synliga = [];
    for (let i = 0; i < alla.length; i += 100) {
      const d = await post("/stores/v3/products/query", { query: { filter: { id: { $in: alla.slice(i, i + 100) } }, cursorPaging: { limit: 100 } } });
      synliga.push(...(d.products || []).filter((p) => p.visible !== false).map((p) => p.name));
    }
    return { rader: ut, saknas: saknas.length, saknasSynliga: synliga.length, synliga: synliga.slice(0, 10), okanda: saknas.filter((x) => !alla.some((id) => id.startsWith(x))), kategorier: trad.length };
  }

  // Vakterna. Faller en av dem skrivs ingenting.
  const stopp = [];
  const hoppade = [];
  const planerat = PLAN.reduce((n, k) => n + k.produkter.length, 0);
  const krock = (id) => id.startsWith("två varor");
  if (HOPPA) {
    for (const k of PLAN) {
      for (const id of k.produkter.filter(krock)) stopp.push(k.slug + ": " + id);
      hoppade.push(...k.produkter.filter((id) => id.length !== 36 && !krock(id)).map((id) => k.slug + " " + id));
      k.produkter = k.produkter.filter((id) => id.length === 36);
    }
  } else {
    for (const k of PLAN) for (const id of k.produkter) if (id.length !== 36) stopp.push(k.slug + ": hittar inte varan " + id);
  }
  if ((HOPPA ? kortaSumman : summa(PLAN.map((k) => [k.slug, k.produkter]))) !== VANTAD) stopp.push("kontrollsumman stämmer inte");
  const namnUpptagna = new Set(trad.map((c) => (c.name || "").toLowerCase()));
  const sluggar = new Set(trad.flatMap((c) => [c.slug, adress(c.name || "")]));
  for (const k of PLAN) {
    if (adress(k.namn) !== k.slug) stopp.push(k.slug + ": namnet ger adressen " + adress(k.namn));
    if (namnUpptagna.has(k.namn.toLowerCase())) stopp.push(k.slug + ": namnet finns redan");
    if (sluggar.has(k.slug)) stopp.push(k.slug + ": adressen finns redan");
    const far = trad.find((c) => c.id === k.foralderId);
    if (!far) stopp.push(k.slug + ": avdelningen finns inte");
    else if (far.visible === false || adress(far.name) !== k.foralder) stopp.push(k.slug + ": avdelningen är dold eller en annan");
  }
  const alla = [...new Set(PLAN.flatMap((k) => k.produkter))];
  const produkt = new Map();
  for (let i = 0; i < alla.length; i += 100) {
    const tugga = alla.slice(i, i + 100);
    const d = await post("/stores/v3/products/query", { query: { filter: { id: { $in: tugga } }, cursorPaging: { limit: 100 } } });
    for (const p of d.products || []) produkt.set(p.id, p);
  }
  for (const k of PLAN) {
    const ord = new RegExp(k.namnvakt, "i");
    if (HOPPA) {
      const borta = (id) => !produkt.get(id) || produkt.get(id).visible === false;
      hoppade.push(...k.produkter.filter(borta).map((id) => k.slug + " " + ((produkt.get(id) || {}).slug || id.slice(0, 8))));
      k.produkter = k.produkter.filter((id) => !borta(id));
    }
    for (const id of k.produkter) {
      const p = produkt.get(id);
      if (!p) stopp.push(k.slug + ": produkten finns inte " + id.slice(0, 8));
      else if (p.visible === false) stopp.push(k.slug + ": produkten är dold " + id.slice(0, 8));
      else if (!ord.test(p.name || "")) stopp.push(k.slug + ": fel sorts vara " + id.slice(0, 8));
    }
  }
  if (hoppade.length > Math.max(10, planerat / 20)) stopp.unshift("för många varor är dolda eller borta: " + hoppade.length + " av " + planerat);
  if (stopp.length || LAGE !== "skarpt") return { lage: LAGE, hoppade, stopp: stopp.slice(0, 20), antalStopp: stopp.length, kategorier: trad.length, produkter: produkt.size, planerade: PLAN.map((k) => k.slug + " " + k.produkter.length) };

  // Skrivningen.
  const ut = [];
  for (const k of PLAN) {
    const category = { name: k.namn, slug: k.slug, description: k.beskrivning, visible: true, parentCategory: { id: k.foralderId } };
    const d = await post("/categories/v1/categories", { category, treeReference: TRAD });
    const id = d.category && d.category.id;
    if (!id) { ut.push({ slug: k.slug, fel: "inget id i svaret" }); break; }
    const utfall = { totalSuccesses: 0, totalFailures: 0, undetailedFailures: 0 };
    for (let i = 0; i < k.produkter.length; i += 100) {
      const items = k.produkter.slice(i, i + 100).map((pid) => ({ catalogItemId: pid, appId: STORES }));
      const b = await post("/categories/v1/bulk/categories/" + id + "/add-items", { items, treeReference: TRAD });
      for (const f of Object.keys(utfall)) utfall[f] += Number((b.bulkActionMetadata || {})[f] || 0);
    }
    ut.push({ slug: k.slug, wixSlug: d.category.slug, id, utfall });
  }
  return { lage: LAGE, ut, hoppade };
}
"""


def fnv(s: str) -> int:
    """Samma FNV-1a som i koden ovan."""
    h = 0x811C9DC5
    for c in s:
        h = ((h ^ ord(c)) * 0x01000193) & 0xFFFFFFFF
    return h


def main() -> None:
    lage = sys.argv[1] if len(sys.argv) > 1 else ""
    if lage not in ("torrt", "skarpt", "las"):
        sys.exit(__doc__)
    utan = "--utan-dieselvarmare" in sys.argv
    korta = "--korta" in sys.argv
    hoppa = "--hoppa-dolda" in sys.argv
    if hoppa and not korta:
        sys.exit("--hoppa-dolda kräver --korta")
    k = json.loads((RUNDA / "koppling.json").read_text(encoding="utf-8"))
    plan = [
        {
            "slug": c["slug"],
            "namn": c["namn"],
            "foralder": c["foralder"],
            "foralderId": k["foraldrar"][c["foralder"]],
            "beskrivning": c["beskrivning"],
            "namnvakt": c["namnvakt"],
            "produkter": "".join(p["id"][:8] for p in c["produkter"]) if korta else [p["id"] for p in c["produkter"]],
        }
        for c in k["kategorier"]
        if not (utan and c["slug"] == "dieselvarmare")
    ]
    summa = k["kontrollsumma_utan_dieselvarmare" if utan else "kontrollsumma"]
    if hoppa:
        summa = fnv("|".join(p["slug"] + ":" + ",".join(sorted(p["produkter"][i : i + 8] for i in range(0, len(p["produkter"]), 8))) for p in plan))
    print(
        JS.replace("__PLAN__", json.dumps(plan, ensure_ascii=False))
        .replace("__KORTA__", "true" if korta else "false")
        .replace("__HOPPA__", "true" if hoppa else "false")
        .replace("__SUMMA__", str(summa))
        .replace("__LAGE__", lage)
    )


if __name__ == "__main__":
    main()
