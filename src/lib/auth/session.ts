import 'server-only';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { executer, une, versSql } from '../db';
import { empreinteJeton, hacherMotDePasse, normaliserEmail, nouveauJeton, verifierMotDePasse } from './crypto';

export const COOKIE_SESSION = 'pg_session';
const DUREE_SESSION_JOURS = 30;
const JOUR = 24 * 3600 * 1000;

export interface Utilisateur {
  id: string;
  email: string;
  prenom: string;
  nom: string;
  email_verifie_le: Date | null;
}

// ---------- Comptes ----------

export async function creerUtilisateur(d: { email: string; motDePasse: string; prenom: string; nom: string }): Promise<{ ok: true; id: string } | { ok: false; raison: 'existe' }> {
  const email = normaliserEmail(d.email);
  if (await une('SELECT id FROM utilisateurs WHERE email = ?', [email])) return { ok: false, raison: 'existe' };
  const id = randomUUID();
  try {
    await executer('INSERT INTO utilisateurs (id, email, mot_de_passe_hash, prenom, nom) VALUES (?, ?, ?, ?, ?)', [id, email, await hacherMotDePasse(d.motDePasse), d.prenom, d.nom]);
  } catch (e) {
    if ((e as { code?: string }).code === 'ER_DUP_ENTRY') return { ok: false, raison: 'existe' };
    throw e;
  }
  return { ok: true, id };
}

/** Vérifie e-mail + mot de passe, avec blocage après 5 échecs en 15 minutes (par e-mail) ou 30 (par IP). */
export async function authentifier(emailBrut: string, motDePasse: string, ip: string): Promise<{ ok: true; id: string } | { ok: false; raison: 'identifiants' | 'bloque' }> {
  const email = normaliserEmail(emailBrut);
  const depuis = versSql(new Date(Date.now() - 15 * 60 * 1000));
  const t = await une<{ parEmail: number; parIp: number }>(
    'SELECT SUM(email = ?) AS parEmail, SUM(ip = ?) AS parIp FROM tentatives_connexion WHERE cree_le > ? AND (email = ? OR ip = ?)',
    [email, ip, depuis, email, ip],
  );
  if (Number(t?.parEmail ?? 0) >= 5 || Number(t?.parIp ?? 0) >= 30) return { ok: false, raison: 'bloque' };
  const u = await une<{ id: string; mot_de_passe_hash: string }>('SELECT id, mot_de_passe_hash FROM utilisateurs WHERE email = ?', [email]);
  // Même travail de calcul que l'utilisateur existe ou non.
  const ok = await verifierMotDePasse(motDePasse, u?.mot_de_passe_hash ?? 'scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAA');
  if (!u || !ok) {
    await executer('INSERT INTO tentatives_connexion (email, ip) VALUES (?, ?)', [email, ip]);
    return { ok: false, raison: 'identifiants' };
  }
  await executer('DELETE FROM tentatives_connexion WHERE email = ?', [email]);
  return { ok: true, id: u.id };
}

export async function changerMotDePasse(utilisateurId: string, motDePasse: string) {
  await executer('UPDATE utilisateurs SET mot_de_passe_hash = ? WHERE id = ?', [await hacherMotDePasse(motDePasse), utilisateurId]);
  // Déconnecte toutes les sessions existantes.
  await executer('DELETE FROM sessions WHERE utilisateur_id = ?', [utilisateurId]);
  await executer('DELETE t FROM tentatives_connexion t JOIN utilisateurs u ON u.email = t.email WHERE u.id = ?', [utilisateurId]);
}

export async function idParEmail(email: string): Promise<string | null> {
  return (await une<{ id: string }>('SELECT id FROM utilisateurs WHERE email = ?', [normaliserEmail(email)]))?.id ?? null;
}

// ---------- Sessions ----------

