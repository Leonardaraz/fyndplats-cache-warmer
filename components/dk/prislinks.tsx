// Genveje til en kategoris varer under et beløb.
import Link from "next/link";
import type { Kategorirad } from "../../lib/dk/katalog";
import { kr } from "../../lib/dk/pris";
import { stiAf } from "../../lib/dk/prissider";

export function Prislinks({ kategori, graenser }: { kategori: Pick<Kategorirad, "_id" | "namn">; graenser: number[] }) {
  if (graenser.length === 0) return null;
  return (
    <nav className="dk-prislinks" aria-label={`${kategori.namn} efter pris`}>
      <span>{kategori.namn} efter pris</span>
      {graenser.map((g) => (
        <Link key={g} prefetch={false} href={`/kategori/${kategori._id}/${stiAf(g)}`}>
          Under {kr(g)}
        </Link>
      ))}
    </nav>
  );
}
