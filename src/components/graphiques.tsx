// Graphiques d'impact en SVG, rendus côté serveur. Une seule série par graphique, donc une seule teinte
// (latérite), pas de légende : le titre nomme la série. Survol : info-bulle native ; tableau accessible fourni.

export function Tuile({ valeur, libelle, detail }: { valeur: string; libelle: string; detail?: string }) {
  return (
    <div className="rounded-carte bg-surface p-4 shadow-carte">
      <b className="block font-titre text-4xl leading-none font-extrabold">{valeur}</b>
      <span className="mt-1.5 block text-sm font-semibold">{libelle}</span>
      {detail && <span className="mt-0.5 block font-mono text-[11px] text-encre-2">{detail}</span>}
    </div>
  );
}

// Barres verticales (une par période), extrémités arrondies posées sur la ligne de base.
export function Colonnes({ titre, donnees }: { titre: string; donnees: { libelle: string; valeur: number; info: string }[] }) {
  const max = Math.max(1, ...donnees.map((d) => d.valeur));
  const L = 640;
  const H = 200;
  const bas = H - 24;
  const pas = L / donnees.length;
  const largeur = Math.min(28, pas - 8);
  const graduations = [...new Set([0, Math.ceil(max / 2), max])];
  return (
    <figure>
      <figcaption className="titre text-lg">{titre}</figcaption>
      <svg viewBox={`0 0 ${L} ${H}`} className="mt-3 w-full" role="img" aria-label={titre}>
        {graduations.map((g) => {
          const y = bas - (g / max) * (bas - 12);
          return (
            <g key={g}>
              <line x1={0} x2={L} y1={y} y2={y} stroke="currentColor" strokeOpacity={g === 0 ? 0.35 : 0.08} />
              <text x={L} y={y - 4} textAnchor="end" className="fill-encre-2 font-mono text-[10px]">
                {g}
              </text>
            </g>
          );
        })}
        {donnees.map((d, i) => {
          const h = (d.valeur / max) * (bas - 12);
          const x = i * pas + (pas - largeur) / 2;
          return (
            <g key={d.libelle} className="group">
              <title>{d.info}</title>
              {/* Zone de survol plus large que la barre. */}
              <rect x={i * pas} y={0} width={pas} height={bas} fill="transparent" />
              {h > 0 && <path d={barre(x, bas, largeur, h)} className="fill-laterite group-hover:fill-laterite-vif" />}
              <text x={i * pas + pas / 2} y={H - 6} textAnchor="middle" className="fill-encre-2 font-mono text-[10px]">
                {d.libelle}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function barre(x: number, bas: number, l: number, h: number) {
  const r = Math.min(4, h, l / 2);
  return `M${x},${bas} V${bas - h + r} Q${x},${bas - h} ${x + r},${bas - h} H${x + l - r} Q${x + l},${bas - h} ${x + l},${bas - h + r} V${bas} Z`;
}

// Répartition en barres horizontales, chiffre et part écrits à côté (encre du texte, pas la couleur de série).
export function Repartition({ titre, lignes, nonRenseigne }: { titre: string; lignes: { libelle: string; valeur: number }[]; nonRenseigne: number }) {
  const total = lignes.reduce((s, l) => s + l.valeur, 0);
  const max = Math.max(1, ...lignes.map((l) => l.valeur));
  return (
    <figure>
      <figcaption className="titre text-lg">{titre}</figcaption>
      <ul className="mt-3 grid gap-2.5">
        {lignes.map((l) => (
          <li key={l.libelle} title={`${l.libelle} : ${l.valeur}`} className="grid grid-cols-[8.5rem_1fr_4.5rem] items-center gap-3 text-sm">
            <span>{l.libelle}</span>
            <span className="h-2.5 rounded-r bg-trait/40">
              <span className="block h-full rounded-r bg-laterite" style={{ width: `${(l.valeur / max) * 100}%` }} />
            </span>
            <span className="text-right font-mono text-xs">
              {l.valeur} · {total ? Math.round((l.valeur / total) * 100) : 0} %
            </span>
          </li>
        ))}
      </ul>
      {nonRenseigne > 0 && <p className="mt-2 font-mono text-[11px] text-encre-2">{nonRenseigne} non renseigné{nonRenseigne > 1 ? "s" : ""}</p>}
    </figure>
  );
}
