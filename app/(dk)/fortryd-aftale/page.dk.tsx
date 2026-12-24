import { Fortryd } from "../../../components/dk/fortryd";
import { Side, tekstMeta } from "../../../components/dk/side";
import { bolag } from "../../../lib/dk/butik";
import { hamtaInstallningar } from "../../../lib/dk/data";
import { returOpsummering } from "../../../lib/dk/retur";

export const generateMetadata = tekstMeta("/fortryd-aftale", "Fortryd aftale", "Fortryd dit køb hos Fyndplats her på siden. Du får straks en kvittering på e-mail med dato og tidspunkt.");

export default async function Side_({ searchParams }: { searchParams: Promise<{ ordre?: string | string[] }> }) {
  const [{ ordre }, { returdage }] = await Promise.all([searchParams, hamtaInstallningar()]);
  return (
    <Side titel="Fortryd aftale" led="Skriv dine oplysninger, og bekræft bagefter. Du skal ikke give en grund, og du får straks en kvittering på e-mail.">
      <Fortryd ordre={typeof ordre === "string" ? ordre.slice(0, 40) : ""} mejl={bolag().mejl} />
      <h2>Godt at vide</h2>
      <p>{returOpsummering(returdage)} Du kan også fortryde, før varen er kommet. Så annullerer vi ordren, og du skal ikke sende noget.</p>
      <p>
        Er varen skadet eller forkert, så skriv til os i stedet. Det er en reklamation, og så betaler vi fragten. Læs mere om <a href="/returnering">fortrydelse og returnering</a> og om <a href="/reklamation">reklamation</a>.
      </p>
    </Side>
  );
}
