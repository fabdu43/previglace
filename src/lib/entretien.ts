/**
 * Entretien guidé : les questions du coach, posées une par une et dans l'ordre des blocs du cahier des charges.
 * Chaque réponse est enregistrée dans `projet.entretien` et le prévisionnel est reconstruit par le moteur
 * (jamais par l'IA). L'IA n'intervient que pour comprendre une réponse écrite avec ses mots et la commenter.
 *
 * ⚠️ Les valeurs de référence proposées (« si tu ne sais pas ») sont des repères provisoires,
 * à remplacer par les références métier de PréviGlace.
 */
import { appliquerComplements, questionsCouvertes, retirerRemplaces, type Complements } from './interview/complements';
import { MOIS_LONGS, type Projet } from '@/engine';
import { PRODUITS, libelleMateriel, materielDepuisBudget, normaliserMateriel, type LigneMateriel } from './materiel';
import { projetDepuisReponses, REPONSES_PAR_DEFAUT, type Reponses } from './diagnostic';

export type Bloc = 'toi' | 'concept' | 'marche' | 'activite' | 'investissement' | 'charges' | 'financement' | 'statut';

export const BLOCS: { id: Bloc; titre: string }[] = [
  { id: 'toi', titre: 'Toi, le porteur de projet' },
  { id: 'concept', titre: 'Ton concept' },
  { id: 'marche', titre: 'Ton emplacement et ton marché' },
  { id: 'activite', titre: 'Ton activité' },
  { id: 'investissement', titre: 'Tes investissements' },
  { id: 'charges', titre: 'Tes charges' },
  { id: 'financement', titre: 'Ton financement' },
  { id: 'statut', titre: 'Ton statut' },
];

/** Réponses de l'entretien : celles du diagnostic gratuit, plus ce qui sert au business plan. */
export interface ReponsesEntretien extends Reponses {
  prenom: string;
  parcours: string;
  experience: 'aucune' | 'formation' | 'salarie' | 'glacier';
  nomProjet: string;
  modes: string[]; // boutique, marches, stands, ambulant
  concept: string;
  ville: string;
  concurrence: string;
  commercial: string;
  fournisseurs: string;
  statut: 'micro' | 'ei' | 'sarl' | 'sas' | 'nsp';
  /** TVA : franchise en base, assujetti, ou pas encore décidé (le moteur prend alors le cas le plus courant pour le statut). */
  tva: 'franchise' | 'assujetti' | 'nsp';
  /** Entreprise individuelle : option pour l'impôt sur les sociétés. */
  optionIS: boolean;
}

export const ENTRETIEN_PAR_DEFAUT: ReponsesEntretien = {
  ...REPONSES_PAR_DEFAUT,
  prenom: '',
  parcours: '',
  experience: 'aucune',
  nomProjet: '',
  modes: ['boutique'],
  concept: '',
  ville: '',
  concurrence: '',
  commercial: '',
  fournisseurs: '',
  statut: 'nsp',
  tva: 'nsp',
  optionIS: false,
};

type Cle = keyof ReponsesEntretien;
export type Option = { v: string; l: string };

interface Base {
  id: Cle;
  bloc: Bloc;
  texte: string;
  /** Repère métier proposé au client, avec son origine. */
  aide?: string;
  /** Posée seulement si cette condition est vraie. */
  si?: (r: ReponsesEntretien) => boolean;
}
export type Question =
  | (Base & { type: 'texte'; court?: boolean; facultatif?: boolean })
  | (Base & { type: 'nombre'; unite: string; min: number; max: number; pas?: number })
  | (Base & { type: 'choix'; options: Option[] })
  | (Base & { type: 'multi'; options: Option[] })
  | (Base & { type: 'oui-non' })
  | (Base & { type: 'materiel' })
  | (Base & { type: 'mois' });

const a = (r: ReponsesEntretien, m: string) => r.modes.includes(m);

