import { io } from "next/cache";
import Link from "next/link";
import { Carte } from "@/components/ui";
import { filActivite } from "@/lib/animation";
import { maintenantMs } from "@/lib/evenements";

const ilYa = (d: Date, maintenant: number) => {
  const jours = Math.floor((maintenant - d.getTime()) / 86_400_000);
  return jours <= 0 ? "aujourd'hui" : jours === 1 ? "hier" : `il y a ${jours} jours`;
};

// Fil d'activité de l'accueil : rien ne s'affiche tant qu'il n'y a rien de récent.
export async function FilActivite() {
  const fil = await filActivite();
  if (fil.length === 0) return null;
  await io(); // « il y a 2 jours » dépend de l'heure de la requête
  const maintenant = maintenantMs();
  return (
    <section aria-labelledby="titre-fil" className="mt-10">
      <h2 id="titre-fil" className="titre text-2xl">
        Ça <em>bouge</em>
      </h2>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {fil.map((a) => (
          <li key={`${a.lien}-${a.texte}`}>
            <Link href={a.lien} className="flex items-baseline justify-between gap-3 rounded-xl bg-surface px-4 py-3 text-sm shadow-carte hover:ring-2 hover:ring-laterite/40">
              <span>{a.texte}</span>
              <span className="shrink-0 font-mono text-[11px] text-encre-2">{ilYa(a.quand, maintenant)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Badge = { cle: string; nom: string; description: string; cible: number; valeur: number; obtenu: boolean };

export function Badges({ badges }: { badges: Badge[] }) {
  return (
    <Carte className="p-5">
      <h3 className="titre text-lg">
        Mes <em>badges</em>
      </h3>
      <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {badges.map((b) => (
          <li key={b.cle} title={b.description} className={`rounded-xl border-[1.5px] p-3 ${b.obtenu ? "border-laterite bg-laterite-doux" : "border-trait opacity-70"}`}>
            <b className="block font-titre text-lg uppercase">{b.nom}</b>
            <span className="text-xs text-encre-2">{b.description}</span>
            {!b.obtenu && (
              <span className="mt-2 block h-1.5 rounded-full bg-trait/60">
                <span className="block h-full rounded-full bg-laterite" style={{ width: `${Math.min(100, (b.valeur / b.cible) * 100)}%` }} />
              </span>
            )}
            <span className="mt-1 block font-mono text-[10.5px]">{b.obtenu ? "Obtenu" : `${b.valeur} / ${b.cible}`}</span>
          </li>
        ))}
      </ul>
    </Carte>
  );
}
