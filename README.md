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

## Diagnostic gratuit et formules

- **Diagnostic gratuit** (`/diagnostic`) : questionnaire à cases, calcul fait dans le navigateur par le moteur, **aucun appel à l'IA**
  (coût nul). Il montre le nombre de points faibles, en détaille un seul, floute les autres et affiche la trésorerie sans les solutions.
  Les réponses sont reprises dans l'espace client après l'achat.
- **Trois formules** (`src/lib/formules.ts`) : Dossier 149 €, Dossier + coaching 390 € (1 h de visio), Accompagnement 990 €.
  Montée en gamme avec déduction de ce qui a été payé, places limitées par mois pour les formules avec visio,
  paiement en 3 fois actif par défaut (`PAIEMENT_3X=non` pour le couper). L'IA n'est accessible qu'aux clients qui ont payé.

## Comptes clients et paiement

- **Comptes** (code maison, base MySQL / MariaDB du serveur) : inscription, connexion, mot de passe oublié par e-mail,
  confirmation d'adresse, mots de passe chiffrés (scrypt), sessions en cookie sécurisé, blocage après 5 essais ratés.
  Schéma : `db/schema.sql`. Un projet par client, enregistré automatiquement.
- **Stripe** : paiement unique en 1 fois, ou en 3 fois (abonnement mensuel arrêté automatiquement après la 3e échéance),
  codes promo, facture automatique, case CGV et renonciation au droit de rétractation (L221-28).
  Le webhook `/api/stripe/webhook` ouvre l'accès pour `DUREE_ACCES_MOIS` mois (12 par défaut) et le ferme après un remboursement.
- **E-mails** : envoyés en SMTP depuis une adresse @previglace.fr.
- Sans `DATABASE_URL`, le site tourne en **mode démo** (pas de compte, projet gardé dans le navigateur).

Variables à renseigner : voir `.env.example`. Mise en ligne pas à pas sur o2switch : `MISE-EN-LIGNE.md`.

## Lancer en local

```bash
npm install
npm test          # tests du moteur de calcul
npm run dev       # http://localhost:3000
```

Pour tester les comptes en local : une base MySQL ou MariaDB, `db/schema.sql` importé, et `DATABASE_URL` dans `.env.local`.
Pour l'assistant IA, définir `ANTHROPIC_API_KEY`.

## Prochaines étapes

1. Mise en ligne sur previglace.fr et tests de paiement de bout en bout (mode test Stripe).
2. CGV, mentions légales et politique de confidentialité définitives (trame dans `/cgv`).
3. Entretien guidé par blocs avec l'IA, qui remplit les hypothèses.
4. Export PDF côté serveur et export Excel.
5. Espace administrateur pour que Fabien modifie les références métier.
6. Validation des calculs par un expert-comptable (TVA, statuts TNS / assimilé salarié, micro).
