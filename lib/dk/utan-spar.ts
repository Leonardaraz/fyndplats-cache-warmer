// Läser mitt i en sidas bygge utan att läsningen sätter sidans tid eller märken.
//
// ☠️ En vanlig läsning utan cache gör sidan dynamisk mitt i bygget, och Next svarar 500. En
// sparad läsning för över sin tid och sina märken till sidan (se spejl.ts). Här sparas bara
// ett `true` under en nyckel som aldrig återkommer, och sidans dygn står kvar.

import { randomUUID } from "node:crypto";
import { unstable_cache } from "next/cache";

const DYGN = 86_400;

export async function utanSpar<T>(las: () => Promise<T>): Promise<T> {
  let ut: { v: T } | undefined;
  await unstable_cache(async () => ((ut = { v: await las() }), true), ["dk", randomUUID()], { revalidate: DYGN })();
  return ut!.v;
}
