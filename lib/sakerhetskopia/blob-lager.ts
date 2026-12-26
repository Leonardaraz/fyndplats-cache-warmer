// Kopiorna i Vercels lagring (Blob): ett privat lager, skilt från Wix.
//
// Anropen görs med fetch i stället för paketet @vercel/blob. Det drog 2026-12-26
// med sig 24 andra paket för fyra anrop, och mejlen gör redan likadant
// (lib/email/resend.ts). Rubrikerna är paketets egna (version 3.0.1).

import { type Kopiafil, type Kopialager, tolkaFilnamn } from "./kopia";

const API = "https://vercel.com/api/blob";
const API_VERSION = "13";

/** Dygnen en kopia finns kvar. Lagret raderar den själv. */
export const DYGN_KVAR = 30;

export interface Blobnyckel {
  token: string;
  /** Lagrets id utan "store_". */
  lager: string;
}

/**
 * Lagrets nyckel, eller null när inget lager är kopplat till motorn. Vercel ger
 * antingen en fast nyckel i miljön eller en kort i varje anrop (`x-vercel-oidc-token`).
 */
export function blobNyckel(oidc: string | null, env: Record<string, string | undefined> = process.env): Blobnyckel | null {
  const fast = env.BLOB_READ_WRITE_TOKEN;
  if (fast) return { token: fast, lager: fast.split("_")[3] ?? "" };
  if (oidc && env.BLOB_STORE_ID) return { token: oidc, lager: env.BLOB_STORE_ID.replace(/^store_/, "") };
  return null;
}

export class BlobKopialager implements Kopialager {
  constructor(
    private readonly nyckel: Blobnyckel,
    private readonly hamta: typeof fetch = fetch,
  ) {}

  private async anrop(vad: string, url: string, init: RequestInit = {}): Promise<Response> {
    const svar = await this.hamta(url, {
      ...init,
      headers: {
        authorization: `Bearer ${this.nyckel.token}`,
        "x-api-version": API_VERSION,
        "x-vercel-blob-store-id": this.nyckel.lager,
        ...init.headers,
      },
    });
    // Bara koden: svarets text kan eka det vi skickade.
    if (!svar.ok) throw new Error(`lagret svarade ${svar.status} på att ${vad}`);
    return svar;
  }

  async lista(): Promise<Kopiafil[]> {
    const svar = await this.anrop("lista kopiorna", `${API}?prefix=varor/&limit=1000`);
    const { blobs } = (await svar.json()) as { blobs: Array<{ pathname: string; size: number }> };
    return blobs
      .flatMap((b) => {
        const t = tolkaFilnamn(b.pathname);
        return t ? [{ namn: b.pathname, ...t, bytes: b.size }] : [];
      })
      .sort((a, b) => (a.taget < b.taget ? 1 : -1));
  }

  async spara(namn: string, gz: Uint8Array): Promise<void> {
    await this.anrop("spara kopian", `${API}/?pathname=${encodeURIComponent(namn)}`, {
      method: "PUT",
      body: Buffer.from(gz),
      headers: {
        "x-vercel-blob-access": "private",
        "x-content-type": "application/gzip",
        "x-ttl-days": String(DYGN_KVAR),
      },
    });
  }

  async las(namn: string): Promise<Uint8Array> {
    const svar = await this.anrop("läsa kopian", `https://${this.nyckel.lager}.private.blob.vercel-storage.com/${namn}?cache=0`);
    return new Uint8Array(await svar.arrayBuffer());
  }

  async radera(namn: string): Promise<void> {
    await this.anrop("radera en trasig kopia", `${API}/delete`, {
      method: "POST",
      body: JSON.stringify({ urls: [namn] }),
      headers: { "content-type": "application/json" },
    });
  }
}
