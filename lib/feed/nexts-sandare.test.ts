// Läser flödessvaren genom Nexts egen sändare, som de går ut på nätet.
//
// ☠️ MÄTT 2026-12-31: Next 16.4.5 och senare tar bort Content-Encoding ur en
// rutts svar men skickar kroppen som den är (FORBIDDEN_HEADERS i
// next/dist/server/send-response.js). Ett svar vi packat själva kom därför
// fram som en gzip-fil utan märkning, och CDN:en packade den en gång till.
// Proven på Response-objektet var gröna hela tiden. Därför läses svaret här
// efter sändaren, med det rubrikerna säger och inget annat.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createServer, get, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { createRequire } from "node:module";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { flodessvar, flodessvarUrKopia, gzipFlode, huvudsvar } from "./prisjakt-svar.ts";

const krav = createRequire(import.meta.url);
const { sendResponse } = krav("next/dist/server/send-response.js");
const { NodeNextRequest, NodeNextResponse } = krav("next/dist/server/base-http/node.js");

const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss>${"<item>Sängbord å ä ö – 499 kr</item>\n".repeat(20_000)}</rss>`;
const nu = Date.parse("2026-12-31T05:00:00Z");
const kopia = { gz: gzipFlode(xml), byggd: nu - 30 * 60_000, xmlByte: Buffer.byteLength(xml) };
const anrop = (ae?: string) =>
  new Request("https://www.fyndplats.se/feed/google.xml", ae === undefined ? {} : { headers: { "accept-encoding": ae } });

/** Det läsaren får: rubrikerna och kroppen, packad så som den kom. */
async function genomNext(svar: Response, metod = "GET"): Promise<{ huvuden: IncomingHttpHeaders; kropp: Buffer }> {
  const server = createServer((req, res) => void sendResponse(new NodeNextRequest(req), new NodeNextResponse(res), svar));
  await new Promise<void>((klar) => server.listen(0, "127.0.0.1", klar));
  try {
    return await new Promise((klar, fel) => {
      get({ port: (server.address() as AddressInfo).port, method: metod, headers: { "accept-encoding": "gzip" } }, (res) => {
        const delar: Buffer[] = [];
        res.on("data", (d: Buffer) => delar.push(d)).on("end", () => klar({ huvuden: res.headers, kropp: Buffer.concat(delar) })).on("error", fel);
      }).on("error", fel);
    });
  } finally {
    server.close();
  }
}

/** Packar upp en gång, om rubriken säger att kroppen är packad. Som en vanlig läsare. */
function uppackad({ huvuden, kropp }: { huvuden: IncomingHttpHeaders; kropp: Buffer }): string {
  const packning = huvuden["content-encoding"];
  if (packning === "gzip") return gunzipSync(kropp).toString("utf8");
  if (packning === "br") return brotliDecompressSync(kropp).toString("utf8");
  assert.equal(packning, undefined, "en packning provet inte känner");
  return kropp.toString("utf8");
}

describe("☠️ flödena går att läsa när Next har skickat dem", () => {
  const svaren: [string, (ae?: string) => Response][] = [
    ["nybyggt flöde", (ae) => flodessvar(xml, anrop(ae))],
    ["flödet ur den sparade kopian", () => flodessvarUrKopia(kopia, { nu })],
  ];
  for (const [namn, svar] of svaren) {
    for (const ae of ["gzip", "gzip,deflate", "gzip, deflate, br", "identity", undefined]) {
      it(`${namn}, läsaren tar emot ${ae ?? "vad som helst"}`, async () => {
        const ut = await genomNext(svar(ae));
        assert.ok(uppackad(ut).startsWith("<?xml"), `kroppen börjar med ${ut.kropp.subarray(0, 4).toString("hex")}, inte med <?xml`);
        assert.equal(uppackad(ut), xml);
        assert.equal(ut.huvuden["content-type"], "application/xml; charset=utf-8");
      });
    }
  }

  it("HEAD lovar ingen packning och ingen längd: CDN:en väljer packningen åt varje läsare", async () => {
    const svar = huvudsvar({ kopia: { byggd: nu, gzByte: kopia.gz.byteLength, xmlByte: kopia.xmlByte } });
    assert.equal(svar.headers.get("content-encoding"), null);
    assert.equal(svar.headers.get("content-length"), null);
    const { huvuden, kropp } = await genomNext(svar, "HEAD");
    assert.equal(kropp.byteLength, 0);
    assert.equal(huvuden["last-modified"], new Date(nu).toUTCString());
  });
});
