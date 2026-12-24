'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Recharge la page après un délai (paiement pas encore confirmé par la banque). */
export function Recharger({ apres = 3000 }: { apres?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setTimeout(() => router.refresh(), apres);
    return () => clearTimeout(t);
  }, [router, apres]);
  return null;
}
