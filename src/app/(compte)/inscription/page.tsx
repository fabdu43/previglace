import { Cadre } from '@/components/Cadre';
import { FormInscription } from '../Formulaires';

export const metadata = { title: 'Créer mon compte · PréviGlace' };

export default function Page() {
  return (
    <Cadre titre="Crée ton compte">
      <p className="mut">Ensuite, tu règles le forfait et tu accèdes tout de suite à ton espace.</p>
      <FormInscription />
    </Cadre>
  );
}
