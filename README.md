# PréviGlace

Logiciel en ligne qui aide un porteur de projet glacier à construire son prévisionnel financier,
son business plan et son dossier banque, avec un coach IA qui challenge les chiffres comme le ferait Fabien.

## Ce qui est en place (V1 en cours)

- **Moteur de calcul** (`src/engine`, testé) : modes de vente (boutique, ambulant, marchés, stands GMS avec redevance
  seulement les jours de présence, prestations), prévisionnel sur 3 ans mois par mois, plan de financement avec prêt
  bancaire calculé automatiquement, échéanciers d'emprunt, compte de résultat, IS, CAF, bilan simplifié équilibré,
  plan de trésorerie, seuil de rentabilité, scénarios prudent / réaliste / optimiste et test « été pourri ».
- **Contrôles « regard du banquier »** : apport, endettement, trésorerie l'hiver, loyer, masse salariale, marge,
  capacité de remboursement, durée des prêts.
- **Contrôle du matériel** : prix anormalement bas, occasion sans révision, SAV absent (provision de dépannage ajoutée),
  contrat d'entretien ajouté aux charges, capacité de la machine face au pic de ventes.
- **Coach mois difficiles** : repère la période où la trésorerie fond, chiffre les actions (gaufres, boissons chaudes,
  bûches, ouverture d'hiver, vente aux pros, privatisations) et les ajoute au prévisionnel en un clic.
- **Écrans** : prévisionnel, hypothèses (mode expert), coach, assistant IA, dossier banque imprimable en PDF.
- **Assistant IA** (`/api/assistant`, API Claude) : il reçoit les chiffres du moteur et les commente, sans jamais calculer.

Les références métier (`src/engine/references.ts`) sont des **valeurs d'exemple** à remplacer par celles de Fabien.

## Lancer en local

```bash
npm install
npm test          # tests du moteur de calcul
npm run dev       # http://localhost:3000
```

Pour l'assistant IA, définir `ANTHROPIC_API_KEY` dans `.env.local`.

## Prochaines étapes

1. Comptes clients et sauvegarde en base (Supabase, hébergement UE) ; aujourd'hui le projet est gardé dans le navigateur.
2. Paiement Stripe (1 fois / 3 fois), factures, CGV avec renonciation au droit de rétractation.
3. Entretien guidé par blocs avec l'IA, qui remplit les hypothèses.
4. Export PDF côté serveur et export Excel.
5. Espace administrateur pour que Fabien modifie les références métier.
6. Validation des calculs par un expert-comptable (TVA, statuts TNS / assimilé salarié, micro).
