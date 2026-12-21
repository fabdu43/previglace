'use client';
import { useCallback, useEffect, useState } from 'react';
import { projetExemple, type Projet } from '@/engine';

const CLE = 'previglace:projet:v1';

/**
 * Projet de l'utilisateur, sauvegardé dans le navigateur.
 * (Étape suivante : sauvegarde en base de données par compte client.)
 */
export function useProjet() {
  const [projet, setProjet] = useState<Projet>(projetExemple);
  const [charge, setCharge] = useState(false);

  useEffect(() => {
    try {
      const brut = localStorage.getItem(CLE);
      if (brut) setProjet({ ...projetExemple(), ...JSON.parse(brut) });
    } catch {
      /* projet illisible : on garde l'exemple */
    }
    setCharge(true);
  }, []);

  useEffect(() => {
    if (charge) localStorage.setItem(CLE, JSON.stringify(projet));
  }, [projet, charge]);

  /** Modifie une copie du projet (style « brouillon »). */
  const maj = useCallback((fn: (p: Projet) => void) => {
    setProjet((prev) => {
      const copie = structuredClone(prev);
      fn(copie);
      return copie;
    });
  }, []);

  const reinitialiser = useCallback(() => setProjet(projetExemple()), []);

  return { projet, setProjet, maj, reinitialiser };
}
