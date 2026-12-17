const JOUR = 86_400_000;

export function repereAgenda(debut: Date, maintenant: number) {
  const ecart = Math.floor(debut.getTime() / JOUR) - Math.floor(maintenant / JOUR);
  const jour = new Date(maintenant).getUTCDay();
  const samedi = jour === 0 ? -1 : 6 - jour;
  if (ecart === 0) return "Aujourd’hui";
  if (ecart > 0 && ecart >= samedi && ecart <= samedi + 1) return "Ce week-end";
  if (ecart === 1) return "Demain";
  return null;
}

export function etatPlaces(capacite: number, inscrits: number) {
  const valides = Number.isFinite(capacite) && capacite > 0 && Number.isFinite(inscrits);
  const compte = valides ? Math.max(0, Math.min(capacite, inscrits)) : 0;
  const restantes = valides ? capacite - compte : 0;
  return {
    valides, compte, restantes,
    pourcentage: valides ? Math.round((compte / capacite) * 100) : 0,
    statut: !valides ? "inconnu" : restantes === 0 ? "complet" : restantes <= 5 ? "limite" : "ouvert",
  } as const;
}
