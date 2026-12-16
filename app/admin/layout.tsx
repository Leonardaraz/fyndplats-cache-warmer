// Adminens ram (2026-12-15): toppraden med menyn och stilmallen, gemensam för
// alla sidor under /admin. Undersidorna ritar sitt eget innehåll under raden.

import type { ReactNode } from "react";
import { AdminNav } from "./admin-nav";
import "./admin.css";

export const metadata = {
  title: "Fyndplats admin",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="adm">
      <header className="adm-top">
        <div className="adm-top__inner">
          <a className="adm-brand" href="/admin">
            Fyndplats<span>admin</span>
          </a>
          <AdminNav />
        </div>
      </header>
      {children}
    </div>
  );
}
