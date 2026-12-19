import { noteEnMots, noteEnTexte, type ResumeNotes } from "@/lib/archives-regles";

function Rang({ className }: { className: string }) {
  return (
    <span className={`flex w-max gap-0.5 ${className}`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} viewBox="0 0 24 24" className="size-4 shrink-0 fill-current">
          <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" />
        </svg>
      ))}
    </span>
  );
}

// Cinq étoiles remplies au dixième près (4,3 = quatre étoiles et un tiers). Décoratives : le chiffre est écrit à côté.
export function RangeeEtoiles({ valeur }: { valeur: number }) {
  const pourcentage = Math.min(100, Math.max(0, (valeur / 5) * 100));
  return (
    <span aria-hidden className="relative inline-block">
      <Rang className="text-trait" />
      <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${pourcentage}%` }}>
        <Rang className="text-soleil" />
      </span>
    </span>
  );
}

// Note publique d'un événement : étoiles + moyenne + nombre d'avis, ou seulement le nombre d'avis sous 3 avis.
export function NoteEvenement({ note }: { note: ResumeNotes }) {
  if (note.moyenne === null) return <span className="text-sm text-encre-2">{noteEnMots(note)}</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span className="sr-only">{noteEnMots(note)}</span>
      <RangeeEtoiles valeur={note.moyenne} />
      <b aria-hidden className="font-mono">{noteEnTexte(note.moyenne)}</b>
      <span aria-hidden className="text-encre-2">· {note.nb} avis</span>
    </span>
  );
}
