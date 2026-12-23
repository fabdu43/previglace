import { describe, expect, it } from 'vitest';
import { accesDepuisSession, ajouterMois, dureeAccesMois, etatAcces, finPaiement3Fois, type SessionPayee } from './acces';

const session = (o: Partial<SessionPayee> = {}): SessionPayee => ({
  id: 'cs_test_1',
  mode: 'payment',
  payment_status: 'paid',
  amount_total: 29_900,
  customer: 'cus_1',
  subscription: null,
  client_reference_id: 'user-1',
  metadata: { app: 'previglace', user_id: 'user-1', renonciation_le: '2026-12-23T10:00:00.000Z' },
  ...o,
});

describe('dates', () => {
  it('ajoute des mois en restant dans le mois', () => {
    expect(ajouterMois(new Date('2026-01-31T12:00:00Z'), 1).toISOString()).toBe('2026-02-28T12:00:00.000Z');
    expect(ajouterMois(new Date('2026-12-23T08:00:00Z'), 12).toISOString()).toBe('2027-12-23T08:00:00.000Z');
  });
  it('durée par défaut 12 mois, réglable', () => {
    expect(dureeAccesMois({})).toBe(12);
    expect(dureeAccesMois({ DUREE_ACCES_MOIS: '6' })).toBe(6);
    expect(dureeAccesMois({ DUREE_ACCES_MOIS: 'abc' })).toBe(12);
  });
  it('3 fois : arrêt à la fin de la 3e période', () => {
    const debut = new Date('2026-12-23T08:00:00Z');
    expect(new Date(finPaiement3Fois(debut) * 1000).toISOString()).toBe('2027-03-23T08:00:00.000Z');
  });
});

describe('accès depuis Stripe', () => {
  const maintenant = new Date('2026-12-23T10:00:00Z');
  it('paiement en 1 fois : accès 12 mois', () => {
    const a = accesDepuisSession(session(), maintenant, 12)!;
    expect(a).toMatchObject({ user_id: 'user-1', statut: 'actif', mode_paiement: '1x', montant_ttc_centimes: 29_900 });
    expect(a.expire_le).toBe('2027-12-23T10:00:00.000Z');
    expect(a.renonciation_retractation_le).toBe('2026-12-23T10:00:00.000Z');
  });
  it('paiement en 3 fois : total des 3 échéances', () => {
    const a = accesDepuisSession(session({ mode: 'subscription', amount_total: 9_966, subscription: 'sub_1' }), maintenant, 12)!;
    expect(a.mode_paiement).toBe('3x');
    expect(a.montant_ttc_centimes).toBe(29_898);
    expect(a.stripe_subscription).toBe('sub_1');
  });
  it('pas d’accès si non payé ou sans client', () => {
    expect(accesDepuisSession(session({ payment_status: 'unpaid' }), maintenant)).toBeNull();
    expect(accesDepuisSession(session({ client_reference_id: null, metadata: null }), maintenant)).toBeNull();
  });
  it('ignore les paiements des autres sites du même compte Stripe', () => {
    expect(accesDepuisSession(session({ metadata: null }), maintenant)).toBeNull();
    expect(accesDepuisSession(session({ metadata: { user_id: 'user-1' } }), maintenant)).toBeNull();
    expect(accesDepuisSession(session({ metadata: { app: 'autre-site', user_id: 'user-1' } }), maintenant)).toBeNull();
  });
});

describe('état de l’accès', () => {
  const now = new Date('2027-06-01T00:00:00Z');
  it('actif, expiré, remboursé, absent', () => {
    expect(etatAcces({ statut: 'actif', expire_le: '2027-12-23T00:00:00Z' }, now).ok).toBe(true);
    expect(etatAcces({ statut: 'actif', expire_le: '2027-01-01T00:00:00Z' }, now)).toEqual({ ok: false, raison: 'expire' });
    expect(etatAcces({ statut: 'rembourse', expire_le: '2027-12-23T00:00:00Z' }, now)).toEqual({ ok: false, raison: 'rembourse' });
    expect(etatAcces(null, now)).toEqual({ ok: false, raison: 'aucun' });
  });
});
