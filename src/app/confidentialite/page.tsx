import type { Metadata } from "next";
import { PageTexte } from "@/components/page-texte";

export const metadata: Metadata = { title: "Confidentialité" };

export default function PageConfidentialite() {
  return (
    <PageTexte surtitre="Vos données" titre={<>Politique de <em>confidentialité</em></>} majLe="10 décembre 2026">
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
        </ul>
      </section>

      <section>
        <h2>Pourquoi</h2>
        <ul>
          <li>Gérer vos inscriptions, votre QR code d&apos;entrée et vos attestations de participation.</li>
          <li>Vous envoyer les informations utiles sur les événements auxquels vous êtes inscrit·e.</li>
          <li>Permettre à l&apos;IFT de mesurer l&apos;impact des événements, uniquement sous forme de chiffres agrégés (aucun nom).</li>
        </ul>
        <p className="mt-3">Vos données ne sont jamais vendues ni utilisées pour de la publicité.</p>
      </section>

      <section>
        <h2>Ce qui est public</h2>
        <p>
          Seuls les avis publiés apparaissent sur les pages des événements, avec votre prénom et l&apos;initiale de votre nom. Votre email,
          votre téléphone et les informations de votre passeport ne sont jamais publiés.
        </p>
      </section>

      <section>
        <h2>Qui y a accès</h2>
        <ul>
          <li>L&apos;équipe de l&apos;IFT qui administre le portail.</li>
          <li>Les responsables d&apos;une communauté, pour la liste des inscrits et des présents de leurs propres événements.</li>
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