export const QUESTIONS: Question[] = [
  // 1. Toi
  { id: 'prenom', bloc: 'toi', type: 'texte', court: true, texte: 'On commence simple : comment tu t’appelles ?' },
  { id: 'experience', bloc: 'toi', type: 'choix', texte: 'Tu as déjà de l’expérience dans la glace ?', options: [
    { v: 'aucune', l: 'Aucune pour l’instant' }, { v: 'formation', l: 'J’ai suivi une formation glacier' },
    { v: 'salarie', l: 'J’ai travaillé chez un glacier' }, { v: 'glacier', l: 'J’ai déjà eu mon affaire' },
  ], aide: 'Le banquier regarde d’abord la personne. Sans expérience, une formation glacier rassure beaucoup.' },
  { id: 'parcours', bloc: 'toi', type: 'texte', texte: 'Raconte ton parcours en quelques lignes : ton métier actuel ou passé, ce qui te pousse vers la glace.', aide: 'Ce texte part dans la partie « Le porteur de projet » de ton business plan. Tu pourras le retoucher.' },

  // 2. Concept
  { id: 'nomProjet', bloc: 'concept', type: 'texte', court: true, facultatif: true, texte: 'Ton glacier a déjà un nom ?', aide: 'Pas encore de nom ? Laisse vide, on mettra « Mon projet de glacier ».' },
  { id: 'modes', bloc: 'concept', type: 'multi', texte: 'Où vas-tu vendre tes glaces ? Coche tout ce qui est prévu.', options: [
    { v: 'boutique', l: 'Une boutique' }, { v: 'marches', l: 'Des marchés' },
    { v: 'stands', l: 'Des stands en grande surface ou événements' }, { v: 'ambulant', l: 'En ambulant (triporteur, camion)' },
  ] },
  { id: 'concept', bloc: 'concept', type: 'texte', texte: 'Décris ton concept : glace italienne, glace à l’ancienne, sorbets, gaufres, boissons… et ton style (artisanal, haut de gamme, familial).', aide: 'Ce texte part dans la partie « Le projet » de ton business plan.' },
  { id: 'panierTTC', bloc: 'concept', type: 'nombre', unite: '€ TTC', min: 2, max: 30, pas: 0.5, texte: 'Combien un client dépense-t-il en moyenne chez toi ?', aide: 'Repère : 5 à 7 € en boutique (cornet 2 boules, un petit extra). Plus si tu vends des pots ou des coupes.' },

  // 3. Marché
  { id: 'ville', bloc: 'marche', type: 'texte', court: true, texte: 'Dans quelle ville ou quel secteur ?' },
  { id: 'zone', bloc: 'marche', type: 'choix', texte: 'Ta zone ressemble plutôt à quoi ?', options: [
    { v: 'bord-de-mer', l: 'Bord de mer, zone touristique' }, { v: 'centre-ville', l: 'Centre-ville' },
    { v: 'montagne', l: 'Montagne' }, { v: 'campagne', l: 'Campagne, petite ville' },
  ], aide: 'La zone règle la saisonnalité : en bord de mer, juillet et août font l’essentiel de l’année.' },
  { id: 'moisOuverture', bloc: 'marche', type: 'mois', texte: 'Ton premier mois d’ouverture ?', aide: 'Ouvert toute l’année : choisis janvier ici, puis décembre comme dernier mois.' },
  { id: 'moisFermeture', bloc: 'marche', type: 'mois', texte: 'Ton dernier mois travaillé (inclus) ?', aide: 'Si tu fermes le 1er septembre, choisis août. Si tu travailles encore une partie de septembre, choisis septembre : le logiciel le compte comme un petit mois.' },
  { id: 'concurrence', bloc: 'marche', type: 'texte', facultatif: true, texte: 'Quels glaciers sont déjà autour de toi, et qu’est-ce qui te rendra différent ?', aide: 'Le banquier pose toujours la question. Ce texte part dans « Le marché et la concurrence ».' },

  { id: 'commercial', bloc: 'marche', type: 'texte', texte: 'Comment vas-tu faire venir les clients, puis les faire revenir ? (enseigne, réseaux sociaux, carte de fidélité, partenariats, événements…)', aide: 'Ce texte part dans « Stratégie commerciale et communication ». Le banquier veut un plan concret, même simple.' },

  // 4. Activité
  { id: 'clientsJourEte', bloc: 'activite', type: 'nombre', unite: 'clients par jour', min: 10, max: 3000, si: (r) => a(r, 'boutique'), texte: 'Un jour moyen d’août, ton plus gros mois, combien de clients penses-tu servir en boutique ?', aide: 'Repère : 150 à 400 clients par jour en août dans une rue passante de station balnéaire, beaucoup moins en centre-ville de petite ville. Le moteur en déduit les autres mois : juin et septembre sont bien plus petits.' },
  { id: 'marchesParSemaine', bloc: 'activite', type: 'nombre', unite: 'marchés par semaine', min: 1, max: 14, si: (r) => a(r, 'marches'), texte: 'Combien de marchés par semaine en saison ?', aide: 'Repère : 2 à 4 marchés par semaine de mai à septembre.' },
  { id: 'joursStandsParAn', bloc: 'activite', type: 'nombre', unite: 'jours par an', min: 1, max: 200, si: (r) => a(r, 'stands'), texte: 'Combien de jours de stand par an (grandes surfaces, événements) ?', aide: 'La redevance n’est payée que les jours où tu es présent.' },
  { id: 'sortiesAmbulantParMoisEte', bloc: 'activite', type: 'nombre', unite: 'sorties par mois', min: 1, max: 31, si: (r) => a(r, 'ambulant'), texte: 'En plein été, combien de sorties en ambulant par mois ?' },

  // 5. Investissements
  { id: 'produits', bloc: 'investissement', type: 'multi', texte: 'Qu’est-ce que tu veux vendre ? Coche tout ce qui est prévu.', options: PRODUITS,
    aide: 'Ce sont tes produits qui décident du matériel : je te propose ensuite ce qui va avec.' },
  { id: 'materiel', bloc: 'investissement', type: 'materiel', texte: 'Voici le matériel qui va avec ton activité. Décoche ce que tu n’as pas, ajoute le reste, et pour chaque matériel indique combien, neuf ou d’occasion, le prix et si tu sais qui le répare.',
    aide: 'Méfie-toi d’un prix très bas : une machine d’occasion sans révision ni SAV peut coûter cher dès le premier été. Une panne un samedi d’août, c’est une journée de chiffre perdue.' },
  { id: 'fournisseurs', bloc: 'investissement', type: 'texte', facultatif: true, texte: 'Qui seront tes fournisseurs (bases et mix, fruits, cornets, emballages) ?', aide: 'Ce texte complète la partie « Moyens » du dossier, déjà préremplie avec ton local, ton matériel et ton équipe.' },
  { id: 'travaux', bloc: 'investissement', type: 'nombre', unite: '€ HT', min: 0, max: 300000, pas: 500, texte: 'Combien de travaux et d’agencement (local, comptoir, électricité, enseigne) ?', aide: 'Mets 0 si tu n’as pas de local à aménager.' },

  // 6. Charges
  { id: 'loyer', bloc: 'charges', type: 'nombre', unite: '€ par mois', min: 0, max: 20000, pas: 50, si: (r) => a(r, 'boutique'), texte: 'Quel loyer mensuel pour la boutique, charges comprises ?' },
  { id: 'saisonniersEte', bloc: 'charges', type: 'nombre', unite: 'personnes', min: 0, max: 20, texte: 'Combien de saisonniers en juin, juillet et août (en plus de toi) ?', aide: 'Repère : 1 à 3 en boutique en saison. Le moteur compte un mi-temps le reste de la saison.' },
  { id: 'remuneration', bloc: 'charges', type: 'nombre', unite: '€ par mois', min: 0, max: 10000, pas: 50, texte: 'Combien veux-tu te verser par mois ?', aide: 'En société (SASU, SARL) : ton salaire charges sociales comprises. En micro ou en entreprise individuelle : ce que tu prélèves pour vivre, les cotisations sont calculées à part. Ne te mets pas à zéro : le banquier veut voir que tu peux vivre de ton affaire.' },

  // 7. Financement
  { id: 'apport', bloc: 'financement', type: 'nombre', unite: '€', min: 0, max: 1000000, pas: 500, texte: 'Combien d’argent personnel mets-tu dans le projet ?', aide: 'Repère banque : un apport d’environ 20 à 30 % du besoin total.' },
  { id: 'pretHonneur', bloc: 'financement', type: 'nombre', unite: '€', min: 0, max: 100000, pas: 500, texte: 'As-tu (ou vas-tu demander) un prêt d’honneur ?', aide: 'Initiative France, Réseau Entreprendre… à 0 %, il renforce ton apport aux yeux du banquier. Mets 0 sinon.' },

  // 8. Statut
  { id: 'statut', bloc: 'statut', type: 'choix', texte: 'Tu as une idée du statut de ton entreprise ?', options: [
    { v: 'micro', l: 'Micro-entreprise' }, { v: 'ei', l: 'Entreprise individuelle' },
    { v: 'sarl', l: 'EURL ou SARL' }, { v: 'sas', l: 'SASU ou SAS' }, { v: 'nsp', l: 'Je ne sais pas encore' },
  ], aide: 'Le statut change les calculs : impôt sur les sociétés ou non, cotisations sur le chiffre d’affaires (micro) ou sur le revenu, rémunération ou prélèvements. Fais valider ton choix par un expert-comptable.' },
  { id: 'optionIS', bloc: 'statut', type: 'oui-non', si: (r) => r.statut === 'ei', texte: 'En entreprise individuelle, tu prends l’option pour l’impôt sur les sociétés ?', aide: 'Par défaut, une entreprise individuelle est à l’impôt sur le revenu. Si tu ne sais pas, réponds non.' },
  { id: 'tva', bloc: 'statut', type: 'choix', texte: 'Pour la TVA, tu seras en franchise (pas de TVA facturée) ou assujetti (tu factures la TVA et tu récupères celle de tes achats) ?', options: [
    { v: 'franchise', l: 'Franchise en base (pas de TVA)' }, { v: 'assujetti', l: 'Assujetti à la TVA' }, { v: 'nsp', l: 'Je ne sais pas : prends le cas le plus courant' },
  ], aide: 'Cas le plus courant : franchise en micro-entreprise, assujetti en société. La franchise n’est possible que sous 85 000 € de ventes par an (93 500 € au maximum).' },
];

