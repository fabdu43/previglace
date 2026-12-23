import Link from 'next/link';
import { CartesFormules } from '@/components/Formules';
import { modeDemo } from '@/lib/config';

export default function Accueil() {
  return (
    <>
      <header className="top">
        <div className="wrap">
          <Link href="/" className="logo">Prévi<span>Glace</span></Link>
          <span className="spacer" />
          {modeDemo ? (
            <Link href="/app" className="btn sm">Voir l’exemple</Link>
          ) : (
            <Link href="/connexion" className="btn sec sm">Me connecter</Link>
          )}
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <span className="tag">Pour les porteurs de projet glacier décidés à se lancer</span>
          <h1 style={{ marginTop: 12 }}>Ton dossier banque de glacier, construit avec les vrais chiffres du métier</h1>
          <p className="mut" style={{ fontSize: 19, maxWidth: 720 }}>
            Un moteur de calcul fait ton prévisionnel sur 3 ans, repère ce que ton banquier va te reprocher, et un coach IA t’aide à
            corriger avant ton rendez-vous.
          </p>
          <div className="row" style={{ marginTop: 20 }}>
            <Link href="/diagnostic" className="btn">Faire mon diagnostic gratuit</Link>
            <span className="small mut">3 minutes, sans inscription</span>
          </div>
        </section>
        <section className="grid g3" style={{ paddingBottom: 40 }}>
          <div className="card"><h3>Les chiffres du métier</h3><p className="mut">Saisonnalité, panier moyen, coût matière, prix des machines : des références issues de 17 ans de terrain.</p></div>
          <div className="card"><h3>Le regard du banquier</h3><p className="mut">Apport, trésorerie l’hiver, capacité de remboursement : l’outil te signale ce que la banque va regarder, avant elle.</p></div>
          <div className="card"><h3>Un coach pour tes mois difficiles</h3><p className="mut">Il repère les mois où ta trésorerie fond et chiffre les actions pour les passer : gaufres, boissons chaudes, bûches glacées…</p></div>
        </section>
        <section style={{ paddingBottom: 60 }}>
          <h2>Les formules</h2>
          <p className="mut">Paiement unique, sans abonnement. Si tu passes à une formule supérieure, ce que tu as déjà payé est déduit.</p>
          <CartesFormules lien={(f) => (modeDemo ? '/app' : `/inscription?formule=${f}`)} remiseMateriel={process.env.TEXTE_REMISE_MATERIEL || undefined} />
        </section>
      </main>
    </>
  );
}
