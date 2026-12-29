/** N'accepte qu'un chemin interne (évite les redirections vers un autre site). */
export function cheminSur(suite: unknown, defaut = '/app'): string {
  if (typeof suite !== 'string') return defaut;
  if (!suite.startsWith('/') || suite.startsWith('//') || suite.startsWith('/\\')) return defaut;
  return suite;
}

/**
 * Redirection avec un chemin relatif (« Location: /app »). Derrière le serveur d'o2switch,
 * l'adresse vue par Next est l'hôte interne (tulipier.o2switch.net:3000) : une URL absolue
 * construite depuis la requête enverrait le visiteur sur une page qui ne répond pas.
 */
export function redirectionInterne(chemin: string, status = 307): Response {
  return new Response(null, { status, headers: { Location: chemin } });
}

/**
 * Adresse publique du site pour une redirection absolue (le proxy de Next en exige une).
 * SITE_URL / NEXT_PUBLIC_SITE_URL si renseignées, sinon l'hôte transmis par le serveur web,
 * sinon l'adresse locale en développement, sinon https://previglace.fr.
 */
export function originePublique(req: { headers: Headers; nextUrl: { origin: string; hostname: string } }): string {
  const env = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL;
  if (env) return env.replace(/\/$/, '');
  const fwd = req.headers.get('x-forwarded-host')?.split(',')[0].trim();
  if (fwd && !fwd.includes('o2switch')) return `${req.headers.get('x-forwarded-proto')?.split(',')[0].trim() || 'https'}://${fwd}`;
  if (['localhost', '127.0.0.1'].includes(req.nextUrl.hostname)) return req.nextUrl.origin;
  return 'https://previglace.fr';
}

/** Formulaire ou rapport envoyé depuis ce site (en-tête Origin absent ou identique). Remplace la protection des server actions. */
export function origineAcceptee(req: { headers: Headers; nextUrl: { origin: string; hostname: string } }): boolean {
  const o = req.headers.get('origin');
  if (!o || o === 'null') return true;
  return o === originePublique(req) || /^https:\/\/(www\.)?previglace\.fr$/.test(o) || o === req.nextUrl.origin;
}

/**
 * Réponse d'un formulaire envoyé à une route /auth/… :
 * - envoi classique du navigateur (sans JavaScript) : redirection 303 vers `chemin` ;
 * - envoi par useEnvoi (en-tête x-envoi: js) : { aller: chemin } en JSON, et un statut 503 quand
 *   `reessayer` est vrai (panne passagère) pour que le navigateur renvoie tout seul.
 */
export function reponseFormulaire(req: { headers: Headers }, chemin: string, reessayer = false): Response {
  if (req.headers.get('x-envoi') === 'js') return Response.json({ aller: chemin }, { status: reessayer ? 503 : 200, headers: { 'cache-control': 'no-store' } });
  return redirectionInterne(chemin, 303);
}
