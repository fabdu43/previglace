'use client';
import { useState, type FormEvent } from 'react';
import { signalerErreur } from './signalerErreur';

/**
 * Envoi fiable d'un formulaire <form method="post" action="/auth/…">.
 *
 * Sans JavaScript (page pas encore prête, script bloqué), le navigateur envoie le formulaire lui-même.
 * Avec JavaScript, l'envoi passe par fetch et ne peut plus afficher d'écran d'erreur :
 * - réseau coupé (4G qui décroche) ou site en redémarrage (mise à jour) : nouvel essai automatique
 *   pendant environ 2 minutes, et dès que le téléphone retrouve du réseau ;
 * - réponse de la route : { aller } → on y va ; si c'est la même page (erreur ou info), le message
 *   s'affiche sans recharger et les champs restent remplis ;
 * - toute autre surprise : on laisse le navigateur envoyer le formulaire normalement.
 */
const DELAIS = [1000, 2000, 3000, 5000, 8000, 10000, 10000, 10000, 10000, 10000, 10000, 10000, 10000, 10000];

export type EtatEnvoi = 'pret' | 'envoi' | 'reprise' | 'sans-reseau';

const attendre = (ms: number) =>
  new Promise<void>((ok) => {
    const fin = () => { clearTimeout(t); window.removeEventListener('online', fin); ok(); };
    const t = setTimeout(fin, ms);
    window.addEventListener('online', fin);
  });

export function useEnvoi(messages: Record<string, string>, initial: { erreur?: string; info?: string } = {}) {
  const [etat, setEtat] = useState<EtatEnvoi>('pret');
  const [code, setCode] = useState<{ erreur?: string; info?: string }>(initial);

  async function envoyer(form: HTMLFormElement): Promise<boolean> {
    const corps = new FormData(form);
    for (let i = 0; ; i++) {
      let res: Response | null = null;
      try {
        res = await fetch(form.action, { method: 'POST', body: corps, headers: { 'x-envoi': 'js' }, credentials: 'same-origin', cache: 'no-store' });
      } catch {
        res = null; // réseau coupé : nouvel essai
      }
      let r: { aller?: string } | null = null;
      if (res) r = await res.json().catch(() => null);
      if (res && res.ok && r?.aller) {
        const dest = new URL(r.aller, location.href);
        if (dest.origin === location.origin && dest.pathname === location.pathname) {
          setCode({ erreur: dest.searchParams.get('erreur') ?? undefined, info: dest.searchParams.get('info') ?? undefined });
          history.replaceState(null, '', dest.pathname + dest.search);
          setEtat('pret');
          return true;
        }
        location.assign(dest.href);
        return true;
      }
      if (res && res.status < 500 && !r) return false; // réponse inattendue : envoi classique
      if (i >= DELAIS.length) {
        const dest = r?.aller ? new URL(r.aller, location.href) : null;
        setCode({ erreur: dest?.searchParams.get('erreur') ?? 'reseau' });
        setEtat('pret');
        return true;
      }
      setEtat(navigator.onLine === false ? 'sans-reseau' : 'reprise');
      await attendre(DELAIS[i]);
    }
  }

  function onSubmit(ev: FormEvent<HTMLFormElement>) {
    if (etat !== 'pret') return ev.preventDefault();
    if (typeof fetch !== 'function' || typeof FormData !== 'function') return; // vieux navigateur : envoi classique
    ev.preventDefault();
    const form = ev.currentTarget;
    setCode({});
    setEtat('envoi');
    envoyer(form)
      .then((fait) => { if (!fait) HTMLFormElement.prototype.submit.call(form); })
      .catch((e) => { signalerErreur(e, 'envoi formulaire : '); HTMLFormElement.prototype.submit.call(form); });
  }

  const enAttente = etat === 'reprise' ? 'Le réseau ne répond pas, nouvel essai automatique…' : etat === 'sans-reseau' ? 'Ton appareil n’a plus de réseau : l’envoi repart tout seul dès qu’il revient.' : undefined;
  return {
    onSubmit,
    occupe: etat !== 'pret',
    erreur: code.erreur ? messages[code.erreur] ?? MESSAGES_COMMUNS[code.erreur] ?? MESSAGES_COMMUNS.serveur : undefined,
    info: enAttente ?? (code.info ? messages[code.info] : undefined),
  };
}

const MESSAGES_COMMUNS: Record<string, string> = {
  serveur: 'Le serveur n’a pas répondu malgré plusieurs essais. Tes informations sont toujours là : appuie de nouveau sur le bouton dans un instant.',
  reseau: 'Impossible de joindre le site depuis ton appareil malgré plusieurs essais. Tes informations sont toujours là : vérifie ta connexion internet puis appuie de nouveau sur le bouton.',
  origine: 'Envoi refusé par sécurité. Ouvre previglace.fr dans ton navigateur et recommence.',
};
