import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { emails, versHtml } from './email';

describe('e-mails', () => {
  it('met le lien dans un bouton et échappe le texte', () => {
    const m = emails.bienvenue('Léa <b>', 'https://previglace.fr/auth/verifier?jeton=abc');
    const h = versHtml(m.texte);
    expect(h).toContain('href="https://previglace.fr/auth/verifier?jeton=abc"');
    expect(h).toContain('Léa &lt;b&gt;');
    expect(h).not.toContain('<b>,');
  });
});
