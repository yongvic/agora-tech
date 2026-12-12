// Version anglaise relue par l'équipe, repliée par défaut : la page reste en français.
export function EnAnglais({ titre, texte }: { titre?: string | null; texte: string }) {
  return (
    <details lang="en" className="mt-3 rounded-xl border-[1.5px] border-trait p-3">
      <summary className="cursor-pointer text-sm font-bold">Read in English</summary>
      {titre && <p className="mt-2 font-semibold">{titre}</p>}
      <p className="mt-2 whitespace-pre-line leading-relaxed">{texte}</p>
    </details>
  );
}
