"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Lien de navigation qui se met en valeur quand on est sur sa page.
export function LienActif({ href, exact = false, children }: { href: string; exact?: boolean; children: ReactNode }) {
  const chemin = usePathname();
  const actif = exact ? chemin === href : chemin === href || chemin.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      className={`flex min-h-11 items-center gap-2 rounded-xl px-2.5 text-sm font-semibold ${actif ? "bg-sur-bloc/10" : "text-sur-bloc/70 hover:text-sur-bloc"}`}
    >
      {children}
    </Link>
  );
}