const DEJA_PAR_DIAGNOSTIC: Cle[] = ['modes', 'panierTTC', 'zone', 'moisOuverture', 'moisFermeture', 'clientsJourEte', 'marchesParSemaine', 'joursStandsParAn', 'sortiesAmbulantParMoisEte', 'produits', 'travaux', 'loyer', 'saisonniersEte', 'remuneration', 'apport', 'pretHonneur'];
export { DEJA_PAR_DIAGNOSTIC };

export function lireReponses(projet: Projet): ReponsesEntretien {
  const brut = (projet.entretien?.reponses ?? {}) as Partial<ReponsesEntretien> & { ouverture?: string };
  const r = { ...ENTRETIEN_PAR_DEFAUT, ...brut };
  // Anciennes réponses (« toute l'année », « avril à septembre »…) : converties en mois.
  const ancienne = (brut as { fabrication?: string }).fabrication;
  if (!brut.produits && ancienne) r.produits = ancienne === 'les-deux' ? ['italienne', 'bac'] : ancienne === 'italienne' || ancienne === 'bac' || ancienne === 'achetee' ? [ancienne] : r.produits;
  if (brut.moisOuverture === undefined && brut.ouverture) {
    [r.moisOuverture, r.moisFermeture] = brut.ouverture === 'annee' ? [1, 12] : brut.ouverture === 'avril-septembre' ? [4, 9] : [3, 10];
  }
  // Les cases du diagnostic gratuit et les modes de vente doivent rester d'accord.
  if (!projet.entretien?.reponses?.modes) r.modes = (['boutique', 'marches', 'stands', 'ambulant'] as const).filter((m) => r[m]);
  return r;
}

