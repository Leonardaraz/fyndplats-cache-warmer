// Säsongskategorin när allt är slutsålt, t.ex. halloweendekoration i januari.
//
// Sidan svarar 200 året runt så att den behåller sin plats i Google (medSasong i
// lib/category-filter.ts). Rutnätets tomma läge säger "Inga produkter matchade
// dina filter", vilket vore fel här: kunden har inte valt några filter. I stället
// står varorna kvar med märket Slutsåld. På varans egen sida finns formuläret
// som mejlar när den är tillbaka (components/restock-form.tsx).
import { ProductCard } from "./productcard";
import { kategoriIMening } from "../lib/kategori-i-mening";
import { forClient, type Product } from "../lib/products";

/** Så många kort. Resten står i listan "Slut i lager just nu" under dem. */
const KORT = 24;

export function Sasongsslut({ namn, products }: { namn: string; products: Product[] }) {
  return (
    <>
      <p className="sasongsslut">
        Allt inom {kategoriIMening(namn)} är slutsålt just nu. Öppna en vara och lämna din mejladress, så säger vi
        till när den är tillbaka i lager.
      </p>
      <div className="prodgrid listgrid shoplista">
        {forClient(products.slice(0, KORT)).map((p, i) => (
          <ProductCard p={p} key={p.slug} priority={i < 2} tvaKolumner />
        ))}
      </div>
    </>
  );
}
