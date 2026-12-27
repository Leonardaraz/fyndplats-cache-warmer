"use client";

// Adminens meny (2026-12-15). En klientkomponent bara för att markera sidan
// man står på. Länkarna är vanliga <a>: undersidorna är server-renderade och
// ska läsas färskt varje gång.

import { usePathname } from "next/navigation";

export const MENY: readonly { href: string; text: string }[] = [
  { href: "/admin", text: "Översikt" },
  { href: "/admin/queue", text: "Granskningskö" },
  { href: "/admin/sync-alerts", text: "Sync-larm" },
  { href: "/admin/medlemmar", text: "Medlemmar" },
  { href: "/admin/reviews", text: "Recensioner" },
  { href: "/admin/source-lookup", text: "Hitta källan" },
  { href: "/admin#verktyg", text: "Alla verktyg" },
];

/** Översikten bara på exakt /admin, de andra på sin egen sökväg och allt under den. */
export function arAktiv(href: string, sokvag: string): boolean {
  if (href.includes("#")) return false;
  if (href === "/admin") return sokvag === "/admin";
  return sokvag === href || sokvag.startsWith(`${href}/`);
}

export function AdminNav() {
  const sokvag = usePathname() ?? "";
  return (
    <nav className="adm-nav" aria-label="Adminens meny">
      {MENY.map((m) => (
        <a key={m.href} href={m.href} aria-current={arAktiv(m.href, sokvag) ? "page" : undefined}>
          {m.text}
        </a>
      ))}
    </nav>
  );
}