export function questionsActives(r: ReponsesEntretien): Question[] {
  return QUESTIONS.filter((q) => !q.si || q.si(r));
}

/** Prochaine question à poser, ou null si l'entretien est terminé. */
export function prochaineQuestion(projet: Projet): Question | null {
  const r = lireReponses(projet);
  const faites = new Set(projet.entretien?.faites ?? []);
  const actives = questionsActives(r);
  // Une question que le client a demandé à modifier passe en premier.
  const courante = actives.find((q) => q.id === projet.entretien?.courante && !faites.has(q.id));
  // Les questions auxquelles l'interview a déjà répondu ne sont pas reposées.
  const couvertes = new Set(questionsCouvertes(projet.interview?.complements as Complements | undefined));
  return courante ?? actives.find((q) => !faites.has(q.id) && !couvertes.has(q.id)) ?? null;
}

export function avancement(projet: Projet): { faites: number; total: number } {
  const r = lireReponses(projet);
  const faites = new Set([...(projet.entretien?.faites ?? []), ...questionsCouvertes(projet.interview?.complements as Complements | undefined)]);
  const qs = questionsActives(r);
  return { faites: qs.filter((q) => faites.has(q.id)).length, total: qs.length };
}

/** Repère proposé quand le client ne sait pas : la valeur par défaut de l'entretien. */
export function valeurParDefaut(q: Question, r: ReponsesEntretien = ENTRETIEN_PAR_DEFAUT): unknown {
  if (q.type === 'materiel') return materielActuel(r);
  return ENTRETIEN_PAR_DEFAUT[q.id];
}

