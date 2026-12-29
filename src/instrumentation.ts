/** Erreurs non attrapées des pages, actions et routes : écrites dans le journal du serveur. */
export async function onRequestError(err: unknown, request: { path: string; method: string }) {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { journaliser } = await import('./lib/journal');
  await journaliser(`${request.method} ${request.path.split('?')[0]}`, err);
}
