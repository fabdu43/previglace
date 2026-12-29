import { type NextRequest } from 'next/server';
import { erreursProjet, type Projet } from '@/engine';
import { utilisateurEtAcces } from '@/lib/accesServeur';
import { executer } from '@/lib/db';
import { journaliser } from '@/lib/journal';
import { origineAcceptee } from '@/lib/redirection';

/**
 * Sauvegarde automatique du projet du client connecté (seulement le sien, seulement si son accès est ouvert).
 * Route stable d'une version du site à l'autre (une « server action » pouvait disparaître après une mise à jour).
 * Réponses : 200 { ok, erreurs? } ; 401 non connecté ; 503 panne passagère (le navigateur réessaie).
 */
export async function PUT(req: NextRequest) {
  try {
    if (!origineAcceptee(req)) return Response.json({ ok: false }, { status: 403 });
    const brut = await req.text();
    if (brut.length > 2_000_000) return Response.json({ ok: false, erreurs: ['Projet trop volumineux.'] });
    let corps: { id?: unknown; projet?: Projet };
    try {
      corps = JSON.parse(brut);
    } catch {
      return Response.json({ ok: false, erreurs: ['Projet illisible.'] });
    }
    const { utilisateur, acces } = await utilisateurEtAcces();
    if (!utilisateur) return Response.json({ ok: false }, { status: 401 });
    if (!acces.ok) return Response.json({ ok: false }, { status: 403 });
    // Valeurs absurdes (panier négatif, 40 jours dans un mois…) : refusées aussi côté serveur.
    let erreurs: string[];
    try {
      erreurs = erreursProjet(corps.projet as Projet);
    } catch {
      erreurs = ['Projet illisible.'];
    }
    if (erreurs.length) return Response.json({ ok: false, erreurs: erreurs.slice(0, 5) });
    const projet = corps.projet as Projet;
    const res = (await executer('UPDATE projets SET donnees = ?, nom = ? WHERE id = ? AND utilisateur_id = ?', [JSON.stringify(projet), String(projet.nom ?? '').slice(0, 255), String(corps.id ?? ''), utilisateur.id])) as { affectedRows?: number };
    return Response.json({ ok: (res.affectedRows ?? 0) === 1 });
  } catch (e) {
    await journaliser('sauvegarde du projet', e);
    return Response.json({ ok: false }, { status: 503 });
  }
}
