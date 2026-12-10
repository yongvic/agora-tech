// Squelette affiché pendant que la session (lue à chaque requête) arrive.
export function Chargement({ lignes = 3 }: { lignes?: number }) {
  return (
    <div className="grid gap-3" aria-busy="true" aria-label="Chargement">
      {Array.from({ length: lignes }, (_, i) => (
        <div key={i} className="h-20 animate-pulse rounded-carte bg-surface/70" />
      ))}
    </div>
  );
}
