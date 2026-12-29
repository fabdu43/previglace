'use client';
import { useEffect } from 'react';
import { signalerErreur } from '@/lib/signalerErreur';

/** Écoute les erreurs JavaScript non attrapées de la page et les envoie au journal du serveur. */
export function SurveillanceErreurs() {
  useEffect(() => {
    const err = (ev: ErrorEvent) => signalerErreur(ev.error ?? ev.message);
    const rej = (ev: PromiseRejectionEvent) => signalerErreur(ev.reason, 'promesse : ');
    window.addEventListener('error', err);
    window.addEventListener('unhandledrejection', rej);
    return () => { window.removeEventListener('error', err); window.removeEventListener('unhandledrejection', rej); };
  }, []);
  return null;
}
