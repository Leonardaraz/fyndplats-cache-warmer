import Link from "next/link";

export const metadata = { title: "Siden findes ikke" };

export default function Ikkefundet() {
  return (
    <section className="sec">
      <div className="container dk-smal">
        <h1 className="dk-h1">Siden findes ikke</h1>
        <p>Adressen er forkert, eller varen er taget af siden. Brug søgefeltet, eller gå til forsiden.</p>
        <p className="dk-knap">
          <Link className="btn btn-primary" href="/">
            Til forsiden
          </Link>
        </p>
      </div>
    </section>
  );
}
