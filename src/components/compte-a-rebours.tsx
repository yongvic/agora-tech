"use client";

import { useEffect, useState } from "react";

// « Dans 2 j 4 h 12 min » : calculé dans le navigateur, mis à jour chaque minute (rien côté serveur).
export function dureeRestante(ms: number) {
  if (ms <= 0) return null;
  const minutes = Math.ceil(ms / 60_000);
  const j = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  if (j >= 2) return `${j} jours${h ? ` ${h} h` : ""}`;
  return [j && `${j} j`, h && `${h} h`, (j < 1 || m) && `${m} min`].filter(Boolean).join(" ");
}

export function CompteARebours({ debut, fin }: { debut: string; fin: string }) {
  const [maintenant, setMaintenant] = useState<number | null>(null);
  useEffect(() => {
    const maj = () => setMaintenant(Date.now());
    maj();
    const id = setInterval(maj, 60_000);
    return () => clearInterval(id);
  }, []);
  if (maintenant === null) return null;
  const d = new Date(debut).getTime();
  const f = new Date(fin).getTime();
  if (maintenant >= f) return null;
  const enCours = maintenant >= d;
  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-sur-bloc/15 px-3 py-1 font-mono text-xs font-semibold uppercase">
      <span aria-hidden className={`h-2 w-2 rounded-full ${enCours ? "animate-pulse bg-succes" : "bg-laterite"}`} />
      {enCours ? "En ce moment" : `Dans ${dureeRestante(d - maintenant)}`}
    </p>
  );
}
