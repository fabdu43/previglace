'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { projetExemple, type Projet } from '@/engine';
import { completerProjet } from './projet';
import { enregistrerProjet } from '@/app/app/actions';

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
    const t = setTimeout(async () => {
      try {
        const r = await enregistrerProjet(enLigne.id, projet);
        setSauvegarde(r.ok ? 'enregistre' : 'erreur');
        setErreurs(r.erreurs ?? []);
      } catch {
        setSauvegarde('erreur');
      }
    }, 1000);
    return () => clearTimeout(t);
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
