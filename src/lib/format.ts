export const eur = (v: number) => `${(Math.round(v) || 0).toLocaleString('fr-FR')} €`;
/** En milliers d'euros ; un montant nul s'affiche « 0 » (jamais « -0 k€ »). */
export const keur = (v: number) => {
  const k = Math.round(v / 100) / 10 || 0;
  return k === 0 ? '0' : `${k.toLocaleString('fr-FR')} k€`;
};
export const pct = (v: number) => `${Math.round(v * 100)} %`;
