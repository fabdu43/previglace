import { Cadre } from '@/components/Cadre';
import { FormNouveauMotDePasse } from '../Formulaires';

export const metadata = { title: 'Nouveau mot de passe · PréviGlace' };

export default function Page() {
  return (
    <Cadre titre="Choisis un nouveau mot de passe">
      <FormNouveauMotDePasse />
    </Cadre>
  );
}
