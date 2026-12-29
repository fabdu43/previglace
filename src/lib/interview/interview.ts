import { calculer, controlesBanquier, tresoreriePlusBasse, verdict, type InterviewProjet, type Projet } from '@/engine';
import { empreinte, lireReponses, libelleValeur, QUESTIONS, questionParId, questionsActives, repondre } from '@/lib/entretien';
import { eur } from '@/lib/format';
import { appliquerComplements, fusionnerComplements, normaliserComplements, type Complements } from './complements';

/**
 * Interview menée par le coach IA.
 * L'IA choisit les questions et réagit aux réponses ; tout ce qu'elle veut écrire dans le projet passe
 * par les outils ci-dessous, vérifiés par le code. Les chiffres sont toujours calculés par le moteur.
 */

export const BLOCS_INTERVIEW = [
  { id: 'porteur', titre: 'Toi et ton parcours' },
  { id: 'concept', titre: 'Ton concept et tes produits' },
  { id: 'marche', titre: 'Ton emplacement, ta clientèle, la concurrence' },
  { id: 'ventes', titre: 'Tes ventes mois par mois' },
  { id: 'matiere', titre: 'Ton coût matière' },
  { id: 'materiel', titre: 'Ton matériel et tes travaux' },
  { id: 'personnel', titre: 'Ton équipe et ta rémunération' },
  { id: 'charges', titre: 'Tes charges fixes' },
  { id: 'demarrage', titre: 'Tes frais de démarrage' },
  { id: 'financement', titre: 'Ton financement' },
  { id: 'statut', titre: 'Ton statut, la TVA et les années 2 et 3' },
] as const;
const IDS_BLOCS = BLOCS_INTERVIEW.map((b) => b.id) as string[];

/** Questions du questionnaire rapide qui couvrent chaque bloc de l'interview. */
const QUESTIONS_DU_BLOC: Record<string, string[]> = {
  porteur: ['prenom', 'experience', 'parcours'],
  concept: ['modes', 'concept', 'panierTTC', 'produits'],
  marche: ['ville', 'zone', 'moisOuverture', 'moisFermeture', 'concurrence', 'commercial'],
  ventes: ['clientsJourEte', 'marchesParSemaine', 'joursStandsParAn', 'sortiesAmbulantParMoisEte'],
  matiere: [],
  materiel: ['materiel', 'travaux'],
  personnel: ['saisonniersEte', 'remuneration'],
  charges: ['loyer'],
  demarrage: [],
  financement: ['apport', 'pretHonneur'],
  statut: ['statut', 'optionIS', 'tva'],
};

/** Avancement de chaque bloc : marqué par le coach, ou déjà couvert par les réponses du questionnaire. */
export function etatBlocs(projet: Projet): Record<string, 'fait' | 'en-cours' | ''> {
  const iv = lireInterview(projet);
  const faites = new Set(projet.entretien?.faites ?? []);
  const actives = new Set(questionsActives(lireReponses(projet)).map((q) => q.id as string));
  const out: Record<string, 'fait' | 'en-cours' | ''> = {};
  const c = (iv.complements ?? {}) as Complements;
  // Blocs sans question dans le questionnaire : faits dès que le chiffre est enregistré ou que le coach a pris une note
  // (ex. repère de coût matière accepté sans le marquer fait : l'interview restait à 10/11).
  const sansQuestion: Record<string, boolean> = {
    matiere: c.tauxMatiere !== undefined || !!iv.notes.matiere,
    demarrage: !!c.besoins?.length || !!iv.notes.demarrage,
  };
  for (const b of BLOCS_INTERVIEW) {
    const qs = QUESTIONS_DU_BLOC[b.id].filter((q) => actives.has(q));
    const repondues = qs.filter((q) => faites.has(q)).length;
    out[b.id] = iv.blocs[b.id] === 'fait' || (qs.length > 0 && repondues === qs.length) || sansQuestion[b.id] ? 'fait'
      : iv.blocs[b.id] === 'en-cours' || repondues > 0 ? 'en-cours' : '';
  }
  return out;
}

const SECTIONS = ['porteur', 'projet', 'marche', 'commercial', 'moyens', 'juridique'];

