import Link from 'next/link';
import { modeDemo } from '@/lib/config';

export default function Accueil() {
  return (
    <>
      <header className="top">
        <div className="wrap">
          <Link href="/" className="logo">Prévi<span>Glace</span></Link>
          <span className="spacer" />
          {modeDemo ? (
            <Link href="/app" className="btn sm">Ouvrir mon espace</Link>
          ) : (
            <>
              <Link href="/connexion" className="btn sec sm">Me connecter</Link>
              <Link href="/inscription" className="btn sm">Créer mon compte</Link>
            </>
          )}
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <span className="tag">Pour les porteurs de projet glacier décidés à se lancer</span>
          <h1 style={{ marginTop: 12 }}>Ton dossier banque de glacier, construit avec les vrais chiffres du métier</h1>
          <p className="mut" style={{ fontSize: 19, maxWidth: 720 }}>
            Un coach IA te pose les bonnes questions, un moteur de calcul fait les chiffres, et tu repars avec un prévisionnel sur 3 ans,
            un business plan et un dossier prêt à présenter à ton banquier.
          </p>
          <div className="row" style={{ marginTop: 20 }}>
            <Link href={modeDemo ? '/app' : '/inscription'} className="btn">{modeDemo ? 'Voir l’exemple « Les Glaces de Léa »' : 'Commencer mon dossier'}</Link>
          </div>
        </section>
        <section className="grid g3" style={{ paddingBottom: 48 }}>
          <div className="card"><h3>Les chiffres du métier</h3><p className="mut">Saisonnalité, panier moyen, coût matière, prix des machines : des références issues de 17 ans de terrain.</p></div>
          <div className="card"><h3>Le regard du banquier</h3><p className="mut">Apport, trésorerie l’hiver, capacité de remboursement : l’outil te signale ce que la banque va regarder, avant elle.</p></div>
          <div className="card"><h3>Un coach pour tes mois difficiles</h3><p className="mut">Il repère les mois où ta trésorerie fond et chiffre les actions pour les passer : gaufres, boissons chaudes, bûches glacées…</p></div>
        </section>
      </main>
    </>
  );
}
