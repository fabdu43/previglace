import { redirect } from 'next/navigation';
import { Espace } from '@/components/Espace';
import { projetExemple } from '@/engine';
import { utilisateurEtAcces } from '@/lib/accesServeur';
import { modeDemo } from '@/lib/config';
import { supabaseServeur } from '@/lib/supabase/server';
import { completerProjet } from '@/lib/projet';

export const metadata = { title: 'Mon espace · PréviGlace' };

export default async function Page() {
  if (modeDemo) return <Espace />;

  const { userId, acces } = await utilisateurEtAcces();
  if (!userId) redirect('/connexion?suite=/app');
  if (!acces.ok) redirect('/paiement');

  const supabase = await supabaseServeur();
  let { data: ligne } = await supabase.from('projets').select('id, donnees').eq('user_id', userId).order('created_at').limit(1).maybeSingle();
  if (!ligne) {
    // Premier passage : on part du projet d'exemple, que le client remplace par ses chiffres.
    const projet = projetExemple();
    const { data, error } = await supabase.from('projets').insert({ user_id: userId, nom: projet.nom, donnees: projet }).select('id, donnees').single();
    if (error || !data) throw new Error('Création du projet impossible');
    ligne = data;
  }
  return <Espace enLigne={{ id: ligne.id, projet: completerProjet(ligne.donnees) }} expireLe={acces.expireLe.toISOString()} />;
}
