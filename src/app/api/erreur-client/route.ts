import { type NextRequest } from 'next/server';
import { journaliser } from '@/lib/journal';
import { origineAcceptee } from '@/lib/redirection';

/** Erreurs survenues dans le navigateur des clients, écrites dans le journal du serveur (limité, sans données de formulaire). */
let fenetre = 0, nombre = 0;

export async function POST(req: NextRequest) {
  if (!origineAcceptee(req)) return new Response(null, { status: 403 });
  const maintenant = Date.now();
  if (maintenant - fenetre > 60_000) { fenetre = maintenant; nombre = 0; }
  if (++nombre > 30) return new Response(null, { status: 429 });
  try {
    const brut = (await req.text()).slice(0, 8_000);
    const o = JSON.parse(brut) as Record<string, unknown>;
    const s = (k: string, n: number) => String(o[k] ?? '').slice(0, n);
    const chemin = s('chemin', 200).split('?')[0];
    const e = new Error(`${s('message', 500)} | ${s('ua', 200)}`);
    e.stack = `Error\n${s('pile', 2_000)}`;
    await journaliser(`navigateur ${chemin}`, e);
  } catch {
    /* rapport illisible : ignoré */
  }
  return new Response(null, { status: 204 });
}
