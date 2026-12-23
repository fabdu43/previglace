import Link from 'next/link';
import { Cadre } from '@/components/Cadre';
import { jetonValide } from '@/lib/auth/session';
import { FormNouveauMotDePasse } from '../Formulaires';

export const metadata = { title: 'Nouveau mot de passe · PréviGlace' };

export default async function Page({ searchParams }: { searchParams: Promise<{ jeton?: string }> }) {
  const { jeton } = await searchParams;
  const ok = !!jeton && (await jetonValide(jeton, 'reinitialisation'));
  return (
    <Cadre titre="Choisis un nouveau mot de passe">
      {ok ? <FormNouveauMotDePasse jeton={jeton!} /> : <p>Ce lien n’est plus valide. <Link href="/mot-de-passe-oublie">Redemande un e-mail</Link>.</p>}
    </Cadre>
  );
}
