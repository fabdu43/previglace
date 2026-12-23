import type { Metadata } from 'next';
import Link from 'next/link';
import { modeDemo } from '@/lib/config';
import { euros, FORMULES, type Formule } from '@/lib/formules';

// Texte de la page d'accueil validé par Fabien le 23/12/2026 (vouvoiement, visiteurs venus de Google).
// Mots-clés visés : prévisionnel glacier, business plan glacier, business plan vente de glace,
// logiciel prévisionnel, prévisionnel vendeur de glace, dossier banque.

const TITRE = 'Prévisionnel et business plan pour glacier et vendeur de glace';
const DESCRIPTION =
  'Logiciel de prévisionnel et de business plan pour ouvrir un glacier : boutique, glacier ambulant, marchés, stands. Diagnostic gratuit, prévisionnel sur 3 ans et dossier banque en PDF.';

export const metadata: Metadata = {
  title: { absolute: `${TITRE} | PréviGlace` },
  description: DESCRIPTION,
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
  openGraph: { title: TITRE, description: DESCRIPTION, url: '/', type: 'website', siteName: 'PréviGlace', locale: 'fr_FR' },
};

const FAQ: [string, string][] = [
  ['Dois-je connaître la comptabilité pour utiliser PréviGlace ?', 'Non. Vous répondez à des questions simples concernant votre activité. Le logiciel effectue les calculs et vous explique les résultats.'],
  ['Puis-je utiliser PréviGlace si je n’ai pas encore trouvé mon emplacement ?', 'Oui. Vous pouvez tester différentes hypothèses de loyer, d’investissement et de fréquentation avant de prendre une décision.'],
  ['Le logiciel fonctionne-t-il aussi pour les glaciers ambulants ?', 'Oui. PréviGlace tient compte des différents modes de vente, de leurs dépenses spécifiques et de leurs jours d’activité.'],
  ['Puis-je modifier mon dossier après un rendez-vous avec ma banque ?', 'Oui. Vous disposez de 12 mois pour modifier vos chiffres, tester de nouvelles hypothèses et générer un dossier actualisé.'],
  ['PréviGlace garantit-il l’obtention de mon prêt bancaire ?', 'Non. La décision appartient exclusivement à votre banque. PréviGlace vous aide à identifier les faiblesses de votre projet et à présenter un dossier cohérent, argumenté et préparé.'],
  ['Y a-t-il un abonnement ou des frais cachés ?', 'Non. Vous payez une seule fois pour l’offre choisie. Le paiement en trois fois est également possible.'],
];

const OFFRES: { id: Formule; pour: string; points: string[]; bouton: string; note?: string }[] = [
  {
    id: 'dossier',
    pour: 'Pour construire votre projet en toute autonomie.',
    points: ['Accès au logiciel complet pendant 12 mois', 'Coach IA spécialisé', 'Prévisionnel financier sur trois ans', 'Trois scénarios financiers', 'Analyse des points faibles', 'Contrôle du matériel', 'Business plan et dossier bancaire en PDF'],
    bouton: 'Construire mon dossier',
  },
  {
    id: 'coaching',
    pour: 'Pour bénéficier du regard d’un professionnel expérimenté avant de vous lancer.',
    points: ['Tout le contenu de l’offre Dossier', 'Une heure de visioconférence avec Fabien Gris', 'Relecture de votre projet', 'Conseils personnalisés et recommandations'],
    bouton: 'Faire relire mon projet',
  },
  {
    id: 'accompagnement',
    pour: 'Pour ne pas être seul dans les grandes décisions de votre projet.',
    points: ['Tout le contenu de l’offre Dossier', 'Premier rendez-vous : cadrage de votre projet', 'Deuxième rendez-vous : analyse et relecture de votre dossier', 'Troisième rendez-vous : préparation de votre entretien bancaire', 'Accès direct à Fabien Gris pendant trois mois'],
    bouton: 'Me faire accompagner',
    note: 'Places limitées pour garantir un accompagnement personnalisé.',
  },
];

