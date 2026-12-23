import { projetExemple, type Projet } from '@/engine';

/** Complète un projet enregistré avec les champs ajoutés depuis (compatibilité des anciennes sauvegardes). */
export function completerProjet(brut: unknown): Projet {
  const base = projetExemple();
  if (!brut || typeof brut !== 'object') return base;
  return { ...base, ...(brut as Partial<Projet>) };
}