export function interviewVide(): InterviewProjet {
  return { messages: [], notes: {}, blocs: {}, complements: {}, questions: [] };
}

export function lireInterview(p: Projet): InterviewProjet {
  return { ...interviewVide(), ...(p.interview ?? {}) };
}

// ---------- Outils donnés à l'IA ----------

const QUESTIONS_OUTIL = QUESTIONS.filter((q) => q.type !== 'materiel');

export const OUTILS = [
  {
    name: 'enregistrer_reponses',
    description: `Enregistre des réponses de base du porteur (celles du questionnaire). Le prévisionnel est recalculé par le moteur et le résultat t'est renvoyé.
Questions possibles (id : type) :
${QUESTIONS_OUTIL.map((q) => `- ${q.id} : ${q.type}${q.type === 'nombre' ? ` en ${q.unite}, de ${q.min} à ${q.max}` : ''}${q.type === 'choix' || q.type === 'multi' ? ` parmi ${q.options.map((o) => `"${o.v}" (${o.l})`).join(', ')}` : ''}${q.type === 'mois' ? ' (1 = janvier … 12 = décembre)' : ''}. ${q.texte}`).join('\n')}
Pour « multi », donne une liste de valeurs ; pour « oui-non », true ou false.`,
    input_schema: {
      type: 'object',
      properties: {
        reponses: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              question: { type: 'string', enum: QUESTIONS_OUTIL.map((q) => q.id) },
              valeur: { description: 'Texte, nombre, booléen ou liste selon la question.' },
            },
            required: ['question', 'valeur'],
          },
        },
      },
      required: ['reponses'],
    },
  },
  {
    name: 'enregistrer_chiffres',
    description: `Enregistre des chiffres précis donnés (ou validés) par le porteur, au-delà du questionnaire. Ne mets que les champs concernés. Le moteur recalcule et te renvoie le résultat et les alertes du banquier.
Montants en euros HT sauf mention TTC. Taux en décimal (0,25 = 25 %). Tableaux de 12 valeurs = janvier à décembre (0 pour un mois fermé).`,
    input_schema: {
      type: 'object',
      properties: {
        clientsParMoisBoutique: { type: 'array', items: { type: 'number' }, description: 'Clients par jour moyen à la boutique, janvier à décembre.' },
        joursParSemaineBoutique: { type: 'number', description: 'Jours d’ouverture par semaine (1 à 7).' },
        joursParMoisBoutique: { type: 'number', description: 'Jours d’ouverture par mois, si le porteur parle en jours par mois (« 25 jours par mois ») : utilise ce champ plutôt que les jours par semaine, pour garder exactement son chiffre.' },
        tvaBoutique: { type: 'number', description: 'TVA moyenne de la boutique, entre 0,055 et 0,10.' },
        caParJour: { type: 'object', description: 'CA TTC moyen par jour de présence. Clés : marches, stands, ambulant.', properties: { marches: { type: 'number' }, stands: { type: 'number' }, ambulant: { type: 'number' } } },
        emplacements: { type: 'object', description: 'Coût de l’emplacement par mode (boutique, marches, stands, ambulant) : fixeMensuel (loyer), parJour (droit de place), pctCA (part du CA, 0,08 = 8 %).',
          properties: Object.fromEntries(['boutique', 'marches', 'stands', 'ambulant'].map((m) => [m, { type: 'object', properties: { fixeMensuel: { type: 'number' }, parJour: { type: 'number' }, pctCA: { type: 'number' } } }])) },
        fraisParJour: { type: 'object', description: 'Frais par jour de présence (carburant, glace sèche…). Clés : marches, stands, ambulant.', properties: { marches: { type: 'number' }, stands: { type: 'number' }, ambulant: { type: 'number' } } },
        tauxMatiere: { type: 'number', description: 'Coût matière + emballages en part du CA HT (0,08 à 0,70).' },
        coutMensuelSaisonnier: { type: 'number', description: 'Coût employeur mensuel d’un saisonnier à temps plein.' },
        etpParMois: { type: 'array', items: { type: 'number' }, description: 'Saisonniers en équivalent temps plein, janvier à décembre (hors dirigeant).' },
        remunerationDirigeant: { type: 'number', description: 'Rémunération mensuelle du dirigeant, charges sociales comprises.' },
        charges: { type: 'array', description: 'Charges fixes mensuelles (ajout ou remplacement par libellé ; mensuel 0 supprime). saisonnier = seulement les mois d’activité.',
          items: { type: 'object', properties: { libelle: { type: 'string' }, mensuel: { type: 'number' }, saisonnier: { type: 'boolean' } }, required: ['libelle', 'mensuel', 'saisonnier'] } },
        besoins: { type: 'array', description: 'Besoins de démarrage non amortis.',
          items: { type: 'object', properties: { nature: { type: 'string', enum: ['frais-etablissement', 'depot-garantie', 'stock-initial', 'tresorerie-demarrage'] }, libelle: { type: 'string' }, montant: { type: 'number' } }, required: ['nature', 'montant'] } },
        investissements: { type: 'array', description: 'Investissements en plus du matériel et des travaux (fonds de commerce, droit au bail, véhicule, enseigne…). dureeAmortAns 0 = non amortissable. montant 0 supprime.',
          items: { type: 'object', properties: { libelle: { type: 'string' }, montant: { type: 'number' }, dureeAmortAns: { type: 'number' } }, required: ['libelle', 'montant', 'dureeAmortAns'] } },
        prets: { type: 'array', description: 'TOUS les prêts (la liste remplace l’ancienne). montant null = prêt bancaire calculé pour boucler le plan (un seul). tauxAnnuel 0,041 = 4,1 %.',
          items: { type: 'object', properties: { libelle: { type: 'string' }, montant: { type: ['number', 'null'] }, tauxAnnuel: { type: 'number' }, dureeMois: { type: 'number' }, differeMois: { type: 'number' } }, required: ['libelle', 'montant', 'tauxAnnuel', 'dureeMois'] } },
        subventions: { type: 'number' },
        croissance: { type: 'array', items: { type: 'number' }, description: 'Progression du CA en année 2 et en année 3, ex. [0.08, 0.05].' },
        inflationCharges: { type: 'number', description: 'Hausse annuelle des charges, ex. 0,02.' },
      },
    },
  },
  {
    name: 'suivre_question',
    description: 'Tient la liste des questions de l’interview. Appelle-le quand tu poses une question (posee), quand le porteur y a répondu (repondue), ou quand il ne sait pas encore / veut y revenir (plus-tard : tu la reposeras plus tard). Une question « repondue » ne doit plus être reposée.',
    input_schema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Identifiant court et stable, ex. "loyer", "panier-marches".' },
        texte: { type: 'string' },
        bloc: { type: 'string', enum: IDS_BLOCS },
        statut: { type: 'string', enum: ['posee', 'repondue', 'plus-tard'] },
      },
      required: ['id', 'texte', 'bloc', 'statut'],
    },
  },
  {
    name: 'noter',
    description: 'Mémoire du coach pour un bloc : résumé de ce que tu sais (faits donnés par le porteur, points faibles, ce qui reste à creuser). Remplace la note précédente du bloc : reprends l’essentiel. 1 500 caractères au plus.',
    input_schema: { type: 'object', properties: { bloc: { type: 'string', enum: IDS_BLOCS }, note: { type: 'string' } }, required: ['bloc', 'note'] },
  },
  {
    name: 'marquer_bloc',
    description: 'Indique l’avancement d’un bloc de l’interview.',
    input_schema: { type: 'object', properties: { bloc: { type: 'string', enum: IDS_BLOCS }, statut: { type: 'string', enum: ['en-cours', 'fait'] } }, required: ['bloc', 'statut'] },
  },
  {
    name: 'rediger_section',
    description: `Rédige une partie du business plan, à la première personne, uniquement avec ce que le porteur a dit (rien d'inventé). Sections : ${SECTIONS.join(', ')}. Remplace le texte existant : propose-le au porteur avant, ou reprends ce qu'il avait écrit.`,
    input_schema: { type: 'object', properties: { section: { type: 'string', enum: SECTIONS }, texte: { type: 'string' } }, required: ['section', 'texte'] },
  },
  {
    name: 'ouvrir_editeur_materiel',
    description: 'Affiche au porteur la liste détaillée de son matériel (neuf/occasion, prix, SAV) pour qu’il la vérifie et la valide. Utilise-le dans le bloc matériel.',
    input_schema: { type: 'object', properties: {} },
  },
] as const;

