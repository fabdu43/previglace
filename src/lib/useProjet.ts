'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { projetExemple, type Projet } from '@/engine';
import { completerProjet } from './projet';

/**
 * Envoie le projet à /api/projet. Réseau coupé ou serveur en redémarrage : nouvel essai après 2, 5, 10, 20
 * puis 30 s (tant que la page est ouverte), et dès que l'appareil retrouve du réseau.
 */
async function enregistrer(id: string, projet: Projet, annule: () => boolean): Promise<{ ok: boolean; erreurs?: string[] }> {
  const delais = [2000, 5000, 10000, 20000];
  for (let i = 0; ; i++) {
    try {
      const res = await fetch('/api/projet', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, projet }), credentials: 'same-origin', cache: 'no-store' });
      if (res.status === 401) return { ok: false, erreurs: ['Ta session a expiré : reconnecte-toi pour enregistrer.'] };
      if (res.status < 500) return await res.json();
    } catch {
      /* réseau coupé : nouvel essai */
    }
    if (annule()) return { ok: true };
    await new Promise<void>((ok) => {
      const fin = () => { clearTimeout(t); window.removeEventListener('online', fin); ok(); };
      const t = setTimeout(fin, delais[i] ?? 30000);
      window.addEventListener('online', fin);
    });
    if (annule()) return { ok: true };
  }
}

const CLE = 'previglace:projet:v1';

export type EtatSauvegarde = 'local' | 'enregistre' | 'en-cours' | 'erreur';

/**
 * Projet de l'utilisateur.
 * - En ligne (`enLigne` fourni) : chargé depuis la base, enregistré automatiquement une seconde après chaque modification.
 * - Mode démo : gardé dans le navigateur.
 */
export function useProjet(enLigne?: { id: string; projet: Projet }) {
  const [projet, setProjet] = useState<Projet>(() => enLigne?.projet ?? projetExemple());
  const [sauvegarde, setSauvegarde] = useState<EtatSauvegarde>(enLigne ? 'enregistre' : 'local');
  const [charge, setCharge] = useState(!!enLigne);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const premier = useRef(true);

  // Mode démo : lecture du navigateur au démarrage.
  useEffect(() => {
    if (enLigne) return;
    try {
      const brut = localStorage.getItem(CLE);
      if (brut) setProjet(completerProjet(JSON.parse(brut)));
    } catch {
      /* sauvegarde illisible : on garde l'exemple */
    }
    setCharge(true);
  }, [enLigne]);

  useEffect(() => {
    if (!charge) return;
    if (!enLigne) {
      localStorage.setItem(CLE, JSON.stringify(projet));
      return;
    }
    if (premier.current) {
      premier.current = false;
      return;
    }
    setSauvegarde('en-cours');
    // Une modification plus récente annule l'envoi en attente (c'est elle qui sera enregistrée).
    let annule = false;
    const t = setTimeout(async () => {
      try {
        const r = await enregistrer(enLigne.id, projet, () => annule);
        if (annule) return;
        setSauvegarde(r.ok ? 'enregistre' : 'erreur');
        setErreurs(r.erreurs ?? []);
      } catch {
        if (!annule) setSauvegarde('erreur');
      }
    }, 1000);
    return () => { annule = true; clearTimeout(t); };
  }, [projet, charge, enLigne]);

  /** Modifie une copie du projet (style « brouillon »). */
  const maj = useCallback((fn: (p: Projet) => void) => {
    setProjet((prev) => {
      const copie = structuredClone(prev);
      fn(copie);
      return copie;
    });
  }, []);

  const reinitialiser = useCallback(() => setProjet(projetExemple()), []);

  return { projet, setProjet, maj, reinitialiser, sauvegarde, erreurs };
}
