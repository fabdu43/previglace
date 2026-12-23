'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { Message } from '@/components/Cadre';
import { connecter, inscrire, motDePasseOublie, nouveauMotDePasse, type EtatFormulaire } from './actions';

const vide: EtatFormulaire = {};

export function FormInscription({ formule }: { formule?: string }) {
  const [etat, action, enCours] = useActionState(inscrire, vide);
  return (
    <form action={action} className="grid" style={{ gap: 12 }}>
      <Message {...etat} />
      <input type="hidden" name="formule" value={formule ?? ''} />
      <div className="grid g2" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <label className="f">Prénom<input name="prenom" autoComplete="given-name" required /></label>
        <label className="f">Nom<input name="nom" autoComplete="family-name" /></label>
      </div>
      <label className="f">E-mail<input name="email" type="email" autoComplete="email" required /></label>
      <label className="f">Mot de passe (8 caractères minimum)<input name="motDePasse" type="password" autoComplete="new-password" minLength={8} required /></label>
      <button className="btn" type="submit" disabled={enCours}>{enCours ? 'Création…' : 'Créer mon compte et passer au paiement'}</button>
      <p className="small mut">Déjà un compte ? <Link href="/connexion">Connecte-toi</Link>.</p>
    </form>
  );
}

export function FormConnexion({ suite, erreurLien }: { suite?: string; erreurLien?: boolean }) {
  const [etat, action, enCours] = useActionState(connecter, vide);
  return (
    <form action={action} className="grid" style={{ gap: 12 }}>
      <Message erreur={etat.erreur ?? (erreurLien ? 'Ce lien n’est plus valide. Connecte-toi ou redemande un e-mail.' : undefined)} />
      <input type="hidden" name="suite" value={suite ?? '/app'} />
      <label className="f">E-mail<input name="email" type="email" autoComplete="email" required /></label>
      <label className="f">Mot de passe<input name="motDePasse" type="password" autoComplete="current-password" required /></label>
      <button className="btn" type="submit" disabled={enCours}>{enCours ? 'Connexion…' : 'Me connecter'}</button>
      <p className="small mut"><Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link> · Pas encore de compte ? <Link href="/inscription">Inscris-toi</Link>.</p>
    </form>
  );
}

export function FormOubli() {
  const [etat, action, enCours] = useActionState(motDePasseOublie, vide);
  return (
    <form action={action} className="grid" style={{ gap: 12 }}>
      <Message {...etat} />
      <label className="f">E-mail<input name="email" type="email" autoComplete="email" required /></label>
      <button className="btn" type="submit" disabled={enCours}>Recevoir le lien</button>
    </form>
  );
}

export function FormNouveauMotDePasse({ jeton }: { jeton: string }) {
  const [etat, action, enCours] = useActionState(nouveauMotDePasse, vide);
  return (
    <form action={action} className="grid" style={{ gap: 12 }}>
      <Message {...etat} />
      <input type="hidden" name="jeton" value={jeton} />
      <label className="f">Nouveau mot de passe<input name="motDePasse" type="password" autoComplete="new-password" minLength={8} required /></label>
      <button className="btn" type="submit" disabled={enCours}>Enregistrer</button>
    </form>
  );
}
