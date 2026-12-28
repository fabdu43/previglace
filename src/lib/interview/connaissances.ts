/**
 * Base de connaissances métier donnée au coach pendant l'interview.
 * Ce sont des REPÈRES PROVISOIRES, à remplacer par les références du métier validées par l'équipe PréviGlace.
 * Le coach s'en sert pour poser les bonnes questions et repérer ce qui ne tient pas ; il ne les présente
 * jamais comme des chiffres officiels et rappelle de faire valider fiscalité et social par un expert-comptable.
 */
import { REPERES } from '@/engine';

export const CONNAISSANCES = `
## Saisonnalité
- Glacier classique : août est le plus gros mois, juillet juste derrière, juin et septembre sont des petits mois, le reste très faible (bord de mer) ou modéré (centre-ville, toute l'année).
- Un été pluvieux peut faire perdre 20 à 30 % sur juin-juillet-août : le banquier aime voir que le projet le supporte.
- L'hiver est le point faible : trésorerie, loyer qui continue, remboursements qui tombent. Pistes : fermeture, gaufres, crêpes, boissons chaudes, chocolat, glaces pour restaurants (B2B), bûches à Noël.

## Ventes
- Panier moyen boutique : souvent ${REPERES.panierBoutiqueMin.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} à ${REPERES.panierBoutiqueMax} € TTC (même repère que les alertes du moteur) (cornet 2 boules, pot, sundae plus cher). Vérifier les prix affichés par produit.
- Fréquentation : demander un jour moyen d'août, puis un jour moyen pour chaque autre mois ouvert ; challenger avec le passage devant le local, la concurrence, la météo, les horaires.
- Marchés : 150 à 600 € TTC par marché selon la ville et la météo. Stands en grande surface ou événements : 300 à 1 500 € TTC par jour. Ambulant : très variable, 150 à 600 € par sortie.
- Capacité de production : la machine et la vitrine doivent tenir le pic d'août (comparer avec les ventes d'un jour d'août).

## Coût matière (en % du CA HT)
- Glace italienne (soft) : 12 à 20 %. Granités : 10 à 18 %. Crème glacée et sorbets artisanaux en bac : 20 à 32 %. Glace achetée et revendue : 40 à 60 %.
- Ajouter cornets, pots, cuillères, serviettes : 3 à 6 % du CA.
- Un taux global de 15 % ou moins pour de l'artisanal en bac est trop optimiste : le signaler.

## TVA (à faire confirmer par un expert-comptable)
- Glaces vendues à emporter : 5,5 %. Consommation sur place (terrasse, salle) : 10 %. Boissons alcoolisées : 20 %.
- Si une partie se consomme sur place, prendre une moyenne pondérée entre 5,5 % et 10 %.
- Micro-entreprise : franchise de TVA possible sous un seuil de CA ; au-dessus il faut facturer la TVA. Les seuils changent : à vérifier avec l'expert-comptable.

## Personnel
- Saisonniers en CDD saisonnier. Coût employeur d'un temps plein payé autour du SMIC : environ 2 100 à 2 500 € par mois (salaire brut + charges patronales après réductions), plus 10 % d'indemnité de congés payés en fin de contrat.
- En août, une boutique qui fait du volume a souvent besoin de 2 à 4 personnes en plus du gérant. Un gérant seul en août avec beaucoup de clients : ça ne tient pas.

## Rémunération et statut du dirigeant (à faire confirmer par un expert-comptable)
- Travailleur non salarié (entreprise individuelle, gérant majoritaire de SARL/EURL) : cotisations sociales d'environ 40 à 45 % du revenu.
- Assimilé salarié (président de SAS/SASU) : charges d'environ 75 à 80 % du net, plus cher mais meilleure protection.
- Micro-entreprise : cotisations sur le CA (environ 12 à 13 % pour la vente de marchandises), plafond de CA à vérifier, aucune charge déductible.
- ACRE : cotisations réduites la première année. ARE (chômage maintenu) ou ARCE (versée en capital) si le porteur a des droits.
- Une rémunération du dirigeant à 0 € sur les 3 ans ne tient pas : le banquier demande de quoi vivre.

## Charges fixes courantes (repères)
- Assurances (responsabilité civile pro + multirisque local) : 800 à 2 000 € par an.
- Expert-comptable : 1 500 à 3 000 € par an (beaucoup moins en micro-entreprise).
- Électricité (froid, vitrines, machines) : 250 à 700 € par mois en saison selon le matériel, moins hors saison. Eau : faible.
- Banque et terminal de paiement : 20 à 50 € par mois plus 0,5 à 1,5 % de commissions sur les paiements par carte.
- Téléphone et internet : 40 à 80 € par mois. Logiciel de caisse : 30 à 80 € par mois.
- Contrat d'entretien des machines : 300 à 900 € par an et par machine de production.
- CFE (impôt local des entreprises) : 200 à 1 000 € par an, pas due l'année de création.
- Publicité et communication : 1 000 à 3 000 € pour l'ouverture, puis 50 à 200 € par mois.
- Marchés : droit de place de 15 à 40 € par jour. Grande surface : 6 à 15 % du CA ou un forfait par jour.
- Véhicule (ambulant) : carburant, assurance, entretien.

## Démarrage
- Dépôt de garantie : 1 à 3 mois de loyer (le logiciel propose ${REPERES.moisDepotGarantie} mois). Frais de création et d'immatriculation : 300 à 3 000 €. Stock de départ : 2 000 à 5 000 €.
- Fonds de commerce ou droit au bail : non amortissable (durée d'amortissement 0).
- Trésorerie de démarrage : au moins 3 mois de charges fixes, plus de quoi passer le premier hiver.

## Financement et ce que regarde le banquier
- Apport personnel : 20 à 30 % du besoin total au minimum ; en dessous, le dossier est fragile. Un prêt d'honneur à 0 % (Initiative France, Réseau Entreprendre) renforce l'apport et rassure la banque.
- Prêt matériel sur 5 à 7 ans, travaux sur 7 ans ; un différé de 3 à 6 mois est fréquent si l'ouverture tombe avant la saison. Les taux changent : demander l'offre de la banque.
- Garantie Bpifrance possible sur une partie du prêt.
- Le banquier vérifie : la capacité d'autofinancement couvre largement les remboursements (au moins 1,2 à 1,5 fois), la trésorerie ne passe jamais en négatif, le CA est cohérent avec le local et la fréquentation, la rémunération du dirigeant est réaliste, le porteur a une expérience ou une formation glacier, l'hiver est couvert.
- Loyer supérieur à 10-12 % du CA : signal d'alerte.
- Matériel d'occasion sans SAV identifié, ou prix anormalement bas : risque à signaler.

## Années 2 et 3
- Progression prudente du CA : +5 à +10 % en année 2, +3 à +5 % en année 3. Au-delà, il faut une raison concrète (nouveau mode de vente, notoriété, terrasse…).
- Hausse des charges : 2 à 3 % par an.
`.trim();
