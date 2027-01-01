// Kuben till bilderna som ritas med next/og: delningsbilden och loggan i mejlen.
//
// Ytfärgerna är pixel-samplade mellantoner ur faviconen (app/icon.png), så att bilderna
// matchar sidhuvudet, fliken och Google. Flata fyllningar, inte gradient: bildritarens
// stöd för SVG-gradienter är opålitligt, och i de här storlekarna syns ingen skillnad.

export function BildKub({ storlek }: { storlek: number }) {
  return (
    <svg width={storlek} height={storlek} viewBox="0 0 24 24">
      <polygon points="12,1 21.6,6.5 12,12.1 2.4,6.5" fill="#FF8D30" />
      <polygon points="2.4,6.5 12,12.1 12,23 2.4,17.3" fill="#FF3D0C" />
      <polygon points="21.6,6.5 12,12.1 12,23 21.6,17.3" fill="#FF7A26" />
    </svg>
  );
}
