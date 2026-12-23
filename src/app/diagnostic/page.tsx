import { CartesFormules } from '@/components/Formules';
import { modeDemo } from '@/lib/config';
import { Questionnaire } from './Questionnaire';

export const metadata = {
  title: 'Diagnostic gratuit de votre projet de glacier · PréviGlace',
  description: 'Prévisionnel glacier gratuit : budget de départ, chiffre d’affaires, trésorerie mois par mois et points faibles de votre projet, en quelques minutes.',
  alternates: { canonical: '/diagnostic' },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <Questionnaire>
      <CartesFormules lien={(f) => (modeDemo ? '/app' : `/inscription?formule=${f}`)} />
    </Questionnaire>
  );
}
