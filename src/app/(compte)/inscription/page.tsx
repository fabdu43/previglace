import { Cadre } from '@/components/Cadre';
import { FormInscription } from '../Formulaires';

export const metadata = { title: 'Créer mon compte · PréviGlace' };

export default async function Page({ searchParams }: { searchParams: Promise<{ formule?: string }> }) {
  const { formule } = await searchParams;
  return (
    <Cadre titre="Crée ton compte">
      <p className="mut">Ensuite, tu choisis ta formule et tu accèdes tout de suite à ton espace.</p>
      <FormInscription formule={formule} />
    </Cadre>
  );
}
