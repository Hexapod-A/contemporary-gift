"use client";

import { usePathname } from "next/navigation";

// The shop's header, footer, mobile bar and chat bubble, everywhere except the admin panel.
export default function SiteChrome({ header, footer, children }: { header: React.ReactNode; footer: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname() ?? "";
  if (path === "/admin" || path.startsWith("/admin/")) return <>{children}</>;
  return (
    <>
      {header}
      <main id="main">{children}</main>
      {footer}
    </>
  );
}
