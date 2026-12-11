import Link from "next/link";
import { Logo } from "@/components/ui";

// Page introuvable : trois sorties utiles plutôt qu'une seule, selon ce qu'on cherchait.
export default function Introuvable() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-16">
      <Logo />
      <p className="etiquette mt-10">Page introuvable</p>
      <h1 className="titre mt-2 text-5xl">
        Rien <em>ici</em>
      </h1>
      <p className="mt-3 text-encre-2">
        Cette page n&apos;existe pas, ou elle n&apos;est plus publique (événement annulé, communauté retirée). Le lien a peut-être été
        mal copié.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/agenda" className="inline-flex min-h-12 items-center rounded-full bg-laterite px-5 font-bold text-white">
          Voir l&apos;agenda
        </Link>
        <Link href="/recherche" className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-trait px-5 font-bold">
          Chercher
        </Link>
        <Link href="/" className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-trait px-5 font-bold">
          Accueil
        </Link>
      </div>
    </main>
  );
}
