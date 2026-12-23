import { redirect } from 'next/navigation';
import { modeDemo } from '@/lib/config';

export default function Layout({ children }: { children: React.ReactNode }) {
  // Sans base de données, pas de comptes : on montre directement l'exemple.
  if (modeDemo) redirect('/app');
  return children;
}