export async function ouvrirSession(utilisateurId: string) {
  const jeton = nouveauJeton();
  const expire = new Date(Date.now() + DUREE_SESSION_JOURS * JOUR);
  await executer('INSERT INTO sessions (id_hash, utilisateur_id, expire_le) VALUES (?, ?, ?)', [empreinteJeton(jeton), utilisateurId, versSql(expire)]);
  (await cookies()).set(COOKIE_SESSION, jeton, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', expires: expire });
}

/** Utilisateur connecté, ou null. Prolonge la session quand elle a plus de 15 jours. */
export async function utilisateurConnecte(): Promise<Utilisateur | null> {
  const jeton = (await cookies()).get(COOKIE_SESSION)?.value;
  if (!jeton) return null;
  const h = empreinteJeton(jeton);
  const r = await une<Utilisateur & { expire_le: Date }>(
    'SELECT u.id, u.email, u.prenom, u.nom, u.email_verifie_le, s.expire_le FROM sessions s JOIN utilisateurs u ON u.id = s.utilisateur_id WHERE s.id_hash = ?',
    [h],
  );
  if (!r) return null;
  const expire = new Date(r.expire_le);
  if (expire.getTime() <= Date.now()) {
    await executer('DELETE FROM sessions WHERE id_hash = ?', [h]);
    return null;
  }
  if (expire.getTime() - Date.now() < 15 * JOUR) {
    const nouvelle = new Date(Date.now() + DUREE_SESSION_JOURS * JOUR);
    await executer('UPDATE sessions SET expire_le = ? WHERE id_hash = ?', [versSql(nouvelle), h]);
    try {
      (await cookies()).set(COOKIE_SESSION, jeton, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', expires: nouvelle });
    } catch {
      /* lecture depuis un composant serveur : le cookie sera prolongé à la prochaine action */
    }
  }
  return { id: r.id, email: r.email, prenom: r.prenom, nom: r.nom, email_verifie_le: r.email_verifie_le };
}

export async function fermerSession() {
  const store = await cookies();
  const jeton = store.get(COOKIE_SESSION)?.value;
  // Le cookie est effacé même si la base ne répond pas.
  store.delete(COOKIE_SESSION);
  if (jeton) await executer('DELETE FROM sessions WHERE id_hash = ?', [empreinteJeton(jeton)]);
}

// ---------- Liens par e-mail ----------

export async function creerJetonEmail(utilisateurId: string, type: 'verification' | 'reinitialisation'): Promise<string> {
  const jeton = nouveauJeton();
  const duree = type === 'verification' ? 7 * JOUR : 3600 * 1000;
  await executer('DELETE FROM jetons WHERE utilisateur_id = ? AND type = ?', [utilisateurId, type]);
  await executer('INSERT INTO jetons (id_hash, utilisateur_id, type, expire_le) VALUES (?, ?, ?, ?)', [empreinteJeton(jeton), utilisateurId, type, versSql(new Date(Date.now() + duree))]);
  return jeton;
}

/** Consomme un lien (usage unique). Retourne l'utilisateur concerné, ou null si invalide ou expiré. */
export async function consommerJetonEmail(jeton: string, type: 'verification' | 'reinitialisation'): Promise<string | null> {
  const h = empreinteJeton(jeton);
  const r = await une<{ utilisateur_id: string; expire_le: Date }>('SELECT utilisateur_id, expire_le FROM jetons WHERE id_hash = ? AND type = ?', [h, type]);
  if (!r) return null;
  await executer('DELETE FROM jetons WHERE id_hash = ?', [h]);
  if (new Date(r.expire_le).getTime() <= Date.now()) return null;
  if (type === 'verification') await executer('UPDATE utilisateurs SET email_verifie_le = UTC_TIMESTAMP() WHERE id = ? AND email_verifie_le IS NULL', [r.utilisateur_id]);
  return r.utilisateur_id;
}

/** Vérifie un lien sans le consommer (affichage du formulaire de nouveau mot de passe). */
export async function jetonValide(jeton: string, type: 'verification' | 'reinitialisation'): Promise<boolean> {
  const r = await une<{ expire_le: Date }>('SELECT expire_le FROM jetons WHERE id_hash = ? AND type = ?', [empreinteJeton(jeton), type]);
  return !!r && new Date(r.expire_le).getTime() > Date.now();
}
