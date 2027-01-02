// En rad i varusidans flikar som bara är fet text är en liten rubrik: frågorna under "Vanliga
// frågor" och "Säkerhetsinformation". Med samma luft åt båda hållen gick det inte att se vilket
// svar som hörde till vilken fråga (granskningen 2027-01-01). Avståndet står i globals.css.
const BARA_FET = /<p>(\s*(?:<strong>[^<]+<\/strong>|<b>[^<]+<\/b>|<span style="font-weight:\s*(?:700|bold);?">[^<]+<\/span>)\s*)<\/p>/g;

export const flikRubriker = (html: string): string => html.replace(BARA_FET, '<p class="flik-rubrik">$1</p>');
