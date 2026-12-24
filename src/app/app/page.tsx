import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { Espace } from '@/components/Espace';
import { projetExemple } from '@/engine';
import { utilisateurEtAcces } from '@/lib/accesServeur';
import { modeDemo } from '@/lib/config';
import { executer, une } from '@/lib/db';
import { completerProjet } from '@/lib/projet';

export const metadata = { title: 'Mon espace · PréviGlace' };

export default async function Page() {
  if (modeDemo) return <Espace />;

  const { utilisateur, acces, deja } = await utilisateurEtAcces();
  if (!utilisateur) redirect('/connexion?suite=/app');
  if (!acces.ok) redirect('/paiement');

  let ligne = await une<{ id: string; donnees: string }>('SELECT id, donnees FROM projets WHERE utilisateur_id = ? ORDER BY cree_le LIMIT 1', [utilisateur.id]);
  if (!ligne) {
    // Premier passage : on part du projet d'exemple, que le client remplace par ses chiffres.
    const projet = projetExemple();
    ligne = { id: randomUUID(), donnees: JSON.stringify(projet) };
    await executer('INSERT INTO projets (id, utilisateur_id, nom, donnees) VALUES (?, ?, ?, ?)', [ligne.id, utilisateur.id, projet.nom, ligne.donnees]);
  }
  let donnees: unknown = null;
  try {
    donnees = JSON.parse(ligne.donnees);
  } catch {
    /* données illisibles : on repart de l'exemple */
  }
  return <Espace enLigne={{ id: ligne.id, projet: completerProjet(donnees) }} expireLe={acces.expireLe.toISOString()} formule={deja?.formule} lienVisio={process.env.LIEN_RESERVATION_VISIO || undefined} nomInscription={`${utilisateur.prenom} ${utilisateur.nom}`.trim() || undefined} />;
}
