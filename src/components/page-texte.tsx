import type { ReactNode } from "react";
import { EntetePublic, PiedDePage } from "@/components/entete-public";

// Gabarit des pages de texte (confidentialité, conditions d'utilisation).
export function PageTexte({ surtitre, titre, majLe, children }: { surtitre: string; titre: ReactNode; majLe: string; children: ReactNode }) {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:py-14">
        <p className="etiquette">{surtitre}</p>
        <h1 className="titre mt-2 text-4xl sm:text-5xl">{titre}</h1>
        <p className="mt-2 font-mono text-xs text-encre-2">Mise à jour : {majLe}</p>
        <div className="texte-long mt-8 grid gap-6 text-[15px] leading-relaxed [&_h2]:mb-2 [&_h2]:font-titre [&_h2]:text-xl [&_h2]:font-extrabold [&_h2]:uppercase [&_li]:ml-5 [&_li]:list-disc [&_ul]:grid [&_ul]:gap-1.5">
          {children}
        </div>
      </main>
      <PiedDePage />
    </>
  );
}
