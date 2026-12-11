import type { Metadata } from "next";
import Link from "next/link";
import { GrilleCommunautes } from "@/components/communautes";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte } from "@/components/ui";
import { listerCommunautesPubliques } from "@/lib/communautes";

export const metadata: Metadata = {
  title: "Communautés",
  description: "Les communautés tech de Lomé partenaires de l'Institut français du Togo.",
};

// P-03 Annuaire des communautés (données en cache, mises à jour à chaque validation).
export default async function AnnuaireCommunautes() {
  const communautes = await listerCommunautesPubliques();
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-10">
        <p className="etiquette">{communautes.length} communauté{communautes.length > 1 ? "s" : ""}</p>
        <h1 className="titre mt-2 text-4xl sm:text-5xl">
          Les communautés <em>tech</em> de Lomé
        </h1>
        <div className="mt-8">
          {communautes.length > 0 ? (
            <GrilleCommunautes communautes={communautes} />
          ) : (
            <Carte className="p-6">
              <p className="text-encre-2">Aucune communauté pour l&apos;instant.</p>
            </Carte>
          )}
        </div>
        <Carte className="mt-10 flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <p className="etiquette">Votre communauté n&apos;y est pas ?</p>
            <p className="mt-1 text-sm text-encre-2">Envoyez sa candidature, l&apos;IFT l&apos;examinera.</p>
          </div>
          <Link href="/#inscrire-communaute" className="inline-flex min-h-12 items-center rounded-full bg-laterite px-5 font-bold text-white">
            Inscrire ma communauté
          </Link>
        </Carte>
      </main>
      <PiedDePage />
    </>
  );
}
