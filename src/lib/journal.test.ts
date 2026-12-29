import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { journaliser, nettoyer } from './journal';

describe('journal des erreurs', () => {
  it('écrit l’erreur sans e-mail ni jeton', async () => {
    const f = join(mkdtempSync(join(tmpdir(), 'j-')), 'sous', 'erreurs.log');
    process.env.JOURNAL_ERREURS = f;
    const e = Object.assign(new Error('échec pour jean@ex.fr avec sk_test_abc123'), { code: 'PROTOCOL_CONNECTION_LOST' });
    await journaliser('connexion', e);
    const t = readFileSync(f, 'utf8');
    expect(t).toContain('[connexion] PROTOCOL_CONNECTION_LOST');
    expect(t).not.toContain('jean@ex.fr');
    expect(t).not.toContain('sk_test');
    delete process.env.JOURNAL_ERREURS;
    expect(nettoyer('a'.repeat(40))).toBe('[jeton]');
  });
});
