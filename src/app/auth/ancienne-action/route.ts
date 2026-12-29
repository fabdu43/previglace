import { NextRequest } from 'next/server';
import { journaliser } from '@/lib/journal';
import { cheminSur } from '@/lib/redirection';
import { POST as connexion } from '../connexion/route';
import { POST as inscription } from '../inscription/route';
import { POST as oubli } from '../mot-de-passe-oublie/route';
import { POST as nouveauMdp } from '../nouveau-mot-de-passe/route';
import { POST as paiement } from '../paiement/route';
import { POST as deconnexion } from '../deconnexion/route';
import { PUT as sauvegarde } from '../../api/projet/route';

/**
 * Demande venue d'une page d'une ANCIENNE version du site restée ouverte pendant une mise à jour
 * (son formulaire envoie encore une « server action », supprimée depuis le 29/12 ; voir proxy.ts).
 * On fait ce que la personne demandait avec les routes actuelles, puis on demande à son navigateur
 * de charger la page d'arrivée en entier (en-tête x-action-redirect, compris par l'ancienne page) :
 * elle arrive sur la nouvelle version, sans écran d'erreur.
 */
const ROUTES: [string, (r: NextRequest) => Promise<Response>][] = [
  ['/connexion', connexion],
  ['/inscription', inscription],
  ['/mot-de-passe-oublie', oubli],
  ['/nouveau-mot-de-passe', nouveauMdp],
  ['/paiement', paiement],
];

const aller = (chemin: string) =>
  new Response(null, { status: 200, headers: { 'x-action-redirect': `${chemin};replace`, 'content-type': 'text/plain', 'cache-control': 'no-store' } });

export async function POST(req: NextRequest) {
  const chemin = cheminSur(req.headers.get('x-chemin'), '/');
  const page = new URL(chemin, req.url).pathname;
  try {
    const entetes = new Headers(req.headers);
    entetes.set('x-envoi', 'js');
    entetes.delete('content-type');
    entetes.delete('content-length');
    const type = req.headers.get('content-type') ?? '';
    // Formulaire de l'ancienne page : champs « _1_email », « _1_motDePasse »… → champs normaux.
    if (type.startsWith('multipart/form-data')) {
      const brut = await req.formData();
      const f = new FormData();
      for (const [k, v] of brut) if (!k.includes('$')) f.append(k.replace(/^_\d+_/, ''), v);
      const route = ROUTES.find(([p]) => page === p)?.[1] ?? (page.startsWith('/app') ? deconnexion : null);
      if (!route) return aller(chemin);
      const r = await route(new NextRequest(new URL(page, req.url), { method: 'POST', headers: entetes, body: f }));
      const { aller: dest } = (await r.json().catch(() => ({}))) as { aller?: string };
      return aller(dest ?? chemin);
    }
    // Ancienne page /app : sauvegarde automatique (arguments [id, projet] en JSON) ou « Me déconnecter » (aucun argument).
    if (page.startsWith('/app')) {
      const args = JSON.parse(await req.text()) as unknown[];
      if (Array.isArray(args) && args.length === 0) {
        const r = await deconnexion(new NextRequest(new URL('/auth/deconnexion', req.url), { method: 'POST', headers: entetes }));
        const { aller: dest } = (await r.json().catch(() => ({}))) as { aller?: string };
        return aller(dest ?? '/');
      }
      if (Array.isArray(args) && typeof args[0] === 'string' && args[1] && typeof args[1] === 'object') {
        entetes.set('content-type', 'application/json');
        await sauvegarde(new NextRequest(new URL('/api/projet', req.url), { method: 'PUT', headers: entetes, body: JSON.stringify({ id: args[0], projet: args[1] }) }));
      }
    }
  } catch (e) {
    await journaliser(`ancienne page ${page}`, e);
  }
  return aller(chemin);
}
