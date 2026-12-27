// Sökrutans reserv: samma svar som webbläsaren räknar själv, för den som inte fick
// sökfilen (components/dk/soegning.ts).
import { hamtaKatalog } from "../../../../lib/dk/data";
import { forslagFor, vareUr } from "../../../../lib/dk/soegesvar";

export async function GET(req: Request): Promise<Response> {
  const p = new URL(req.url).searchParams;
  const max = Math.min(Math.max(Number(p.get("max")) || 6, 1), 12);
  const butik = await hamtaKatalog();
  const svar = forslagFor({ index: butik.index, vare: vareUr(butik) }, (p.get("q") ?? "").trimStart().slice(0, 120), max);
  return Response.json(svar, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
