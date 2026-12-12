import Link from "next/link";
import { Monogramme } from "@/components/ui";
import { initiales } from "@/lib/communautes";

type CommunauteCarte = { slug: string; nom: string; description: string; themes: string[]; logo?: string | null };

export function CarteCommunaute({ c }: { c: CommunauteCarte }) {
  return (
    <Link
      href={`/communautes/${c.slug}`}
      className="group grid grid-cols-[48px_1fr] gap-3.5 rounded-carte bg-surface p-4 shadow-carte transition-transform hover:-translate-y-0.5"
    >
      <Monogramme texte={initiales(c.nom)} logo={c.logo} />
      <div className="min-w-0">
        <h3 className="font-titre text-lg font-bold uppercase leading-tight group-hover:text-lien">{c.nom}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-encre-2">{c.description}</p>
        <p className="etiquette mt-2">{c.themes.join(" · ")}</p>
      </div>
    </Link>
  );
}

export function GrilleCommunautes({ communautes }: { communautes: CommunauteCarte[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {communautes.map((c) => (
        <CarteCommunaute key={c.slug} c={c} />
      ))}
    </div>
  );
}
