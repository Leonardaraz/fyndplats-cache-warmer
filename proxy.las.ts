// Inloggningen framför den danska butiken i läget stängd.
//
// Filen är med i bygget bara när BUTIK_LOSEN är satt (lib/dk/bygge.ts). Ta bort den
// variabeln när butiken har öppnat, så slipper varje sida gå genom den här spärren.
//
// Stripes webhook och jobben har egna nycklar och släpps förbi.
import { NextResponse, type NextRequest } from "next/server";
import { farskaInstallningar } from "./lib/dk/data";
import { rattLosen } from "./lib/dk/las";

export async function proxy(req: NextRequest) {
  // ☠️ Går läget inte att läsa är butiken stängd.
  const lage = await farskaInstallningar().then((i) => i.lage, () => "stangd");
  if (lage !== "stangd" || rattLosen(req.headers.get("authorization"), process.env.BUTIK_LOSEN ?? "")) return NextResponse.next();
  return new NextResponse("Butikken er ikke åben endnu.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Fyndplats", charset="UTF-8"', "X-Robots-Tag": "noindex, nofollow", "Content-Type": "text/plain; charset=utf-8" },
  });
}

export const config = { matcher: ["/((?!_next/|api/stripe/webhook$|api/cron/).*)"] };
