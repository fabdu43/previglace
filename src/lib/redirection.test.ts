import { expect, it } from 'vitest';
import { cheminSur } from './redirection';

it('refuse les redirections externes', () => {
  expect(cheminSur('/paiement')).toBe('/paiement');
  expect(cheminSur('https://exemple.com')).toBe('/app');
  expect(cheminSur('//exemple.com')).toBe('/app');
  expect(cheminSur('/\\exemple.com')).toBe('/app');
  expect(cheminSur(null)).toBe('/app');
});
