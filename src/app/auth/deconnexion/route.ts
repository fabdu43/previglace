import { type NextRequest } from 'next/server';
import { fermerSession } from '@/lib/auth/session';
import { journaliser } from '@/lib/journal';
import { reponseFormulaire } from '@/lib/redirection';

/** Déconnexion (route classique, voir /auth/connexion). Même en cas de panne de la base, le cookie est effacé. */
export async function POST(req: NextRequest) {
  try {
    await fermerSession();
  } catch (e) {
    await journaliser('déconnexion', e);
  }
  return reponseFormulaire(req, '/');
}
