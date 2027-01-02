import { cookies } from "next/headers";
import { SESSION_KAKA, TECKEN_KAKA } from "../../../../../lib/medlem/session";

export async function POST(): Promise<Response> {
  const kager = await cookies();
  kager.delete(SESSION_KAKA);
  kager.delete(TECKEN_KAKA);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
