import 'server-only';
import type Stripe from 'stripe';
import { accesDepuisSession, etatAcces, finPaiement3Fois, type EtatAcces } from './acces';
import { utilisateurConnecte, type Utilisateur } from './auth/session';
import { executer, une, versSql } from './db';
import { type DejaPaye, type Formule } from './formules';
import { stripe } from './stripe';

/** Utilisateur connecté et état de son accès. */
export async function utilisateurEtAcces(): Promise<{ utilisateur: Utilisateur | null; acces: EtatAcces; deja: DejaPaye | null }> {
  const utilisateur = await utilisateurConnecte();
  if (!utilisateur) return { utilisateur: null, acces: { ok: false, raison: 'aucun' }, deja: null };
  const ligne = await une<{ statut: 'actif' | 'rembourse' | 'suspendu'; formule: Formule; expire_le: Date; montant: number | null }>(
    'SELECT statut, formule, expire_le, montant_ttc_centimes AS montant FROM acces WHERE utilisateur_id = ?',
    [utilisateur.id],
  );
  const acces = etatAcces(ligne && { statut: ligne.statut, expire_le: new Date(ligne.expire_le).toISOString() });
  // Le montant déjà payé n'est déductible que si l'accès est en cours.
  const deja = acces.ok && ligne ? { formule: ligne.formule, montantCentimes: ligne.montant } : null;
  return { utilisateur, acces, deja };
}

/** Nombre de formules vendues ce mois-ci (pour limiter les places avec visio). */
export async function venduesCeMois(formule: Formule): Promise<number> {
  const debut = new Date();
  debut.setUTCDate(1);
  debut.setUTCHours(0, 0, 0, 0);
  const r = await une<{ n: number }>("SELECT COUNT(*) AS n FROM acces WHERE formule = ? AND statut = 'actif' AND paye_le >= ?", [formule, versSql(debut)]);
  return Number(r?.n ?? 0);
}

/**
 * Enregistre l'accès à partir d'une session Checkout payée. Idempotent : appelé par le webhook
 * et par la page de remerciement, le premier arrivé écrit, le second ne change rien.
 */
/** Vrai si cette session Stripe est déjà enregistrée pour cet utilisateur (par le webhook). */
export async function paiementDejaEnregistre(utilisateurId: string, sessionId: string): Promise<boolean> {
  const l = await une<{ s: string | null }>('SELECT stripe_checkout_session AS s FROM acces WHERE utilisateur_id = ?', [utilisateurId]);
  return l?.s === sessionId;
}

export async function enregistrerPaiement(session: Stripe.Checkout.Session): Promise<boolean> {
  const ligne = accesDepuisSession({
    id: session.id,
    mode: session.mode,
    payment_status: session.payment_status,
    amount_total: session.amount_total,
    customer: typeof session.customer === 'string' ? session.customer : session.customer?.id ?? null,
    subscription: typeof session.subscription === 'string' ? session.subscription : session.subscription?.id ?? null,
    client_reference_id: session.client_reference_id,
    metadata: session.metadata,
  });
  if (!ligne) return false;
  const deja = await une<{ s: string | null; montant: number | null }>('SELECT stripe_checkout_session AS s, montant_ttc_centimes AS montant FROM acces WHERE utilisateur_id = ?', [ligne.user_id]);
  if (deja?.s === session.id) return true;
  // Montée en gamme : on cumule ce qui a été payé (le forfait précédent a été déduit du prix).
  if (session.metadata?.montee === 'oui' && deja?.montant && ligne.montant_ttc_centimes !== null) ligne.montant_ttc_centimes += deja.montant;
  const d = (iso: string | null) => (iso ? versSql(new Date(iso)) : null);
  await executer(
    `INSERT INTO acces (utilisateur_id, statut, formule, mode_paiement, paye_le, expire_le, montant_ttc_centimes, stripe_checkout_session, stripe_customer, stripe_subscription, renonciation_retractation_le)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE statut = VALUES(statut), formule = VALUES(formule), mode_paiement = VALUES(mode_paiement), paye_le = VALUES(paye_le), expire_le = VALUES(expire_le),
       montant_ttc_centimes = VALUES(montant_ttc_centimes), stripe_checkout_session = VALUES(stripe_checkout_session), stripe_customer = VALUES(stripe_customer),
       stripe_subscription = VALUES(stripe_subscription), renonciation_retractation_le = VALUES(renonciation_retractation_le)`,
    [ligne.user_id, ligne.statut, ligne.formule, ligne.mode_paiement, d(ligne.paye_le), d(ligne.expire_le), ligne.montant_ttc_centimes, ligne.stripe_checkout_session, ligne.stripe_customer, ligne.stripe_subscription, d(ligne.renonciation_retractation_le)],
  );

  // Paiement en 3 fois : l'abonnement mensuel s'arrête tout seul après la 3e échéance.
  if (ligne.stripe_subscription) {
    const s = stripe();
    const sub = await s.subscriptions.retrieve(ligne.stripe_subscription);
    if (!sub.cancel_at) {
      await s.subscriptions.update(sub.id, { cancel_at: finPaiement3Fois(new Date(sub.start_date * 1000)), proration_behavior: 'none' });
    }
  }
  return true;
}

export async function marquerRembourse(customerId: string) {
  await executer("UPDATE acces SET statut = 'rembourse' WHERE stripe_customer = ?", [customerId]);
}
