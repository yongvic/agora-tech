import type { Metadata } from "next";
import { PageTexte } from "@/components/page-texte";

export const metadata: Metadata = { title: "Confidentialité" };

export default function PageConfidentialite() {
  return (
    <PageTexte surtitre="Vos données" titre={<>Politique de <em>confidentialité</em></>} majLe="19 décembre 2026">
      <p>
        Agora Tech est le portail des communautés tech accueillies à l&apos;Institut français du Togo (IFT), à Lomé. Cette page explique
        quelles données nous collectons, pourquoi, et quels sont vos droits, conformément à la loi togolaise n° 2019-014 relative à la
        protection des données à caractère personnel.
      </p>

      <section>
        <h2>Données collectées</h2>
        <ul>
          <li>Compte : nom, adresse email, numéro de téléphone, mot de passe (stocké chiffré, jamais lisible).</li>
          <li>Connexion avec Google : nom, adresse email et photo de profil transmis par Google. Nous ne recevons ni votre mot de passe Google ni vos contacts.</li>
          <li>Passeport (facultatif) : genre, tranche d&apos;âge, situation (élève, étudiant, emploi...).</li>
          <li>Participation : inscriptions aux événements, présences enregistrées par QR code, avis et notes.</li>
          <li>Communautés : coordonnées du ou de la responsable déclaré·e lors de la candidature.</li>
          <li>Adhésions : compte, communauté, statut, dates de demande et d’adhésion, et réponses aux questions facultatives si vous en donnez.</li>
          <li>Suivi par email : compte et communautés suivies. Suivre une communauté permet de recevoir un email à chaque nouvel événement. Ce choix est indépendant de l’adhésion.</li>
        </ul>
      </section>

      <section>
        <h2>Pourquoi</h2>
        <ul>
          <li>Gérer vos inscriptions, votre QR code d&apos;entrée et vos attestations de participation.</li>
          <li>Vous envoyer les informations utiles sur les événements auxquels vous êtes inscrit·e.</li>
          <li>Traiter vos demandes d’adhésion et gérer la liste des membres de chaque communauté.</li>
          <li>Permettre à l&apos;IFT de mesurer l&apos;impact des événements, uniquement sous forme de chiffres agrégés (aucun nom).</li>
        </ul>
        <p className="mt-3">Vos données ne sont jamais vendues ni utilisées pour de la publicité.</p>
      </section>

      <section>
        <h2>Mesure d’audience</h2>
        <p>
          Le site principal et la démo en ligne utilisent Vercel Web Analytics pour compter les visites et les pages vues sur les pages publiques.
          Les espaces connectés, les pages d’authentification et les liens privés sont exclus. Les adresses des pages visitées
          sont transmises sans paramètres ni ancres, sans être associées à votre compte Agora Tech.
        </p>
        <p>
          Vercel fournit des statistiques agrégées sans cookies tiers. Elles peuvent inclure le site référent, une localisation
          approximative et le type d’appareil ou de navigateur. Consultez la{" "}
          <a className="font-semibold underline" href="https://vercel.com/docs/analytics/privacy-policy">documentation de Vercel sur ces données</a>.
        </p>
      </section>

      <section>
        <h2>Ce qui est public</h2>
        <p>
          Seuls les avis publiés apparaissent sur les pages des événements, avec votre prénom et l&apos;initiale de votre nom. Votre email,
          votre téléphone et les informations de votre passeport ne sont jamais publiés. Seul le nombre de membres est public ;
          ni votre adhésion ni vos réponses ne sont affichées. Les personnes identifiables doivent avoir donné leur accord pour
          qu’une photo soit reprise dans la galerie de la communauté.
        </p>
      </section>

      <section>
        <h2>Qui y a accès</h2>
        <ul>
          <li>L&apos;équipe de l&apos;IFT qui administre le portail.</li>
          <li>Les responsables d&apos;une communauté, pour la liste des inscrits et des présents de leurs propres événements.</li>
          <li>Les responsables autorisés et l’IFT peuvent consulter les demandes et réponses de leur périmètre. L’export privé des membres contient le nom, l’email, le statut et la date d’adhésion, sans les réponses.</li>
          <li>Nos hébergeurs techniques : Vercel (site) et Neon (base de données), dans des centres de données en Europe (Francfort).</li>
        </ul>
      </section>

      <section>
        <h2>Durée de conservation</h2>
        <p>
          Vos données sont conservées tant que votre compte existe. Vous pouvez supprimer votre compte à tout moment depuis « Mon
          passeport » : votre nom, votre email, votre téléphone, vos attestations et votre QR sont alors effacés. Vos présences passées
          restent comptées, sans nom, dans les chiffres des communautés.
        </p>
        <p>Vous pouvez quitter une communauté, annuler ou effacer une demande dans « Mes communautés ». L’adhésion et ses réponses sont supprimées lors de ce retrait, du retrait par le responsable ou de la suppression du compte. Pour arrêter les emails, utilisez séparément le bouton de suivi.</p>
      </section>

      <section>
        <h2>Vos droits</h2>
        <p>
          Vous pouvez consulter et corriger votre nom et votre téléphone depuis « Mon passeport », vous désabonner de la lettre
          d&apos;info en un clic et supprimer votre compte vous-même. Pour toute autre demande, adressez-vous à l&apos;Institut
          français du Togo, qui administre le portail.
        </p>
      </section>
    </PageTexte>
  );
}
