'use client';
import Link from 'next/link';
import { Message } from '@/components/Cadre';
import { useEnvoi } from '@/lib/useEnvoi';

/*
 * Tous ces formulaires sont de vrais <form method="post"> envoyés à une route /auth/… :
 * sans JavaScript le navigateur les envoie lui-même ; avec JavaScript, useEnvoi les envoie
 * et réessaie tout seul si le réseau ou le serveur ne répond pas. Plus aucune « server action ».
 */

const ERREURS_INSCRIPTION: Record<string, string> = {
  incomplet: 'Indique au moins ton prénom et ton e-mail.',
  email: 'Adresse e-mail invalide.',
  motdepasse: 'Choisis un mot de passe d’au moins 8 caractères.',
  existe: 'Un compte existe déjà avec cet e-mail. Connecte-toi.',
};

export function FormInscription({ formule, erreur }: { formule?: string; erreur?: string }) {
  const e = useEnvoi(ERREURS_INSCRIPTION, { erreur });
  return (
    <form method="post" action="/auth/inscription" className="grid" style={{ gap: 12 }} onSubmit={e.onSubmit}>
      <Message erreur={e.erreur} info={e.info} />
      <input type="hidden" name="formule" value={formule ?? ''} />
      <div className="grid g2" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <label className="f">Prénom<input name="prenom" autoComplete="given-name" required /></label>
        <label className="f">Nom<input name="nom" autoComplete="family-name" /></label>
      </div>
      <label className="f">E-mail<input name="email" type="email" autoComplete="email" required /></label>
      <label className="f">Mot de passe (8 caractères minimum)<input name="motDePasse" type="password" autoComplete="new-password" minLength={8} required /></label>
      <button className="btn" type="submit" disabled={e.occupe}>{e.occupe ? 'Création…' : 'Créer mon compte et passer au paiement'}</button>
      <p className="small mut">Déjà un compte ? <Link href="/connexion">Connecte-toi</Link>.</p>
    </form>
  );
}

const ERREURS_CONNEXION: Record<string, string> = {
  lien: 'Ce lien n’est plus valide (il a peut-être déjà servi). Connecte-toi ou redemande un e-mail.',
  identifiants: 'E-mail ou mot de passe incorrect.',
  bloque: 'Trop d’essais. Attends 15 minutes ou utilise « Mot de passe oublié ».',
};

export function FormConnexion({ suite, erreur }: { suite?: string; erreur?: string }) {
  const e = useEnvoi(ERREURS_CONNEXION, { erreur });
  return (
    <form method="post" action="/auth/connexion" className="grid" style={{ gap: 12 }} onSubmit={e.onSubmit}>
      <Message erreur={e.erreur} info={e.info} />
      <input type="hidden" name="suite" value={suite ?? '/app'} />
      <label className="f">E-mail<input name="email" type="email" autoComplete="email" required /></label>
      <label className="f">Mot de passe<input name="motDePasse" type="password" autoComplete="current-password" required /></label>
      <button className="btn" type="submit" disabled={e.occupe}>{e.occupe ? 'Connexion…' : 'Me connecter'}</button>
      <p className="small mut"><Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link> · Pas encore de compte ? <Link href="/inscription">Inscris-toi</Link>.</p>
    </form>
  );
}

const MESSAGES_OUBLI: Record<string, string> = {
  envoye: 'Si un compte existe avec cette adresse, tu vas recevoir un e-mail pour choisir un nouveau mot de passe.',
};

export function FormOubli({ erreur, info }: { erreur?: string; info?: string }) {
  const e = useEnvoi(MESSAGES_OUBLI, { erreur, info });
  return (
    <form method="post" action="/auth/mot-de-passe-oublie" className="grid" style={{ gap: 12 }} onSubmit={e.onSubmit}>
      <Message erreur={e.erreur} info={e.info} />
      <label className="f">E-mail<input name="email" type="email" autoComplete="email" required /></label>
      <button className="btn" type="submit" disabled={e.occupe}>{e.occupe ? 'Envoi…' : 'Recevoir le lien'}</button>
    </form>
  );
}

const ERREURS_NOUVEAU: Record<string, string> = {
  motdepasse: 'Choisis un mot de passe d’au moins 8 caractères.',
};

export function FormNouveauMotDePasse({ jeton, erreur }: { jeton: string; erreur?: string }) {
  const e = useEnvoi(ERREURS_NOUVEAU, { erreur });
  return (
    <form method="post" action="/auth/nouveau-mot-de-passe" className="grid" style={{ gap: 12 }} onSubmit={e.onSubmit}>
      <Message erreur={e.erreur} info={e.info} />
      <input type="hidden" name="jeton" value={jeton} />
      <label className="f">Nouveau mot de passe<input name="motDePasse" type="password" autoComplete="new-password" minLength={8} required /></label>
      <button className="btn" type="submit" disabled={e.occupe}>{e.occupe ? 'Enregistrement…' : 'Enregistrer'}</button>
    </form>
  );
}

/** Bouton « Me déconnecter » de l'espace client. */
export function BoutonDeconnexion() {
  const e = useEnvoi({});
  return (
    <form method="post" action="/auth/deconnexion" className="noprint" onSubmit={e.onSubmit}>
      <button type="submit" className="btn sec sm" disabled={e.occupe}>{e.occupe ? 'Déconnexion…' : <><span className="lib-long">Me déconnecter</span><span className="lib-court">Déconnexion</span></>}</button>
    </form>
  );
}
