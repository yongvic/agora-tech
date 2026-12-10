import Link from "next/link";
import { Logo } from "@/components/ui";

export default function Introuvable() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-16">
      <Logo />
      <p className="etiquette mt-10">Erreur 404</p>
      <h1 className="titre mt-2 text-5xl">
        Page <em>introuvable</em>
      </h1>
      <p className="mt-3 text-encre-2">Cette page n&apos;existe pas, ou elle n&apos;est pas (ou plus) publique.</p>
      <Link href="/" className="mt-8 inline-flex min-h-12 w-fit items-center rounded-full bg-laterite px-5 font-bold text-white">
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
