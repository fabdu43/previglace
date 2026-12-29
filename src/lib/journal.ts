/**
 * Journal des erreurs du serveur, dans un fichier hors du dossier serveur/ (remplacé à chaque mise à jour).
 * Par défaut ~/previglace/journal/erreurs.log en production, ou JOURNAL_ERREURS. Jamais d'e-mail, de mot de passe ni de jeton.
 */
import { appendFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

function chemin(): string | null {
  if (process.env.JOURNAL_ERREURS) return process.env.JOURNAL_ERREURS;
  return process.env.NODE_ENV === 'production' ? join(homedir(), 'previglace', 'journal', 'erreurs.log') : null;
}

/** Retire ce qui ressemble à une adresse e-mail ou à un jeton. */
export function nettoyer(t: string): string {
  return t.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[e-mail]').replace(/\b(sk|pk|rk|whsec)_[\w-]+/g, '[clé]').replace(/[A-Za-z0-9_-]{32,}/g, '[jeton]');
}

export async function journaliser(contexte: string, e: unknown): Promise<void> {
  const f = chemin();
  if (!f) return;
  const err = e instanceof Error ? e : new Error(String(e));
  const code = (err as { code?: string }).code;
  const ligne = `${new Date().toISOString()} [${contexte}] ${code ? `${code} ` : ''}${err.message}\n${(err.stack ?? '').split('\n').slice(1, 6).join('\n')}\n`;
  try {
    await mkdir(dirname(f), { recursive: true });
    await appendFile(f, nettoyer(ligne));
  } catch {
    /* le journal ne doit jamais faire tomber le site */
  }
}
