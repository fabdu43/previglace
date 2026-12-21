export const eur = (v: number) => `${Math.round(v).toLocaleString('fr-FR')} €`;
export const keur = (v: number) => `${(Math.round(v / 100) / 10).toLocaleString('fr-FR')} k€`;
export const pct = (v: number) => `${Math.round(v * 100)} %`;
