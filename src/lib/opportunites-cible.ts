// Ciblage des opportunités (série 17) : règles pures, testées à part.
// Une opportunité sans cible s'adresse à tout le monde ; une cible restreint, elle n'exclut jamais l'IFT.

export type Cible = { themes: string[]; situations: string[]; communautesCiblees: string[] };
export type Profil = { situation: string | null; communautes: Set<string>; themes: Set<string> };

// La personne fait-elle partie du public visé ?
export function estVisee(o: Cible, p: Profil) {
  const situationOk = o.situations.length === 0 || (p.situation !== null && o.situations.includes(p.situation));
  const communauteOk = o.communautesCiblees.length === 0 || o.communautesCiblees.some((c) => p.communautes.has(c));
  return situationOk && communauteOk;
}

// « Pour toi » : visée, et au moins un signal précis (profil, communauté ou thème en commun).
export function pertinence(o: Cible, p: Profil) {
  if (!estVisee(o, p)) return 0;
  let score = 0;
  if (o.situations.length && p.situation && o.situations.includes(p.situation)) score += 2;
  if (o.communautesCiblees.some((c) => p.communautes.has(c))) score += 3;
  score += o.themes.filter((t) => p.themes.has(t)).length;
  return score;
}
