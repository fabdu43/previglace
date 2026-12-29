import { redirect } from 'next/navigation';
import { Cadre } from '@/components/Cadre';
import { utilisateurEtAcces, venduesCeMois } from '@/lib/accesServeur';
import { modeDemo } from '@/lib/config';
import { estFormule, FORMULES, montantAPayer, ORDRE, paiement3FoisActif, placesParMois } from '@/lib/formules';
import { FormPaiement, type OffrePaiement } from './FormPaiement';

export const metadata = { title: 'Paiement · PréviGlace' };

export default async function Page({ searchParams }: { searchParams: Promise<{ formule?: string; changer?: string; erreur?: string }> }) {
  if (modeDemo) redirect('/app');
  const { utilisateur, acces, deja } = await utilisateurEtAcces();
  if (!utilisateur) redirect('/connexion?suite=/paiement');

  const offres: OffrePaiement[] = [];
  for (const id of ORDRE) {
    const prix = montantAPayer(id, deja);
    if (!prix) continue;
    const places = placesParMois(id);
    const restantes = places === null ? null : Math.max(0, places - (await venduesCeMois(id)));
    offres.push({ ...FORMULES[id], ...prix, placesRestantes: restantes });
  }
  if (offres.length === 0) redirect('/app');

  const { formule: demandee, changer, erreur } = await searchParams;
  // Formule déjà choisie (sur le site ou après le diagnostic) : on ne la redemande pas, on passe au paiement.
  const dejaChoisie = !changer && estFormule(demandee) && offres.some((o) => o.id === demandee);
  const choix = estFormule(demandee) && offres.some((o) => o.id === demandee) ? demandee : offres.find((o) => o.id === 'coaching')?.id ?? offres[0].id;
  const titre = dejaChoisie
    ? 'Dernière étape : ton paiement'
    : deja ? 'Passer à la formule supérieure' : utilisateur.prenom ? `${utilisateur.prenom}, choisis ta formule` : 'Choisis ta formule';

  return (
    <Cadre titre={titre} large>
      {deja && <p className="mut">Tu as la formule {FORMULES[deja.formule].nom} : ce que tu as déjà payé est déduit.</p>}
      {!deja && !acces.ok && acces.raison === 'expire' && <p className="mut">Ton accès précédent est arrivé à son terme : tu peux le renouveler ici.</p>}
      <FormPaiement offres={dejaChoisie ? offres.filter((o) => o.id === choix) : offres} choixInitial={choix} troisFoisPossible={paiement3FoisActif()} seule={dejaChoisie} erreur={erreur} />
    </Cadre>
  );
}