/** Le matériel détaillé s'il existe, sinon celui déduit du budget du diagnostic. */
export function materielActuel(r: ReponsesEntretien): LigneMateriel[] {
  return r.materiel ?? materielDepuisBudget(r.produits, r.modes.includes('ambulant'), r.materielBudget, r.materielEtat, r.materielSavConnu);
}

/** Vérifie et normalise une valeur pour une question. Retourne undefined si elle n'est pas acceptable. */
export function normaliser(q: Question, v: unknown): unknown {
  switch (q.type) {
    case 'texte': {
      if (typeof v !== 'string') return undefined;
      const t = v.trim().slice(0, q.court ? 80 : 2000);
      return t || q.facultatif ? t : undefined;
    }
    case 'nombre': {
      const n = typeof v === 'string' ? Number(v.replace(/\s/g, '').replace(',', '.')) : v;
      if (typeof n !== 'number' || !Number.isFinite(n) || n < q.min || n > q.max) return undefined;
      return Math.round(n * 100) / 100;
    }
    case 'choix':
      return typeof v === 'string' && q.options.some((o) => o.v === v) ? v : undefined;
    case 'multi': {
      if (!Array.isArray(v)) return undefined;
      const l = q.options.map((o) => o.v).filter((x) => v.includes(x));
      return l.length ? l : undefined;
    }
    case 'oui-non':
      return typeof v === 'boolean' ? v : undefined;
    case 'materiel':
      return normaliserMateriel(v);
    case 'mois': {
      const n = typeof v === 'string' ? Number(v) : v;
      return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 12 ? n : undefined;
    }
  }
}

