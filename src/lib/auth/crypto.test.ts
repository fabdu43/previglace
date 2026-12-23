import { describe, expect, it } from 'vitest';
import { empreinteJeton, hacherMotDePasse, normaliserEmail, nouveauJeton, verifierMotDePasse } from './crypto';

describe('mots de passe', () => {
  it('vérifie le bon mot de passe et refuse les autres', async () => {
    const h = await hacherMotDePasse('Glace-à-la-vanille-2026');
    expect(h.startsWith('scrypt$')).toBe(true);
    expect(await verifierMotDePasse('Glace-à-la-vanille-2026', h)).toBe(true);
    expect(await verifierMotDePasse('glace-à-la-vanille-2026', h)).toBe(false);
    expect(await verifierMotDePasse('x', 'n’importe quoi')).toBe(false);
  });
  it('deux empreintes du même mot de passe diffèrent (sel)', async () => {
    expect(await hacherMotDePasse('abcdefgh')).not.toBe(await hacherMotDePasse('abcdefgh'));
  });
});

describe('jetons', () => {
  it('aléatoires et empreinte stable', () => {
    const j = nouveauJeton();
    expect(j).not.toBe(nouveauJeton());
    expect(empreinteJeton(j)).toHaveLength(64);
    expect(empreinteJeton(j)).toBe(empreinteJeton(j));
  });
  it('e-mail normalisé', () => {
    expect(normaliserEmail('  Lea@Exemple.FR ')).toBe('lea@exemple.fr');
  });
});
