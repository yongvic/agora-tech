export function celluleCsv(valeur: string) {
  const texte = /^[\s\u0000-\u001f]*[=+\-@]/u.test(valeur) ? `'${valeur}` : valeur;
  return `"${texte.replaceAll('"', '""')}"`;
}
