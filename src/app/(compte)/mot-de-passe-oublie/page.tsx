import { Cadre } from '@/components/Cadre';
import { FormOubli } from '../Formulaires';

export const metadata = { title: 'Mot de passe oublié · PréviGlace' };

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; info?: string }> }) {
  const { erreur, info } = await searchParams;
  return (
    <Cadre titre="Mot de passe oublié">
      <p className="mut">Indique ton e-mail, on t’envoie un lien pour en choisir un nouveau.</p>
      <FormOubli erreur={erreur} info={info} />
    </Cadre>
  );
}
