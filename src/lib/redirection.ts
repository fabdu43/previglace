/** N'accepte qu'un chemin interne (évite les redirections vers un autre site). */
export function cheminSur(suite: unknown, defaut = '/app'): string {
  if (typeof suite !== 'string') return defaut;
  if (!suite.startsWith('/') || suite.startsWith('//') || suite.startsWith('/\\')) return defaut;
  return suite;
}
