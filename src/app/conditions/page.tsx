import type { Metadata } from "next";
import Link from "next/link";
import { PageTexte } from "@/components/page-texte";

export const metadata: Metadata = { title: "Conditions d'utilisation" };

export default function PageConditions() {
  return (
    <PageTexte surtitre="Règles du portail" titre={<>Conditions d&apos;<em>utilisation</em></>} majLe="10 décembre 2026">
      <section>
        <h2>Le service</h2>
        <p>
          Agora Tech permet aux communautés tech de Lomé de présenter leurs activités, de réserver les salles de l&apos;Institut français du
          Togo (IFT) et d&apos;y accueillir leur public. L&apos;inscription et l&apos;usage du portail sont gratuits.
        </p>
      </section>

      <section>
        <h2>Votre compte</h2>
        <ul>
          <li>Les informations de votre compte doivent être exactes, en particulier votre numéro de téléphone.</li>
          <li>Votre compte est personnel : ne partagez ni votre mot de passe ni votre QR code d&apos;entrée.</li>
        </ul>
      </section>

      <section>
        <h2>Communautés et événements</h2>
        <ul>
          <li>Une communauté est visible sur le portail après validation par l&apos;IFT.</li>
          <li>Un créneau de salle n&apos;est réservé qu&apos;après validation par l&apos;IFT, qui peut proposer un autre horaire.</li>
          <li>Les communautés restent responsables du contenu et du déroulement de leurs événements.</li>
        </ul>
      </section>

      <section>
        <h2>Avis</h2>
        <p>
          Les avis doivent rester respectueux et porter sur l&apos;événement. L&apos;IFT peut masquer un avis injurieux, discriminatoire ou
          hors sujet.
        </p>
      </section>

      <section>
        <h2>Suspension</h2>
        <p>L&apos;IFT peut suspendre un compte ou une communauté qui ne respecte pas ces règles.</p>
      </section>

      <section>
        <h2>Données personnelles</h2>
        <p>
          Voir la{" "}
          <Link href="/confidentialite" className="font-semibold text-laterite underline">
            politique de confidentialité
          </Link>
          .
        </p>
      </section>
    </PageTexte>
  );
}
