import "server-only";

// Gabarit des emails : version HTML sobre aux couleurs d'Agora Tech, plus une version texte.
export type Contenu = {
  sujet: string;
  titre: string;
  paragraphes: string[];
  bouton?: { texte: string; url: string };
  boutonSecondaire?: { texte: string; url: string };
  piedDePage?: string;
  // Lien de désabonnement affiché (cliquable) en pied de page.
  desabonnement?: string;
};

const echapper = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ligne = (s: string) => echapper(s).replace(/\n/g, "<br>");

export function rendre(c: Contenu) {
  const bouton = (b: { texte: string; url: string }, plein: boolean) =>
    `<a href="${echapper(b.url)}" style="display:inline-block;margin:6px 8px 0 0;padding:12px 20px;border-radius:999px;font-weight:700;text-decoration:none;${
      plein ? "background:#1E73BE;color:#ffffff;" : "border:1.5px solid #1E73BE;color:#1E73BE;"
    }">${echapper(b.texte)}</a>`;
  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#F5F7FD;font-family:Arial,Helvetica,sans-serif;color:#11455F">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:16px" cellpadding="0" cellspacing="0">
<tr><td style="background:#11455F;border-radius:16px 16px 0 0;padding:18px 24px;color:#ffffff;font-weight:800;letter-spacing:1px">AGORA<span style="color:#91DAFF">.</span>TECH <span style="font-weight:400;font-size:12px;opacity:.7">avec l'Institut français du Togo</span></td></tr>
<tr><td style="padding:24px">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.2">${ligne(c.titre)}</h1>
${c.paragraphes.map((p) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.55">${ligne(p)}</p>`).join("\n")}
${c.bouton || c.boutonSecondaire ? `<p style="margin:18px 0 4px">${c.bouton ? bouton(c.bouton, true) : ""}${c.boutonSecondaire ? bouton(c.boutonSecondaire, false) : ""}</p>` : ""}
</td></tr>
<tr><td style="padding:14px 24px 20px;border-top:1px solid #DFE4ED;font-size:12px;color:#626262">${ligne(c.piedDePage ?? "Message automatique d'Agora Tech, le portail des communautés tech de l'Institut français du Togo.")}${
    c.desabonnement ? `<br><a href="${echapper(c.desabonnement)}" style="color:#626262">Se désabonner</a>` : ""
  }</td></tr>
</table></td></tr></table></body></html>`;
  const texte = [
    c.titre,
    "",
    ...c.paragraphes.flatMap((p) => [p, ""]),
    ...(c.bouton ? [`${c.bouton.texte} : ${c.bouton.url}`] : []),
    ...(c.boutonSecondaire ? [`${c.boutonSecondaire.texte} : ${c.boutonSecondaire.url}`] : []),
    "",
    "--",
    c.piedDePage ?? "Agora Tech, avec l'Institut français du Togo.",
    ...(c.desabonnement ? [`Se désabonner : ${c.desabonnement}`] : []),
  ].join("\n");
  return { sujet: c.sujet, html, texte };
}
