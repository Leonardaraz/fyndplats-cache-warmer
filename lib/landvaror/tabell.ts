// Den svenska textens tabell och säkerhetsrader, rad för rad.

export function rens(h: string): string {
  return h.replace(/<br\s*\/?>/g, "\n").replace(/<\/(p|li|h2|h3)>/g, "\n").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;|\u00a0/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&(\w)(uml|ring|acute);/g, "$1").replace(/[ \t]+/g, " ").trim();
}

function delar(h: string, niva?: string): [string | null, string][] {
  const n = niva || "2";
  const ut: [string | null, string][] = [];
  const b = h.split(new RegExp("<h[" + n + "][^>]*>([\\s\\S]*?)<\\/h[" + n + "]>"));
  if (b[0].trim())
    ut.push([null, b[0]]);
  for (let i = 1; i < b.length; i += 2)
    ut.push([rens(b[i]), b[i + 1]]);
  return ut;
}

function radDelar(l: string): string[] {
  const ut: string[] = [];
  for (const d of l.split(/(?<=[.!?])\s+(?=[A-ZÅÄÖ])/)) {
    const s = d.trim();
    if (!s || s.includes("\u0001"))
      continue;
    if (!ut.length || /^[^.:]{1,60}:\s/.test(s))
      ut.push(s);
    else
      ut[ut.length - 1] += " " + s;
  }
  return ut;
}

export function tabell(h: string): [string, string][] {
  const las = (niva: string): [string, string][] => {
    const ut: [string, string][] = [];
    for (const [r, x] of delar(h, niva)) {
      if (!r || !/specifikation|teknisk/i.test(r))
        continue;
      if (/<tr/.test(x)) {
        for (const tr of x.match(/<tr[\s\S]*?<\/tr>/g) || []) {
          const c = (tr.match(/<t[dh][\s\S]*?<\/t[dh]>/g) || []).map((y) => rens(y).replace(/\n+/g, ", "));
          if (c.length >= 2 && !/^(egenskap|specifikation)$/i.test(c[0]))
            ut.push([c[0].replace(/:$/, ""), c.slice(1).join(", ")]);
        }
      }
      else
        for (const l of rens(x.replace(/<a\s[\s\S]*?<\/a>/g, "\u0001")).split("\n"))
          for (const s of radDelar(l)) {
            const i = s.indexOf(":");
            if (i > 0)
              ut.push([s.slice(0, i).trim(), s.slice(i + 1).trim().replace(/([^.])\.$/, "$1")]);
            else
              ut.push(["", s]);
          }
    }
    return ut;
  };
  const t = las("2");
  if (t.length > 2)
    return t;
  const u = las("23");
  return u.length > t.length ? u : t;
}

export function sakerhet(h: string): string[] {
  const ut: string[] = [];
  for (const [r, x] of delar(h))
    if (r && /säkerhet/i.test(r))
      for (const l of rens(x).split("\n"))
        if (l.trim())
          ut.push(l.trim());
  return ut;
}