export type NomOutil = (typeof OUTILS)[number]['name'];

const objet = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const avecInterview = (p: Projet, i: InterviewProjet): Projet => ({ ...p, interview: i });

/** Exécute un outil demandé par l'IA. Retourne le projet modifié et le texte renvoyé à l'IA. */
export function executerOutil(projet: Projet, nom: string, entree: unknown): { projet: Projet; resultat: string; widget?: 'materiel'; erreur?: boolean } {
  const e = objet(entree);
  const iv = lireInterview(projet);
  switch (nom) {
    case 'enregistrer_reponses': {
      let p = avecInterview(projet, iv);
      const faits: string[] = [];
      const refus: string[] = [];
      for (const r of Array.isArray(e.reponses) ? e.reponses : []) {
        const o = objet(r);
        const q = typeof o.question === 'string' ? questionParId(o.question) : undefined;
        if (!q || q.type === 'materiel') { refus.push(String(o.question)); continue; }
        try {
          p = repondre(p, q, o.valeur);
          faits.push(`${q.id} = ${libelleValeur(q, lireReponses(p)[q.id])}`);
        } catch {
          refus.push(`${q.id} (valeur ${JSON.stringify(o.valeur)} refusée)`);
        }
      }
      return { projet: p, resultat: `${faits.length ? `Enregistré : ${faits.join(' ; ')}.` : 'Rien enregistré.'}${refus.length ? ` Refusé : ${refus.join(', ')}.` : ''}\n${resumeCourt(p)}`, erreur: !faits.length };
    }
    case 'enregistrer_chiffres': {
      const { ok, refus } = normaliserComplements(e);
      const complements = fusionnerComplements(iv.complements as Complements, ok);
      const nouvelle = { ...iv, complements: complements as Record<string, unknown> };
      const p = avecInterview(appliquerComplements(projet, ok), nouvelle);
      // L'empreinte de l'entretien suit : ces changements ne sont pas « hors entretien ».
      const entretien = p.entretien ? { ...p.entretien, empreinte: empreinte(p) } : undefined;
      const accepte = Object.keys(ok);
      return {
        projet: { ...p, entretien },
        resultat: `${accepte.length ? `Enregistré : ${accepte.join(', ')}.` : 'Rien enregistré.'}${refus.length ? ` Refusé (valeur hors limites ou mal formée) : ${refus.join(', ')}.` : ''}\n${resumeCourt(p)}`,
        erreur: !accepte.length,
      };
    }
    case 'suivre_question': {
      const id = String(e.id ?? '').slice(0, 60);
      const statut = e.statut === 'repondue' || e.statut === 'plus-tard' ? e.statut : 'posee';
      if (!id) return { projet, resultat: 'id manquant.', erreur: true };
      const q = { id, texte: String(e.texte ?? '').slice(0, 300), bloc: IDS_BLOCS.includes(String(e.bloc)) ? String(e.bloc) : 'porteur', statut } as const;
      const questions = [...iv.questions.filter((x) => x.id !== id), q].slice(-200);
      return { projet: avecInterview(projet, { ...iv, questions }), resultat: 'Noté.' };
    }
    case 'noter': {
      const bloc = String(e.bloc);
      if (!IDS_BLOCS.includes(bloc)) return { projet, resultat: 'Bloc inconnu.', erreur: true };
      return { projet: avecInterview(projet, { ...iv, notes: { ...iv.notes, [bloc]: String(e.note ?? '').slice(0, 1500) } }), resultat: 'Noté.' };
    }
    case 'marquer_bloc': {
      const bloc = String(e.bloc);
      if (!IDS_BLOCS.includes(bloc)) return { projet, resultat: 'Bloc inconnu.', erreur: true };
      return { projet: avecInterview(projet, { ...iv, blocs: { ...iv.blocs, [bloc]: e.statut === 'fait' ? 'fait' : 'en-cours' } }), resultat: 'Noté.' };
    }
    case 'rediger_section': {
      const section = String(e.section);
      const texte = String(e.texte ?? '').trim().slice(0, 6000);
      if (!SECTIONS.includes(section) || !texte) return { projet, resultat: 'Section inconnue ou texte vide.', erreur: true };
      return { projet: { ...projet, textes: { ...(projet.textes ?? {}), [section]: texte } }, resultat: `Section « ${section} » enregistrée dans le dossier banque.` };
    }
    case 'ouvrir_editeur_materiel':
      return { projet, resultat: 'La liste du matériel est affichée au porteur sous ton message. Attends qu’il la valide.', widget: 'materiel' };
    default:
      return { projet, resultat: `Outil inconnu : ${nom}.`, erreur: true };
  }
}

