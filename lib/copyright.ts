// Årtalet efter © i sidfoten (components/site.tsx) och i kassan (app/kassa/kassa-ram.tsx).
// Räknas ut i svensk tid: "2021–2026" stod inskrivet för hand på båda ställena till
// 2026-12-31 och hade blivit fel vid tolvslaget.
//
// Raderna bär suppressHydrationWarning: en sida som skrevs före tolvslaget och öppnas
// efter det får ha kvar serverns årtal tills den skrivs om (högst ett dygn).

const AR = new Intl.DateTimeFormat("sv-SE", { year: "numeric", timeZone: "Europe/Stockholm" });

export const copyrightAr = (nu: Date = new Date()): string => `2021–${AR.format(nu)}`;
