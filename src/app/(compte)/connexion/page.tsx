import { Cadre } from '@/components/Cadre';
import { cheminSur } from '@/lib/redirection';
import { FormConnexion } from '../Formulaires';

export const metadata = { title: 'Connexion · PréviGlace' };

export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string; erreur?: string }> }) {
  const p = await searchParams;
  return (
    <Cadre titre="Connexion">
      <FormConnexion suite={cheminSur(p.suite)} erreurLien={p.erreur === 'lien'} />
    </Cadre>
  );
}