export function libelleValeur(q: Question, v: unknown): string {
  if (q.type === 'choix') return q.options.find((o) => o.v === v)?.l ?? String(v);
  if (q.type === 'multi') return (v as string[]).map((x) => q.options.find((o) => o.v === x)?.l ?? x).join(', ');
  if (q.type === 'oui-non') return v ? 'Oui' : 'Non';
  if (q.type === 'materiel') return libelleMateriel(v as LigneMateriel[]);
  if (q.type === 'mois') return MOIS_LONGS[Number(v) - 1] ?? String(v);
  if (q.type === 'nombre') return `${Number(v).toLocaleString('fr-FR')} ${q.unite}`;
  return String(v) || '(rien pour l’instant)';
}

const EXPERIENCE: Record<ReponsesEntretien['experience'], string> = {
  aucune: '',
  formation: 'J’ai suivi une formation au métier de glacier.',
  salarie: 'J’ai déjà travaillé chez un glacier.',
  glacier: 'J’ai déjà dirigé une affaire de glace.',
};
const STATUT: Record<ReponsesEntretien['statut'], string> = {
  micro: 'Statut envisagé : micro-entreprise, à valider avec un expert-comptable.',
  ei: 'Statut envisagé : entreprise individuelle, à valider avec un expert-comptable.',
  sarl: 'Statut envisagé : EURL ou SARL, à valider avec un expert-comptable.',
  sas: 'Statut envisagé : SASU ou SAS, à valider avec un expert-comptable.',
  nsp: 'Statut juridique à définir avec un expert-comptable.',
};

/** Statut et TVA lus par le moteur de calcul. */
export function fiscalDepuisReponses(r: ReponsesEntretien): NonNullable<Projet['fiscal']> {
  return { statut: r.statut, optionIS: r.statut === 'ei' && r.optionIS, ...(r.tva !== 'nsp' ? { tva: r.tva } : {}) };
}

/**
 * Change le statut ou la TVA depuis « Mes hypothèses » : le moteur, les réponses de l'entretien
 * et le texte du dossier restent d'accord. Modifie le projet reçu (brouillon).
 */
export function changerFiscal(p: Projet, f: Partial<Pick<ReponsesEntretien, 'statut' | 'tva' | 'optionIS'>>): void {
  const r = { ...lireReponses(p), ...f };
  p.fiscal = fiscalDepuisReponses(r);
  const reponses = { ...(p.entretien?.reponses ?? {}), statut: r.statut, tva: r.tva, optionIS: r.optionIS };
  const faites = Array.from(new Set([...(p.entretien?.faites ?? []), ...Object.keys(f)]));
  p.entretien = { ...(p.entretien ?? {}), reponses, faites };
  p.textes = { ...(p.textes ?? {}), juridique: texteJuridique(r) };
}

/** Texte « Structure juridique » du dossier, à partir du statut et de la TVA. */
export function texteJuridique(r: ReponsesEntretien): string {
  const tva = r.tva === 'franchise' ? ' Franchise en base de TVA.' : r.tva === 'assujetti' ? ' Assujetti à la TVA.' : '';
  const is = r.statut === 'ei' ? (r.optionIS ? ' Option pour l’impôt sur les sociétés.' : ' Imposition à l’impôt sur le revenu.') : '';
  return STATUT[r.statut] + is + tva;
}

/**
 * Enregistre une réponse et reconstruit le prévisionnel à partir de toutes les réponses.
 * Les textes du business plan ne sont touchés que pour la question qui vient d'être répondue.
 */
