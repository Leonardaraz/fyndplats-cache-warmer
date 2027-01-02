// En gång i timmen (vercel.json): mejlar kunder som väntar på en vara som finns igen, och
// påminner den som sagt ja i nyhetsbrevet om en kvarlämnad varukorg. Finns bara i det
// danska bygget.
import { sendBeskeder } from "../../../../../lib/dk/besked";
import { beskeddeps } from "../../../../../lib/dk/besked-deps";
import { hamtaInstallningar } from "../../../../../lib/dk/data";
import { sendPaamindelser } from "../../../../../lib/dk/kurvhusk";
import { tillatelser } from "../../../../../lib/dk/lage";
import { ryd } from "../../../../../lib/dk/nyhedsbrev";
import { huskedeps, nyhedsdeps } from "../../../../../lib/dk/nyhedsbrev-deps";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request): Promise<Response> {
  const hemlighed = process.env.CRON_SECRET;
  if (!hemlighed || req.headers.get("authorization") !== `Bearer ${hemlighed}`) return Response.json({ ok: false }, { status: 401 });
  const { kop } = tillatelser((await hamtaInstallningar()).lage);
  const ud: Record<string, unknown> = {};
  let fejl = 0;
  // Var sak för sig: faller den ena går den andra ändå.
  for (const [navn, f] of [
    ...(kop ? [["beskeder", () => sendBeskeder(beskeddeps())] as const] : []),
    ["kurve", () => sendPaamindelser(huskedeps, kop)],
    ["ryddet", () => ryd(nyhedsdeps)],
  ] as const)
    try {
      const r = await f();
      ud[navn] = r;
      if (typeof r === "object") fejl += r.fejl;
    } catch (e) {
      fejl++;
      console.error(`[dk-besked] ${navn} föll:`, e instanceof Error ? e.message.slice(0, 300) : e);
    }
  return Response.json({ ok: fejl === 0, ...ud }, { status: fejl ? 500 : 200 });
}
