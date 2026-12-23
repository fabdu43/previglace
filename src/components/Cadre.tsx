import Link from 'next/link';

/** Mise en page des pages de compte (inscription, connexion, paiement). */
export function Cadre({ titre, children, large }: { titre: string; children: React.ReactNode; large?: boolean }) {
  return (
    <>
      <header className="top">
        <div className="wrap"><Link href="/" className="logo">Prévi<span>Glace</span></Link></div>
      </header>
      <main className="wrap" style={{ maxWidth: large ? 760 : 460, padding: '40px 20px 60px' }}>
        <h1 style={{ fontSize: 30 }}>{titre}</h1>
        {children}
      </main>
    </>
  );
}

export function Message({ erreur, info }: { erreur?: string; info?: string }) {
  if (erreur) return <div className="al bloquant" role="alert"><span className="pastille" aria-hidden /><div>{erreur}</div></div>;
  if (info) return <div className="al ok" role="status"><span className="pastille" aria-hidden /><div>{info}</div></div>;
  return null;
}
