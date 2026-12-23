// Ångerblanketten att hämta och skriva ut, samma fil som i orderbekräftelsen.
import { angerblankettPdf } from "@/lib/villkorsbilagor";

export const dynamic = "force-static";

export async function GET() {
  return new Response(Buffer.from(await angerblankettPdf()), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="Angerblankett-Fyndplats.pdf"',
      "X-Robots-Tag": "noindex",
    },
  });
}
