'use server';
import { erreursProjet, type Projet } from '@/engine';
import { utilisateurEtAcces } from '@/lib/accesServeur';
import { executer } from '@/lib/db';

/** Enregistre le projet du client connecté (seulement le sien, seulement si son accès est ouvert). */
export async function enregistrerProjet(id: string, projet: Projet): Promise<{ ok: boolean; erreurs?: string[] }> {
  const { utilisateur, acces } = await utilisateurEtAcces();
  if (!utilisateur || !acces.ok) return { ok: false };
  // Valeurs absurdes (panier négatif, 40 jours dans un mois…) : refusées aussi côté serveur.
  let erreurs: string[];
  try {
    erreurs = erreursProjet(projet);
  } catch {
    erreurs = ['Projet illisible.'];
  }
  if (erreurs.length) return { ok: false, erreurs: erreurs.slice(0, 5) };
  const json = JSON.stringify(projet);
  if (json.length > 2_000_000) return { ok: false };
  const res = (await executer('UPDATE projets SET donnees = ?, nom = ? WHERE id = ? AND utilisateur_id = ?', [json, String(projet.nom ?? '').slice(0, 255), id, utilisateur.id])) as { affectedRows?: number };
  return { ok: (res.affectedRows ?? 0) === 1 };
}