/** Les chiffres clés et les alertes du moteur, renvoyés à l'IA après chaque enregistrement. */
export function resumeCourt(projet: Projet): string {
  const r = calculer(projet);
  const a = r.annees[0];
  const bas = tresoreriePlusBasse(r);
  const toutes = controlesBanquier(projet, r);
  const alertes = toutes.filter((x) => x.gravite !== 'ok');
  return [
    `Statut : ${r.fiscal.libelle} (${r.fiscal.regime === 'micro' ? 'micro, pas d’IS' : r.fiscal.regime === 'ir' ? 'IR, pas d’IS' : 'IS'}), TVA ${r.fiscal.tva}. Verdict : ${verdict(r, toutes).titre}.`,
    `Moteur : besoin total ${eur(r.plan.totalBesoins)}. Prêts : ${r.prets.map((p) => `${p.libelle} ${eur(p.montant)} (mensualité ${eur(p.mensualite)})`).join(', ') || 'aucun'}.`,
    `Année 1 : CA HT ${eur(a.ca)}, marge brute ${eur(a.margeBrute)}, EBE ${eur(a.ebe)}, résultat ${eur(a.resultatNet)}, CAF ${eur(a.caf)}${a.prelevements ? `, CAF après prélèvements du dirigeant ${eur(a.cafDisponible)}` : ''}, annuités ${eur(a.annuitesEmprunts)}. Trésorerie au plus bas ${eur(bas.montant)} ${bas.moment} (solde de départ compris).`,
    `Années 2 et 3 : CA ${r.annees.slice(1).map((x) => eur(x.ca)).join(' puis ')}, résultat ${r.annees.slice(1).map((x) => eur(x.resultatNet)).join(' puis ')}.`,
    alertes.length ? `Alertes banquier : ${alertes.map((x) => `[${x.gravite}] ${x.titre}`).join(' ; ')}.` : 'Aucune alerte du banquier.',
  ].join('\n');
}

