/**
 * Règles d'accès au logiciel : forfait unique, durée limitée, pas d'essai gratuit.
 * Fonctions pures, testées, utilisées par le webhook Stripe et par les pages protégées.
 * (`user_id` = identifiant de l'utilisateur dans la table `utilisateurs`.)
 */

import { estFormule, type Formule } from './formules';

/**
 * Marqueur posé dans les métadonnées de chaque paiement PréviGlace.
 * Le compte Stripe sert aussi à d'autres sites : toute session sans ce marqueur est ignorée.
 */
export const MARQUEUR_APP = 'previglace';

export type ModePaiement = '1x' | '3x' | 'offert';

export interface LigneAcces {
  user_id: string;
  statut: 'actif' | 'rembourse' | 'suspendu';
  formule: Formule;
  mode_paiement: ModePaiement;
  paye_le: string;
  expire_le: string;
  montant_ttc_centimes: number | null;
  stripe_checkout_session: string | null;
  stripe_customer: string | null;
  stripe_subscription: string | null;
  renonciation_retractation_le: string | null;
}

/** Durée d'accès en mois (12 par défaut, réglable par variable d'environnement). */
export function dureeAccesMois(env: Record<string, string | undefined> = process.env): number {
  const v = parseInt(env.DUREE_ACCES_MOIS ?? '', 10);
  return Number.isFinite(v) && v > 0 ? v : 12;
}

/** Ajoute des mois à une date, en restant au dernier jour du mois si besoin (31 janv. + 1 mois = 28/29 févr.). */
export function ajouterMois(date: Date, mois: number): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + mois, 1, date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()));
  const dernierJour = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(date.getUTCDate(), dernierJour));
  return d;
}

export type EtatAcces = { ok: true; expireLe: Date } | { ok: false; raison: 'aucun' | 'expire' | 'rembourse' | 'suspendu' };

export function etatAcces(ligne: Pick<LigneAcces, 'statut' | 'expire_le'> | null | undefined, maintenant = new Date()): EtatAcces {
  if (!ligne) return { ok: false, raison: 'aucun' };
  if (ligne.statut === 'rembourse') return { ok: false, raison: 'rembourse' };
  if (ligne.statut === 'suspendu') return { ok: false, raison: 'suspendu' };
  const expireLe = new Date(ligne.expire_le);
  if (!(expireLe > maintenant)) return { ok: false, raison: 'expire' };
  return { ok: true, expireLe };
}

/** Données utiles d'une session Stripe Checkout terminée (sous-ensemble typé à la main pour rester testable). */
export interface SessionPayee {
  id: string;
  mode: string; // 'payment' | 'subscription' | 'setup'
  payment_status: string; // 'paid' | 'unpaid' | 'no_payment_required'
  amount_total: number | null;
  customer: string | null;
  subscription: string | null;
  client_reference_id: string | null;
  metadata: Record<string, string> | null;
}

/**
 * Transforme une session Checkout payée en ligne d'accès.
 * Retourne null si la session ne donne pas (encore) droit à l'accès.
 * Paiement en 3 fois : `amount_total` est la première échéance, on enregistre le total des 3.
 */
export function accesDepuisSession(s: SessionPayee, maintenant = new Date(), mois = dureeAccesMois()): LigneAcces | null {
  if (s.metadata?.app !== MARQUEUR_APP) return null;
  const userId = s.client_reference_id ?? s.metadata?.user_id ?? null;
  if (!userId) return null;
  if (s.payment_status !== 'paid') return null;
  if (s.mode !== 'payment' && s.mode !== 'subscription') return null;
  const mode: ModePaiement = s.mode === 'subscription' ? '3x' : '1x';
  return {
    user_id: userId,
    statut: 'actif',
    formule: estFormule(s.metadata?.formule) ? s.metadata.formule : 'dossier',
    mode_paiement: mode,
    paye_le: maintenant.toISOString(),
    expire_le: ajouterMois(maintenant, mois).toISOString(),
    montant_ttc_centimes: s.amount_total === null ? null : mode === '3x' ? s.amount_total * 3 : s.amount_total,
    stripe_checkout_session: s.id,
    stripe_customer: s.customer,
    stripe_subscription: s.subscription,
    renonciation_retractation_le: s.metadata?.renonciation_le ?? null,
  };
}

/**
 * Paiement en 3 fois : l'abonnement mensuel doit s'arrêter après la 3e échéance.
 * Retourne la date (en secondes Unix) à passer à Stripe comme `cancel_at` (avec `proration_behavior: 'none'`) :
 * la fin de la 3e période mensuelle, pour que 3 factures exactement soient émises.
 */
export function finPaiement3Fois(debutPremierePeriode: Date): number {
  return Math.floor(ajouterMois(debutPremierePeriode, 3).getTime() / 1000);
}