export function repondre(projet: Projet, q: Question, valeur: unknown): Projet {
  const v = normaliser(q, valeur);
  if (v === undefined) throw new Error(`Réponse invalide pour ${q.id}`);
  const r: ReponsesEntretien = { ...lireReponses(projet), [q.id]: v };
  if (q.id === 'modes') for (const m of ['boutique', 'marches', 'stands', 'ambulant'] as const) r[m] = r.modes.includes(m);
  if (!r.modes.length) r.boutique = true;
  // Nouvelle activité : le matériel détaillé ne correspond plus, on le repropose.
  const fabricationChangee = q.id === 'produits' && JSON.stringify(v) !== JSON.stringify(lireReponses(projet).produits);
  if (fabricationChangee) r.materiel = undefined;

  const base = projetDepuisReponses(r);
  const textes = { ...(projet.textes ?? {}) };
  if (q.id === 'parcours' || q.id === 'experience') textes.porteur = [r.parcours, EXPERIENCE[r.experience]].filter(Boolean).join('\n\n');
  if (q.id === 'concept') textes.projet = r.concept;
  if (q.id === 'concurrence') textes.marche = r.concurrence;
  if (q.id === 'commercial') textes.commercial = r.commercial;
  if (q.id === 'statut' || q.id === 'tva' || q.id === 'optionIS') textes.juridique = texteJuridique(r);

  const faites = Array.from(new Set([...(projet.entretien?.faites ?? []), q.id])).filter((x) => !(fabricationChangee && x === 'materiel'));
  let nouveau: Projet = {
    ...base,
    nom: r.nomProjet || 'Mon projet de glacier',
    porteur: r.prenom,
    ville: r.ville,
    actionsCoach: projet.actionsCoach,
    textes,
    fiscal: fiscalDepuisReponses(r),
  };
  // Les chiffres précisés pendant l'interview IA sont réappliqués : une réponse ne les efface pas.
  // Les chiffres précisés pendant l'interview IA sont réappliqués, sauf celui que cette réponse remplace.
  if (projet.interview) {
    const complements = retirerRemplaces((projet.interview.complements ?? {}) as Complements, q.id);
    const interview = { ...projet.interview, complements: complements as Record<string, unknown> };
    nouveau = { ...appliquerComplements(nouveau, complements), interview };
  }
  return { ...nouveau, entretien: { reponses: { ...r }, faites, empreinte: empreinte(nouveau) } };
}

/** Empreinte des chiffres du projet (hors textes et entretien), pour savoir s'ils ont été modifiés ailleurs. */
export function empreinte(projet: Projet): string {
  const { textes: _t, entretien: _e, actionsCoach: _a, interview: _i, fiscal: _f, ...chiffres } = projet;
  const s = JSON.stringify(chiffres);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Vrai si des chiffres ont été changés hors de l'entretien (mode expert, coach) depuis la dernière réponse. */
export function modifieHorsEntretien(projet: Projet): boolean {
  const e = projet.entretien?.empreinte;
  return !!e && e !== empreinte(projet);
}

/** Revenir sur une question : elle sera reposée. */
export function revenirA(projet: Projet, id: Cle): Projet {
  const faites = (projet.entretien?.faites ?? []).filter((x) => x !== id);
  return { ...projet, entretien: { ...projet.entretien, reponses: projet.entretien?.reponses ?? {}, faites, courante: id } };
}

export function questionParId(id: string): Question | undefined {
  return QUESTIONS.find((q) => q.id === id);
}

/** Démarre l'entretien à partir des réponses du diagnostic gratuit (ces questions-là sont déjà traitées). */
export function entretienDepuisDiagnostic(r: Reponses): NonNullable<Projet['entretien']> {
  const modes = (['boutique', 'marches', 'stands', 'ambulant'] as const).filter((m) => r[m]);
  return { reponses: { ...r, modes }, faites: [...DEJA_PAR_DIAGNOSTIC] };
}

/** Projet du diagnostic gratuit, avec l'entretien déjà avancé et son empreinte. */
export function projetDiagnosticAvecEntretien(projet: Projet, r: Reponses): Projet {
  return { ...projet, entretien: { ...entretienDepuisDiagnostic(r), empreinte: empreinte(projet) } };
}