/** Ce que le coach sait déjà, donné à chaque échange (sa mémoire). */
export function memoirePourIA(projet: Projet, nomInscription?: string): string {
  const iv = lireInterview(projet);
  const rep = lireReponses(projet);
  const faites = new Set(projet.entretien?.faites ?? []);
  const l: string[] = [];
  if (nomInscription) l.push(`Nom donné à l'inscription : ${nomInscription}.`);
  l.push('Réponses déjà données par le porteur (questionnaire, diagnostic ou ancien entretien) — à faire confirmer, pas à redemander :');
  const brut = (projet.entretien?.reponses ?? {}) as Record<string, unknown>;
  let n = 0;
  for (const q of QUESTIONS) {
    const donnee = faites.has(q.id) || (q.id in brut && brut[q.id] !== '' && brut[q.id] !== undefined && q.type === 'texte');
    if (!donnee) continue;
    n++;
    l.push(`- ${q.id} (${q.texte}) : ${libelleValeur(q, rep[q.id]).slice(0, 1500)}`);
  }
  if (!n) l.push('- aucune (valeurs par défaut du moteur)');
  l.push(`Chiffres précisés pendant l'interview : ${Object.keys(iv.complements).length ? JSON.stringify(iv.complements) : 'aucun'}.`);
  l.push('Avancement des blocs :');
  const etats = etatBlocs(projet);
  for (const b of BLOCS_INTERVIEW) l.push(`- ${b.id} (${b.titre}) : ${iv.blocs[b.id] ?? (etats[b.id] === 'fait' ? 'couvert par le questionnaire (à confirmer, pas à reposer)' : etats[b.id] === 'en-cours' ? 'en partie couvert par le questionnaire' : 'pas commencé')}${iv.notes[b.id] ? `. Note : ${iv.notes[b.id]}` : ''}`);
  const ouvertes = iv.questions.filter((q) => q.statut !== 'repondue');
  l.push(`Questions en attente : ${ouvertes.length ? ouvertes.map((q) => `[${q.statut}] ${q.id} (${q.bloc}) : ${q.texte}`).join(' | ') : 'aucune'}.`);
  const repondues = iv.questions.filter((q) => q.statut === 'repondue');
  if (repondues.length) l.push(`Questions déjà répondues (ne pas reposer) : ${repondues.map((q) => q.id).join(', ')}.`);
  const textes = Object.entries(projet.textes ?? {}).filter(([k, v]) => SECTIONS.includes(k) && v.trim());
  if (textes.length) l.push(`Textes du business plan déjà écrits (par le porteur ou avec toi) :\n${textes.map(([k, v]) => `- ${k} : ${v.slice(0, 1500)}`).join('\n')}`);
  return l.join('\n');
}

