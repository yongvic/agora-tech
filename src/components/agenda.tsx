import { io } from "next/cache";
import { ListeEvenements } from "@/components/evenements";
import { Carte } from "@/components/ui";
import { evenementsAVenir } from "@/lib/evenements";

// Événements à venir (lecture en cache par heure ; l'heure courante est lue à chaque requête).
export async function ProchainsEvenements({ limite, vide }: { limite: number; vide: string }) {
  await io();
  const maintenant = new Date();
  maintenant.setUTCMinutes(0, 0, 0);
  const evenements = await evenementsAVenir(maintenant.toISOString(), limite);
  if (evenements.length === 0) {
    return (
      <Carte className="p-6">
        <p className="etiquette">Bientôt</p>
        <p className="mt-2 text-encre-2">{vide}</p>
      </Carte>
    );
  }
  return <ListeEvenements evenements={evenements} />;
}
