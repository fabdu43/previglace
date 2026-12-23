import { Cadre } from '@/components/Cadre';
import { FormOubli } from '../Formulaires';

export const metadata = { title: 'Mot de passe oublié · PréviGlace' };

export default function Page() {
  return (
    <Cadre titre="Mot de passe oublié">
      <p className="mut">Indique ton e-mail, on t’envoie un lien pour en choisir un nouveau.</p>
      <FormOubli />
    </Cadre>
  );
}
