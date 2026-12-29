/** Envoie une erreur du navigateur au journal du serveur (au plus 5 par page). */
let envoyees = 0;
export function signalerErreur(e: unknown, contexte = ''): void {
  if (typeof window === 'undefined' || envoyees >= 5) return;
  envoyees++;
  const err = e instanceof Error ? e : new Error(String((e as { message?: unknown })?.message ?? e));
  const corps = JSON.stringify({ message: `${contexte}${err.message}`, pile: (err.stack ?? '').slice(0, 2000), chemin: location.pathname, ua: navigator.userAgent });
  try {
    navigator.sendBeacon?.('/api/erreur-client', new Blob([corps], { type: 'text/plain' })) || fetch('/api/erreur-client', { method: 'POST', body: corps, keepalive: true }).catch(() => {});
  } catch {
    /* rien */
  }
}
