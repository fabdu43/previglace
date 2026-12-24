import { Cadre } from '@/components/Cadre';

/** Affiché tout de suite au retour de Stripe, pendant que le serveur confirme le paiement. */
export default function Chargement() {
  return (
    <Cadre titre="Paiement validé">
      <p role="status" aria-live="polite">
        <span className="spinner" aria-hidden /> Ouverture de ton accès… ça prend quelques secondes, ne ferme pas la page.
      </p>
    </Cadre>
  );
}
