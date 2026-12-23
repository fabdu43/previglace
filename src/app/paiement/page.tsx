import { redirect } from 'next/navigation';
import { Cadre } from '@/components/Cadre';
import { utilisateurEtAcces } from '@/lib/accesServeur';
import { dureeAccesMois } from '@/lib/acces';
import { modeDemo } from '@/lib/config';
import { PRIX, PRIX_AFFICHE_TTC } from '@/lib/stripe';
import { FormPaiement } from './FormPaiement';

export const metadata = { title: 'Paiement · PréviGlace' };

export default async function Page() {
  if (modeDemo) redirect('/app');
  const { utilisateur, acces } = await utilisateurEtAcces();
  if (!utilisateur) redirect('/connexion?suite=/paiement');
  const prenom = utilisateur.prenom;
  if (acces.ok) redirect('/app');
  const mois = dureeAccesMois();
  return (
    <Cadre titre={prenom ? `${prenom}, dernière étape` : 'Dernière étape'} large>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="card">
          <h2>Le forfait PréviGlace</h2>
          <ul className="mut" style={{ paddingLeft: 18 }}>
            <li>Ton prévisionnel sur 3 ans, calculé avec les chiffres du métier</li>
            <li>Le contrôle de ton matériel et le regard du banquier</li>
            <li>Le coach pour tes mois difficiles et l’assistant IA</li>
            <li>Ton dossier banque prêt à imprimer</li>
            <li>Accès pendant {mois} mois, pour finir, présenter et ajuster ton dossier</li>
          </ul>
          {acces.raison === 'expire' && <p className="small">Ton accès précédent est arrivé à son terme : tu peux le renouveler ici.</p>}
        </div>
        <div className="card">
          <FormPaiement prix={PRIX_AFFICHE_TTC} troisFoisPossible={!!PRIX.troisFois} />
        </div>
      </div>
    </Cadre>
  );
}
