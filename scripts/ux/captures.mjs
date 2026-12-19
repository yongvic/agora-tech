// Captures d'écran et relevés automatiques de la refonte UX (docs/refonte-ux).
// Contre la démo locale uniquement (npm run demo, http://localhost:3100) : jamais contre la production.
// Usage : node scripts/ux/captures.mjs avant|apres [--roles=public,participant] [--appareils=tel,ordi] [--filtre=agenda]
//
// Pour chaque écran : capture pleine page (role__ecran__etat__appareil.png), audit axe (WCAG A/AA),
// débordement horizontal, cibles tactiles trop petites, tailles de texte, hauteur de page, position de l'action principale.
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const BASE = process.env.UX_BASE ?? "http://localhost:3110";
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error("Captures refusées hors de la démo locale.");
const MDP = "agora-demo-2026";
const phase = process.argv[2] ?? "avant";
const opt = (nom) => process.argv.find((a) => a.startsWith(`--${nom}=`))?.split("=")[1]?.split(",");
const SORTIE = `docs/refonte-ux/captures/${phase}`;

export const APPAREILS = {
  tel: { width: 360, height: 740, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  grandtel: { width: 430, height: 932, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  tabp: { width: 768, height: 1024, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  tabl: { width: 1024, height: 768, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  ordi: { width: 1366, height: 768, deviceScaleFactor: 1 },
  large: { width: 1440, height: 900, deviceScaleFactor: 1 },
};

const COMPTES = {
  participant: "kossi@demo.test",
  responsable: "awa@demo.test",
  responsable1: "kodjo@demo.test",
  partenaire: "sena@demo.test",
  partenaire_attente: "yawo@demo.test",
  admin: "admin@demo.test",
};

// Écrans par rôle. `principal` : sélecteur de l'action principale attendue (position relevée).
// `appareils` : appareil maître du rôle d'abord ; les écrans marqués `tous` passent sur tous les appareils.
const ECRANS = {
  public: [
    { ecran: "accueil", url: "/", tous: true },
    { ecran: "agenda", url: "/agenda", tous: true },
    { ecran: "agenda-mois", url: "/agenda?vue=mois" },
    { ecran: "agenda-passes", url: "/agenda?vue=passes" },
    { ecran: "evenement", url: "@evenement", tous: true },
    { ecran: "evenement-complet", url: "@complet" },
    { ecran: "evenement-jourj", url: "@jourj" },
    { ecran: "evenement-passe", url: "@passe" },
    { ecran: "communautes", url: "/communautes", tous: true },
    { ecran: "communaute", url: "/communautes/gdg-lome" },
    { ecran: "communaute-validation", url: "/communautes/femmes-code-togo" },
    { ecran: "opportunites", url: "/opportunites" },
    { ecran: "opportunite", url: "@opportunite" },
    { ecran: "recherche", url: "/recherche" },
    { ecran: "recherche-resultats", url: "/recherche?q=flutter", etat: "resultats" },
    { ecran: "recherche-vide", url: "/recherche?q=zzqx", etat: "vide" },
    { ecran: "trophees", url: "/trophees" },
    { ecran: "intervenants", url: "/intervenants" },
    { ecran: "lieux", url: "/lieux" },
    { ecran: "devenir-partenaire", url: "/partenaire/devenir" },
    { ecran: "candidature", url: "/#inscrire-communaute" },
    { ecran: "connexion", url: "/connexion", tous: true },
    { ecran: "connexion-motif", url: "/connexion?suite=/communaute/checkin/x" },
    { ecran: "inscription", url: "/inscription" },
    { ecran: "mot-de-passe-oublie", url: "/mot-de-passe-oublie" },
    { ecran: "confidentialite", url: "/confidentialite" },
    { ecran: "introuvable", url: "/cette-page-n-existe-pas", etat: "erreur" },
    { ecran: "attestation-invalide", url: "/attestations/inconnu", etat: "erreur" },
    { ecran: "espace-sans-compte", url: "/mon-espace", etat: "refus" },
  ],
  participant: [
    { ecran: "mon-espace", url: "/mon-espace", tous: true },
    { ecran: "passeport", url: "/mon-espace/passeport", tous: true },
    { ecran: "evenement", url: "@evenement" },
    { ecran: "evenement-jourj", url: "@jourj" },
    { ecran: "avis", url: "@avis" },
    { ecran: "communaute-validation", url: "/communautes/femmes-code-togo" },
    { ecran: "admin-refuse", url: "/admin", etat: "refus" },
  ],
  responsable: [
    { ecran: "tableau-de-bord", url: "/communaute", tous: true },
    { ecran: "evenements", url: "/communaute/evenements" },
    { ecran: "demandes", url: "/communaute/demandes" },
    { ecran: "nouvelle-demande", url: "/communaute/demandes/nouvelle", tous: true },
    { ecran: "demande", url: "@demande" },
    { ecran: "membres", url: "/communaute/membres" },
    { ecran: "vitrine", url: "/communaute/vitrine" },
    { ecran: "intervenants", url: "/communaute/intervenants" },
    { ecran: "checkin", url: "@checkin", tous: true },
    { ecran: "apres", url: "@apres" },
  ],
  partenaire: [{ ecran: "espace", url: "/partenaire", tous: true }],
  partenaire_attente: [{ ecran: "espace", url: "/partenaire", etat: "attente" }],
  admin: [
    { ecran: "accueil", url: "/admin", tous: true },
    { ecran: "comptes", url: "/admin/comptes", tous: true },
    { ecran: "demandes", url: "/admin/demandes" },
    { ecran: "demande", url: "@admin-demande" },
    { ecran: "communautes", url: "/admin/communautes" },
    { ecran: "conventions", url: "/admin/conventions" },
    { ecran: "convention", url: "@convention" },
    { ecran: "nouvelle-convention", url: "/admin/conventions/nouvelle" },
    { ecran: "impact", url: "/admin/impact" },
    { ecran: "lettre", url: "/admin/lettre" },
    { ecran: "moderation", url: "/admin/moderation" },
    { ecran: "notion", url: "/admin/notion" },
    { ecran: "opportunites", url: "/admin/opportunites" },
    { ecran: "partenaires", url: "/admin/partenaires" },
    { ecran: "salles", url: "/admin/salles" },
    { ecran: "trophees", url: "/admin/trophees" },
    { ecran: "canaux", url: "/admin/canaux" },
  ],
};
// Appareil maître : téléphone pour le public, le participant et le responsable ; ordinateur pour le partenaire et l'admin.
const MAITRE = { public: "tel", participant: "tel", responsable: "tel", responsable1: "tel", partenaire: "ordi", partenaire_attente: "ordi", admin: "ordi" };

// Adresses qui dépendent des données de la démo, trouvées en lisant les listes.
async function resoudre(page, cle) {
  const premier = async (url, motif, exclure) => {
    await page.goto(BASE + url, { waitUntil: "networkidle" });
    const liens = await page.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href")));
    return liens.find((h) => h && motif.test(h) && !(exclure && exclure.test(h)));
  };
  switch (cle) {
    case "@evenement": return (await premier("/agenda", /^\/evenements\/atelier-flutter/)) ?? "/agenda";
    case "@complet": return (await premier("/agenda", /^\/evenements\/mon-premier-site/)) ?? "/agenda";
    case "@jourj": return (await premier("/agenda", /^\/evenements\/soiree-projets/)) ?? "/agenda";
    case "@passe": return (await premier("/agenda?vue=passes", /^\/evenements\/[^/]+$/)) ?? "/agenda?vue=passes";
    case "@avis": { const e = await premier("/agenda?vue=passes", /^\/evenements\/[^/]+$/); return e ? `${e}/avis` : "/agenda"; }
    case "@opportunite": return (await premier("/opportunites", /^\/opportunites\/[^/]+$/)) ?? "/opportunites";
    case "@demande": return (await premier("/communaute/demandes", /^\/communaute\/demandes\/(?!nouvelle)[^/]+$/)) ?? "/communaute/demandes";
    case "@checkin": { const e = await premier("/agenda", /^\/evenements\/soiree-projets/); return e ? e.replace("/evenements/", "/communaute/checkin/") : "/communaute"; }
    case "@apres": return (await premier("/communaute/evenements", /^\/communaute\/apres\//)) ?? "/communaute/evenements";
    case "@admin-demande": return (await premier("/admin/demandes", /^\/admin\/demandes\/[^/]+$/)) ?? "/admin/demandes";
    case "@convention": return (await premier("/admin/conventions", /^\/admin\/conventions\/(?!nouvelle)[^/]+$/)) ?? "/admin/conventions";
    default: return cle;
  }
}

// Relevés faits dans la page.
function releves() {
  const html = document.documentElement;
  const largeur = html.clientWidth;
  const debordement = html.scrollWidth > largeur + 1;
  const cibles = [...document.querySelectorAll("a[href], button, [role=button], input:not([type=hidden]), select, textarea, summary, label:has(> input[type=checkbox]), label:has(> input[type=radio])")]
    .filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && !e.closest("[aria-hidden=true]"); });
  const petites = cibles
    .map((e) => ({ e, r: e.getBoundingClientRect() }))
    .filter(({ e, r }) => (r.height < 44 || r.width < 44) && !(e.tagName === "A" && getComputedStyle(e).display === "inline" && e.closest("p, li")))
    .map(({ e, r }) => `${e.tagName.toLowerCase()} « ${(e.innerText || e.getAttribute("aria-label") || e.getAttribute("name") || "").trim().slice(0, 40)} » ${Math.round(r.width)}×${Math.round(r.height)}`);
  const tailles = {};
  const marche = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = marche.nextNode())) {
    const t = n.textContent.trim();
    if (!t || !n.parentElement) continue;
    const s = getComputedStyle(n.parentElement);
    if (s.display === "none" || s.visibility === "hidden" || n.parentElement.closest(".sr-only")) continue;
    const px = Math.round(parseFloat(s.fontSize));
    tailles[px] = (tailles[px] ?? 0) + t.length;
  }
  const h1 = [...document.querySelectorAll("h1")].map((h) => h.innerText.trim());
  return { largeur, debordement, hauteur: html.scrollHeight, ecrans: +(html.scrollHeight / innerHeight).toFixed(1), cibles: cibles.length, petites: petites.slice(0, 30), nbPetites: petites.length, tailles, h1, titre: document.title };
}

async function connecter(contexte, email) {
  const r = await contexte.request.post(`${BASE}/api/auth/sign-in/email`, { data: { email, password: MDP }, headers: { origin: BASE } });
  if (!r.ok()) throw new Error(`Connexion refusée pour ${email} : ${r.status()}`);
}

async function main() {
  await mkdir(SORTIE, { recursive: true });
  const navigateur = await chromium.launch({ channel: "chrome" });
  const roles = opt("roles") ?? Object.keys(ECRANS);
  const appareilsVoulus = opt("appareils");
  const filtre = opt("filtre");
  const rapport = [];
  for (const role of roles) {
    for (const [nomApp, app] of Object.entries(APPAREILS)) {
      if (appareilsVoulus && !appareilsVoulus.includes(nomApp)) continue;
      const maitre = MAITRE[role] === nomApp;
      const ecrans = ECRANS[role].filter((e) => (maitre || e.tous) && (!filtre || filtre.some((f) => e.ecran.includes(f))));
      if (!ecrans.length) continue;
      const contexte = await navigateur.newContext({ viewport: { width: app.width, height: app.height }, isMobile: app.isMobile, hasTouch: app.hasTouch, deviceScaleFactor: app.deviceScaleFactor, colorScheme: "light", locale: "fr-FR", timezoneId: "Africa/Lome" });
      if (COMPTES[role]) await connecter(contexte, COMPTES[role]);
      const page = await contexte.newPage();
      for (const e of ecrans) {
        const url = await resoudre(page, e.url);
        const nom = `${role}__${e.ecran}__${e.etat ?? "plein"}__${nomApp}`;
        try {
          const rep = await page.goto(BASE + url, { waitUntil: "networkidle", timeout: 60_000 });
          await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
          await page.waitForTimeout(400);
          const mesure = await page.evaluate(releves);
          await page.screenshot({ path: `${SORTIE}/${nom}.png`, fullPage: true });
          let axe = [];
          if (maitre) {
            const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
            axe = res.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, cible: v.nodes.slice(0, 3).map((x) => x.target.join(" ")) }));
          }
          rapport.push({ nom, role, ecran: e.ecran, appareil: nomApp, url, finale: page.url().replace(BASE, ""), statut: rep?.status(), ...mesure, axe });
          console.log(`✓ ${nom}  ${mesure.ecrans} écrans  ${mesure.nbPetites} petites cibles  axe ${axe.length}${mesure.debordement ? "  DÉBORDE" : ""}`);
        } catch (err) {
          rapport.push({ nom, role, ecran: e.ecran, appareil: nomApp, url, erreur: String(err).slice(0, 300) });
          console.log(`✗ ${nom} ${String(err).slice(0, 120)}`);
        }
      }
      await contexte.close();
    }
  }
  await navigateur.close();
  const fichier = `${SORTIE}/rapport${filtre || roles.length < Object.keys(ECRANS).length ? "-partiel" : ""}.json`;
  await writeFile(fichier, JSON.stringify(rapport, null, 1));
  // PNG convertis en WebP : les captures tiennent dans le dépôt.
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, ["scripts/ux/compresser.mjs", SORTIE], { stdio: "inherit" });
  console.log(`\n${rapport.length} captures, rapport : ${fichier}`);
}

await main();
