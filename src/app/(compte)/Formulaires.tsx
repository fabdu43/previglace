'use client';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { Message } from '@/components/Cadre';
import { motDePasseOublie, nouveauMotDePasse, type EtatFormulaire } from './actions';

const vide: EtatFormulaire = {};

const ERREURS_INSCRIPTION: Record<string, string> = {
  incomplet: 'Indique au moins ton prénom et ton e-mail.',
  email: 'Adresse e-mail invalide.',
  motdepasse: 'Choisis un mot de passe d’au moins 8 caractères.',
  existe: 'Un compte existe déjà avec cet e-mail. Connecte-toi.',
  serveur: 'Le serveur n’a pas répondu. Réessaie dans quelques secondes.',
  origine: 'Inscription refusée : recharge la page et réessaie.',
};

/** Formulaire HTML classique envoyé à /auth/inscription (voir FormConnexion). */
export function FormInscription({ formule, erreur }: { formule?: string; erreur?: string }) {
  const [enCours, setEnCours] = useState(false);
  return (
    <form method="post" action="/auth/inscription" className="grid" style={{ gap: 12 }} onSubmit={() => setEnCours(true)}>
      <Message erreur={erreur ? ERREURS_INSCRIPTION[erreur] ?? ERREURS_INSCRIPTION.serveur : undefined} />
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

const ERREURS_CONNEXION: Record<string, string> = {
  lien: 'Ce lien n’est plus valide. Connecte-toi ou redemande un e-mail.',
  identifiants: 'E-mail ou mot de passe incorrect.',
  bloque: 'Trop d’essais. Attends 15 minutes ou utilise « Mot de passe oublié ».',
  serveur: 'Le serveur n’a pas répondu. Réessaie dans quelques secondes.',
  origine: 'Connexion refusée : recharge la page et réessaie.',
};

/**
 * Formulaire HTML classique envoyé à /auth/connexion : il marche même si la page est restée ouverte
 * pendant une mise à jour du site, et même sans JavaScript.
 */
export function FormConnexion({ suite, erreur }: { suite?: string; erreur?: string }) {
  const [enCours, setEnCours] = useState(false);
  return (
    <form method="post" action="/auth/connexion" className="grid" style={{ gap: 12 }} onSubmit={() => setEnCours(true)}>
      <Message erreur={erreur ? ERREURS_CONNEXION[erreur] ?? ERREURS_CONNEXION.serveur : undefined} />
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
