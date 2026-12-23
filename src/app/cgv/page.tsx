import { Cadre } from '@/components/Cadre';
import { dureeAccesMois } from '@/lib/acces';

export const metadata = { title: 'Conditions générales de vente · PréviGlace', robots: { index: true, follow: true } };

// ⚠️ Trame à compléter (raison sociale, SIREN, adresse, prix) et à faire relire par un avocat avant le lancement.
export default function Page() {
  const mois = dureeAccesMois();
  return (
    <Cadre titre="Conditions générales de vente" large>
      <p className="al attention"><span className="pastille" aria-hidden /><span>Version provisoire, en cours de validation juridique.</span></p>
      <h2>1. Vendeur</h2>
      <p>[Raison sociale, forme, capital, SIREN, adresse du siège, e-mail de contact : à compléter.]</p>
      <h2>2. Objet</h2>
      <p>Les présentes conditions régissent la vente d’un accès au logiciel en ligne PréviGlace, outil d’aide à la préparation d’un prévisionnel financier, d’un business plan et d’un dossier de financement pour un projet de glacier.</p>
      <h2>3. Prix et paiement</h2>
      <p>Trois formules sont proposées : Dossier (149 € TTC), Dossier + coaching (390 € TTC, avec une heure d’entretien en visio) et Accompagnement (990 € TTC). Chaque formule est payable en ligne par carte bancaire, en une fois ou, lorsque l’option est proposée, en trois mensualités sans frais. Une facture est envoyée par e-mail après chaque paiement. Il n’y a pas d’abonnement.</p>
      <p>Le client qui passe à une formule supérieure pendant sa durée d’accès ne paie que la différence avec ce qu’il a déjà réglé. Les formules comprenant des entretiens en visio sont proposées en nombre limité chaque mois ; les entretiens sont à réserver pendant la durée d’accès.</p>
      <p>Un diagnostic gratuit et indicatif est proposé sans inscription ; il ne constitue pas un prévisionnel.</p>
      <h2>4. Durée d’accès</h2>
      <p>L’accès est ouvert dès la confirmation du paiement, pour une durée de {mois} mois. À son terme, le client peut exporter son dossier ; ses données sont conservées puis supprimées selon la politique de confidentialité.</p>
      <h2>5. Droit de rétractation</h2>
      <p>Conformément à l’article L221-28 du Code de la consommation, le client consommateur qui demande l’accès immédiat au contenu numérique et reconnaît perdre son droit de rétractation ne peut plus l’exercer une fois l’accès commencé.</p>
      <h2>6. Nature du service et responsabilité</h2>
      <p>PréviGlace est un outil d’aide à la décision. Les prévisions sont des estimations construites à partir des hypothèses saisies par le client ; elles ne garantissent ni l’obtention d’un financement ni l’atteinte des chiffres. L’outil ne tient pas de comptabilité, ne certifie aucun document et ne remplace pas un expert-comptable. Certains textes sont rédigés par une intelligence artificielle et doivent être relus par le client.</p>
      <h2>7. Propriété</h2>
      <p>Le client reste propriétaire de son dossier. Le logiciel, les références métier et les trames restent la propriété du vendeur.</p>
      <h2>8. Données personnelles</h2>
      <p>Les données sont hébergées dans l’Union européenne. [Lien vers la politique de confidentialité : à compléter.]</p>
      <h2>9. Litiges</h2>
      <p>[Médiateur de la consommation et juridiction compétente : à compléter.]</p>
    </Cadre>
  );
}
