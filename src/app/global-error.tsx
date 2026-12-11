"use client";

// Dernier filet : l'erreur est arrivée avant même la mise en page. Styles en ligne (la feuille de style
// du site peut ne pas être chargée), mêmes mots et mêmes sorties que la page d'erreur ordinaire.
export default function ErreurGlobale({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="fr">
      <body style={{ margin: 0, fontFamily: "Arial, Helvetica, sans-serif", background: "#f7f3ec", color: "#14213d" }}>
        <main style={{ maxWidth: 560, margin: "0 auto", padding: "64px 20px" }}>
          <p style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", color: "#5b6476" }}>Agora Tech</p>
          <h1 style={{ fontSize: 32, lineHeight: 1.1 }}>Le site n&apos;a pas pu s&apos;afficher</h1>
          <p>Réessaie dans un instant. Si le problème continue, préviens l&apos;Institut français du Togo.</p>
          <p style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 32 }}>
            <button type="button" onClick={reset} style={{ minHeight: 48, padding: "0 24px", borderRadius: 999, border: 0, background: "#c2410c", color: "#fff", fontWeight: 700, fontSize: 16 }}>
              Réessayer
            </button>
            {/* Lien classique : le routeur de l'application n'est peut-être pas disponible. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ minHeight: 48, display: "inline-flex", alignItems: "center", padding: "0 24px", borderRadius: 999, border: "1.5px solid #ece5da", color: "#14213d", fontWeight: 700 }}>
              Retour à l&apos;accueil
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
