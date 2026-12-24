import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Cadre } from '@/components/Cadre';
import { Recharger } from '@/components/Recharger';
import { enregistrerPaiement, paiementDejaEnregistre, utilisateurEtAcces } from '@/lib/accesServeur';
import { stripe } from '@/lib/stripe';

export const metadata = { title: 'Merci · PréviGlace' };

export default async function Page({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  const { utilisateur } = await utilisateurEtAcces();
  if (!utilisateur) redirect('/connexion?suite=/app');
  let ok = false;
  // Le webhook est souvent passé avant le retour : dans ce cas, pas besoin de réinterroger Stripe.
  if (session_id?.startsWith('cs_') && (await paiementDejaEnregistre(utilisateur.id, session_id))) ok = true;
  else if (session_id?.startsWith('cs_')) {
    const session = await stripe().checkout.sessions.retrieve(session_id);
    // On ne valide que la session de l'utilisateur connecté.
    if (session.client_reference_id === utilisateur.id) ok = await enregistrerPaiement(session);
  }
  return (
    <Cadre titre={ok ? 'Merci, ton accès est ouvert' : 'Paiement en cours de validation'}>
      {ok ? (
        <>
          <p>Ta facture arrive par e-mail. On peut construire ton dossier ensemble.</p>
          <Link className="btn" href="/app">Entrer dans mon espace</Link>
        </>
      ) : (
        <>
          <p role="status"><span className="spinner" aria-hidden /> Ton paiement est en cours de confirmation par la banque. La page se met à jour toute seule dans quelques secondes.</p>
          {session_id?.startsWith('cs_') && <Recharger />}
          <Link className="btn sec" href="/app">Aller à mon espace</Link>
        </>
      )}
    </Cadre>
  );
}