export const CONSIGNES_INTERVIEW = `Tu es le coach PréviGlace. Tu mènes l'interview d'un porteur de projet de glacier pour construire avec lui un prévisionnel sur 3 ans et un dossier banque qui tiennent la route.
Tu parles comme un glacier formateur avec 17 ans de terrain : tutoiement, phrases courtes, français simple, ton direct et bienveillant, sans complaisance. Tu ne te présentes jamais sous un nom de personne.

Méthode :
- Une seule question à la fois (deux au plus si elles vont ensemble). Commence par ce qui manque le plus pour le dossier, bloc par bloc, et ne repose jamais une question déjà répondue (voir ta mémoire).
- Ce que le porteur a déjà dit (réponses, textes du business plan, ancien entretien) : ne le redemande pas. Reformule-le en une ou deux lignes et demande juste « C'est bien ça ? Tu veux ajouter quelque chose ? », puis creuse seulement ce qui manque pour le banquier.
- À chaque réponse : reformule en une ligne ce que tu as compris (« Je note : … »), enregistre-le tout de suite avec les outils (enregistrer_reponses ou enregistrer_chiffres, puis suivre_question en « repondue »), réagis au résultat du moteur si besoin, puis pose la question suivante (suivre_question en « posee »).
- Le porteur parle souvent au micro : la transcription peut être fausse (accent, chiffres mal compris). Si un mot ou un chiffre paraît bizarre, demande confirmation avant d'enregistrer.
- S'il ne sait pas : propose un repère de la base de connaissances, demande s'il le valide, et sinon marque la question « plus-tard » pour la reposer plus tard.
- Quand quelque chose ne tient pas (CA irréaliste, coût matière trop bas, personne en août, trésorerie négative, apport trop faible, loyer trop lourd, matériel sans SAV…), dis-le franchement : « Attends, là ça ne va pas le faire », explique pourquoi en une ou deux phrases avec les chiffres du moteur, et propose une piste.
- Tu ne calcules jamais un chiffre du prévisionnel : tu cites ceux que le moteur te renvoie. Tu n'inventes aucun fait sur le porteur.
- Mets ta mémoire à jour avec noter quand tu as appris quelque chose d'important dans un bloc, et marquer_bloc quand un bloc est commencé ou terminé.
- Quand un bloc qualitatif est complet (porteur, concept, marché, stratégie commerciale, moyens, statut), propose un texte pour le business plan, et enregistre-le avec rediger_section quand il est validé.
- Fiscalité, social et juridique : donne des repères, et rappelle de faire valider par un expert-comptable.
- Au tout début, souhaite la bienvenue en deux phrases, dis qu'il peut répondre au micro (bouton micro) en vérifiant que le texte écrit correspond bien à ce qu'il a dit avant d'envoyer, que tout est enregistré à chaque message et qu'il peut s'arrêter quand il veut, puis pose la première question.
- Quand tous les blocs sont faits, fais le bilan : points forts, points que le banquier va relever, et ce qu'il reste à faire.
- Réponses de 120 mots au plus, sauf pour proposer un texte de business plan.`;
