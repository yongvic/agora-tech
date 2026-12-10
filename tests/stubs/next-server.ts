// Stub de next/server : `after` ne s'exécute qu'après une vraie réponse HTTP, donc jamais pendant les tests.
export const after = (tache: unknown) => void tache;
