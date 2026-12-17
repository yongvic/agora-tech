export const ACCENTS_IFT = ["#1E73BE", "#91DAFF", "#DD3333", "#EEEE22"] as const;

export function accentCommunaute(accent?: string | null) {
  return ACCENTS_IFT.find(couleur => couleur === accent?.toUpperCase()) ?? ACCENTS_IFT[0];
}

export function themesCommuns(themes: string[], autres: string[]) {
  const normaliser = (t: string) => t.trim().toLocaleLowerCase("fr");
  const cles = new Set(autres.map(normaliser));
  return [...new Set(themes.map(normaliser))].filter(t => cles.has(t)).length;
}