function donneesStructurees(site: string) {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'PréviGlace',
      url: site,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      inLanguage: 'fr-FR',
      description: DESCRIPTION,
      offers: OFFRES.map((o) => ({ '@type': 'Offer', name: FORMULES[o.id].nom, price: (FORMULES[o.id].prixCentimes / 100).toFixed(2), priceCurrency: 'EUR', url: `${site}/inscription?formule=${o.id}` })),
      creator: { '@type': 'Person', name: 'Fabien Gris' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ.map(([q, r]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r } })),
    },
  ];
}

const Diag = ({ sec }: { sec?: boolean }) => (
  <Link href="/diagnostic" className={`btn${sec ? ' sec' : ''}`} style={{ fontSize: 17, padding: '14px 26px' }}>Faire mon diagnostic gratuit</Link>
);

export default function Accueil() {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || 'https://previglace.fr').replace(/\/$/, '');
  const lienOffre = (f: Formule) => (modeDemo ? '/app' : `/inscription?formule=${f}`);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(donneesStructurees(site)).replace(/</g, '\\u003c') }} />
      <header className="top">
        <div className="wrap">
          <Link href="/" className="logo">Prévi<span>Glace</span></Link>
          <span className="spacer" />
          <nav className="liens small" aria-label="Sections">
            <a href="#fonctionnalites">Le logiciel</a>
            <a href="#offres">Tarifs</a>
            <a href="#questions">Questions</a>
          </nav>
          {modeDemo ? <Link href="/app" className="btn sm">Voir l’exemple</Link> : <Link href="/connexion" className="btn sec sm">Me connecter</Link>}
        </div>
      </header>

      <main className="accueil">
        <section className="hero wrap">
          <h1>{TITRE}</h1>
          <p className="accroche">PréviGlace est le logiciel qui vous aide à faire votre prévisionnel sur 3 ans et votre business plan de glacier.</p>
          <ul className="coches obtenu">
            <li><b>Un coach IA</b> spécialisé dans la glace, qui vous guide étape par étape</li>
            <li><b>Votre prévisionnel sur 3 ans</b>, calculé avec la saisonnalité du métier, en 3 scénarios</li>
            <li><b>Les mois difficiles repérés</b>, avec des solutions chiffrées pour les passer</li>
            <li><b>Le contrôle de votre matériel</b> : capacité, prix, occasion, SAV, entretien</li>
            <li><b>Le regard du banquier</b> : les objections repérées avant votre rendez-vous</li>
            <li><b>Votre business plan et votre dossier banque</b> prêts à imprimer en PDF</li>
          </ul>
          <div className="row" style={{ marginTop: 22 }}><Diag /></div>
          <p className="small mut" style={{ marginTop: 10 }}>Sans engagement • Aucun abonnement • Aucun besoin de connaissances en comptabilité</p>
        </section>

        <section className="bande">
          <div className="wrap etroit">
            <p className="accroche" style={{ marginTop: 0 }}>Vous rêvez d’ouvrir un glacier. Mais pourra-t-il vous faire vivre&nbsp;?</p>
            <p>Découvrez si votre projet tient la route avant d’investir vos économies, d’acheter votre matériel ou de rencontrer votre banquier.</p>
            <h2>Les erreurs les plus coûteuses se font souvent avant même d’ouvrir votre glacier</h2>
            <p>Ouvrir un glacier, ce n’est pas simplement acheter une machine, trouver un emplacement et vendre de bonnes glaces.</p>
            <ul className="questions">
              <li>Combien de glaces devez-vous vendre chaque jour pour gagner votre vie&nbsp;?</li>
              <li>Aurez-vous suffisamment d’argent pour passer l’hiver&nbsp;?</li>
              <li>Votre machine pourra-t-elle suivre la demande en plein mois d’août&nbsp;?</li>
              <li>Votre investissement est-il trop important par rapport à vos ventes&nbsp;?</li>
              <li>Votre apport personnel sera-t-il suffisant pour rassurer votre banque&nbsp;?</li>
            </ul>
            <p><b>Une erreur d’estimation peut vous coûter plusieurs milliers d’euros.</b> Mieux vaut découvrir les faiblesses de votre projet aujourd’hui que six mois après votre ouverture.</p>
            <p>C’est précisément pour cette raison que PréviGlace a été créé.</p>
          </div>
        </section>

        <section className="wrap etroit bloc">
          <h2>Diagnostic gratuit : découvrez si votre projet de glacier tient la route</h2>
          <p>Répondez à quelques questions simples sur votre future activité et obtenez immédiatement une première vision de votre projet&nbsp;:</p>
          <ul className="coches">
            <li>Votre budget de départ</li>
            <li>Votre chiffre d’affaires estimé</li>
            <li>Le montant que vous devez vendre pour couvrir vos dépenses</li>
            <li>Votre trésorerie, mois par mois</li>
            <li>Le nombre de points faibles détectés dans votre projet, dont un vous sera expliqué gratuitement</li>
          </ul>
          <p className="mut">Que vous souhaitiez ouvrir une boutique, vendre sur les marchés, exploiter un glacier ambulant ou installer un stand dans un centre commercial, PréviGlace s’adapte à votre activité.</p>
          <Diag />
        </section>

        <section id="fonctionnalites" className="bande">
          <div className="wrap bloc">
            <h2>Bien plus qu’un logiciel de prévisionnel : le copilote de votre projet de glacier</h2>
            <div className="grid g2" style={{ marginTop: 20 }}>
              <article className="card">
                <h3>Un coach qui connaît le métier de glacier</h3>
                <p className="mut">Vous ne savez pas par où commencer&nbsp;? Votre coach IA spécialisé dans la glace vous pose les bonnes questions, dans le bon ordre, et vous accompagne étape par étape.</p>
              </article>
              <article className="card">
                <h3>Sachez combien vous devez vendre pour en vivre</h3>
                <p className="mut">PréviGlace calcule automatiquement vos prévisions financières sur trois ans, en tenant compte des particularités du métier et notamment de la saisonnalité. Testez trois scénarios&nbsp;: prudent, réaliste et optimiste.</p>
              </article>
              <article className="card">
                <h3>Anticipez les mois difficiles</h3>
                <p className="mut">En août, votre caisse se remplit. Mais que se passe-t-il en novembre, en janvier ou en février&nbsp;? PréviGlace identifie les mois où vous risquez de manquer d’argent et vous propose des solutions chiffrées pour améliorer votre situation.</p>
              </article>
              <article className="card">
                <h3>Évitez les mauvaises surprises avec votre matériel</h3>
                <p className="mut">Une machine trop petite peut vous faire perdre des ventes. Une machine trop chère peut fragiliser votre projet. PréviGlace examine vos choix&nbsp;: capacité de production, matériel neuf ou d’occasion, prix d’achat, service après-vente, contrat d’entretien et disponibilité d’un frigoriste à proximité.</p>
              </article>
              <article className="card">
                <h3>Découvrez les objections de votre banquier avant votre rendez-vous</h3>
                <p className="mut">Apport personnel insuffisant, prévisions de ventes trop ambitieuses, manque de trésorerie en hiver… Grâce à son contrôle «&nbsp;Regard du banquier&nbsp;», PréviGlace repère les faiblesses susceptibles de soulever des objections et vous aide à les corriger.</p>
              </article>
              <article className="card">
                <h3>Un logiciel adapté à toutes les façons de vendre des glaces</h3>
                <ul className="mut" style={{ margin: 0, paddingLeft: 18 }}>
                  <li>Boutique de glaces artisanales</li>
                  <li>Glacier ambulant</li>
                  <li>Marchés et foires</li>
                  <li>Stands en grandes surfaces</li>
                  <li>Événements et festivals</li>
                  <li>Emplacements avec une redevance payée uniquement les jours de présence</li>
                </ul>
              </article>
            </div>
          </div>
        </section>

        <section className="wrap etroit bloc">
          <h2>Repartez avec votre business plan et votre dossier prêts pour la banque</h2>
          <p>Votre business plan est rédigé, vos prévisions sont calculées et votre dossier de financement est prêt à être imprimé au format PDF.</p>
          <p className="mut">Vous pouvez modifier votre projet pendant 12 mois, sans frais supplémentaires.</p>
        </section>

        <section className="bande">
          <div className="wrap etroit bloc">
            <h2>Un logiciel créé par quelqu’un qui connaît vraiment votre futur métier</h2>
            <p><b>Je suis Fabien Gris.</b> Depuis 17 ans, j’accompagne les entrepreneurs qui souhaitent se lancer dans le métier de la glace.</p>
            <ul className="coches">
              <li>Plus de 1&nbsp;000 machines à glace vendues</li>
              <li>Formateur spécialisé dans le métier de glacier</li>
              <li>Auteur du livre <i>Le Business de la Glace</i></li>
              <li>Créateur d’une chaîne YouTube consacrée aux métiers de la glace</li>
            </ul>
            <p>J’ai vu de très beaux projets réussir. Mais j’ai également vu des entrepreneurs rencontrer des difficultés qui auraient pu être évitées avec une meilleure préparation.</p>
            <p>J’ai créé PréviGlace pour mettre cette expérience à votre disposition, avant que vous n’engagiez votre argent.</p>
            <p><b>Mon objectif n’est pas de vous vendre du rêve, mais de vous aider à construire un projet solide.</b></p>
          </div>
        </section>

        <section id="offres" className="wrap bloc">
          <h2>Choisissez le niveau d’accompagnement qui vous convient</h2>
          <p className="mut">Un seul paiement. Aucun abonnement. Paiement possible en 3 fois.</p>
          <div className="grid g3" style={{ alignItems: 'stretch', marginTop: 20 }}>
            {OFFRES.map((o) => {
              const f = FORMULES[o.id];
              const avant = o.id === 'coaching';
              return (
                <article key={o.id} className={`card offre${avant ? ' avant' : ''}`}>
                  {avant && <span className="tag" style={{ alignSelf: 'flex-start', background: 'var(--berryBg)' }}>Le plus choisi</span>}
                  <h3 style={{ margin: 0 }}>{f.nom}</h3>
                  <p className="prix">{euros(f.prixCentimes)} <span className="small mut">TTC</span></p>
                  <p className="small mut" style={{ margin: 0 }}>{o.pour}</p>
                  <ul className="small" style={{ paddingLeft: 18, margin: '4px 0', flex: 1 }}>
                    {o.points.map((x) => <li key={x}>{x}</li>)}
                  </ul>
                  {o.note && <p className="small mut" style={{ margin: 0 }}>{o.note}</p>}
                  <Link className={`btn${avant ? '' : ' sec'}`} href={lienOffre(o.id)} style={{ justifyContent: 'center' }}>{o.bouton}</Link>
                </article>
              );
            })}
          </div>
          <p style={{ marginTop: 20 }}>Vous hésitez encore&nbsp;? <Link href="/diagnostic">Commencez par votre diagnostic gratuit.</Link></p>
        </section>

        <section id="questions" className="bande">
          <div className="wrap etroit bloc">
            <h2>Vos questions, nos réponses</h2>
            {FAQ.map(([q, r]) => (
              <details key={q} className="faq">
                <summary>{q}</summary>
                <p className="mut">{r}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="wrap etroit bloc final">
          <h2>Quelques minutes aujourd’hui peuvent vous éviter des mois de difficultés demain</h2>
          <p>Avant de signer votre bail, de commander vos machines ou d’engager vos économies, découvrez si votre projet est financièrement viable.</p>
          <p><b>Votre rêve mérite mieux que des approximations.</b></p>
          <Diag />
          <p className="small mut" style={{ marginTop: 10 }}>Gratuit et sans engagement.</p>
        </section>
      </main>

      <footer className="pied">
        <div className="wrap row">
          <span><b>PréviGlace.fr</b> : construisez votre projet avant de construire votre glacier.</span>
          <span className="spacer" />
          <Link href="/cgv">Conditions générales de vente</Link>
          {!modeDemo && <Link href="/connexion">Espace client</Link>}
        </div>
      </footer>
    </>
  );
}
